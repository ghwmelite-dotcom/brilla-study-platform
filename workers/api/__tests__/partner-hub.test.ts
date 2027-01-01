import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { expect,it } from 'vitest'
import { sign } from 'hono/jwt'
import hub from '../partner-hub'
import { subscriptionsApp } from '../subscriptions'
import {registrationSearch} from '../../../src/growth/registrationIntent'

function fixture(){
 const db=new DatabaseSync(':memory:')
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,email TEXT,email_verified INTEGER,status TEXT DEFAULT 'approved',is_active INTEGER DEFAULT 1,session_version INTEGER DEFAULT 0,subscription_tier_id TEXT DEFAULT 'tier_free',subscription_expires_at TEXT,trial_expires_at TEXT,ai_grading_credits INTEGER DEFAULT 6,updated_at TEXT);
 INSERT INTO users(id,role,email,email_verified) VALUES ('admin','admin','admin@example.org',1),('me','student','me@example.org',1),('them','teacher','t@example.org',1),('new','student','new@example.org',0);
 CREATE TABLE affiliate_profiles(id TEXT,user_id TEXT,is_active INTEGER);
 INSERT INTO affiliate_profiles SELECT id,id,1 FROM users;
 CREATE TABLE subscription_tiers(id TEXT,is_active INTEGER,ai_grading_quota INTEGER,features TEXT);
 INSERT INTO subscription_tiers VALUES ('tier_student_monthly',1,50,'{}');`)
 db.exec(readFileSync('database/migrations/656_partner_hub.sql','utf8'))
 db.exec(readFileSync('database/migrations/658_partner_owner_alerts.sql','utf8'))
 const prepare=(sql:string,args:string[]=[])=>({
  bind:(...a:string[]):unknown=>prepare(sql,a),
  first:()=>db.prepare(sql).get(...args),
  all:()=>({results:db.prepare(sql).all(...args)}),
  run:()=>({meta:db.prepare(sql).run(...args)})
 })
 const env={DB:{prepare} as unknown as D1Database,JWT_SECRET:'synthetic-only-long-jwt-test-secret'}
 async function call(user:string,target:string,body?:Record<string,unknown>,status=200){
   const token=await sign({userId:user,role:'admin'},env.JWT_SECRET)
   const res=await hub.request('/'+target,{headers:{Authorization:'Bearer '+token},...(body?{method:'POST',body:JSON.stringify(body)}:{})},env)
   const result=await res.json() as {data:{pilots:{id:string;state:string;terms:string}[]}}
   expect(res.status,JSON.stringify(result)).toBe(status)
   return result.data
 }
 async function premium(){
   const token=await sign({userId:'me',role:'student'},env.JWT_SECRET)
   const res=await subscriptionsApp.request('/features',{headers:{Authorization:'Bearer '+token}},env)
   expect(res.status).toBe(200)
   const body=await res.json() as {data:{isPremium:boolean}}
   return body.data.isPremium
 }
 return {db,call,premium}
}
const offer={action:'offer',email:'Me@example.org',creator:'Demo',channel:'Science videos',fee:200,days:2}
const future=new Date(Date.now()+16*86400000).toISOString().slice(0,10)
it('preserves the partner route and learner referral separately',()=>{
 expect(registrationSearch('?affiliate=official&ref=CODE&admin=1')).toBe('/?register=true&affiliate=official&ref=CODE')
 expect(registrationSearch('?affiliate=true')).toBe('/?register=true&affiliate=true')
 expect(registrationSearch('?affiliate=admin')).toBe('/?register=true')
})
it('limits offers to admins and verified owners, requires two signatures and grants premium once',async()=>{
 const {db,call,premium}=fixture()
 await call('me','admin',offer,403)
 await call('admin','admin',offer)
 await call('admin','admin',offer,400)
 expect((await call('them','me')).pilots).toHaveLength(0)
 const {id}=(await call('me','me')).pilots[0]
 await call('them','me',{id,action:'claim'},400)
 await call('new','me',{id,action:'claim'},403)
 await call('me','me',{id,action:'start'},400)
 await call('me','me',{id,action:'claim'})
 expect(await premium()).toBe(false)
 await call('me','me',{id,action:'start'})
 expect(await premium()).toBe(true)
 await call('me','me',{id,action:'start'},400)
 expect(db.prepare("SELECT ai_grading_credits AS credits,subscription_tier_id AS tier FROM users WHERE id='me'").get()).toMatchObject({credits:56,tier:'tier_student_monthly'})
 const row=db.prepare('SELECT trial_start,trial_end FROM partner_pilots').get()!
 expect(Date.parse(String(row.trial_end))-Date.parse(String(row.trial_start))).toBe(14*86400000)
 await call('admin','admin',{id,action:'date',start:new Date(Date.now()+86400000).toISOString().slice(0,10)},400)
 await call('admin','admin',{id,action:'date',start:future})
 const accept={id,action:'accept',signature:'Osborn M. D. K. Hodges',consent:true}
 await call('admin','admin',accept,400)
 const signature={id,action:'sign',signature:'Demo',start:future,consent:true}
 await call('me','me',{...signature,consent:false},400)
 await call('them','me',signature,400)
 await call('me','me',signature)
 await call('me','me',signature,400)
 await call('admin','admin',accept)
 expect((await call('me','me')).pilots[0]).toMatchObject({state:'accepted',terms:expect.stringContaining('GH₵200')})
 await call('admin','admin',{id,action:'close',state:'accepted'})
 expect((await call('me','me')).pilots[0].state).toBe('closed')
 expect(db.prepare('SELECT kind FROM partner_owner_alerts ORDER BY rowid').all().map(r=>r.kind))
   .toEqual(['claimed','premium','signed'])
 db.exec("UPDATE users SET subscription_expires_at='2000-01-01' WHERE id='me'")
 expect(await premium()).toBe(false)
 db.close()
})
it('protects an existing subscription and an application cannot issue its own terms',async()=>{
 const {db,call}=fixture()
 await call('me','me',{...offer,action:'apply'})
 const {id,state}=(await call('me','me')).pilots[0]
 expect(state).toBe('applied')
 await call('admin','admin',{id,...offer})
 db.exec("UPDATE users SET subscription_tier_id='paid' WHERE id='me'")
 await call('me','me',{id,action:'start'},400)
 expect(db.prepare('SELECT kind FROM partner_owner_alerts').all()).toHaveLength(0)
 expect(db.prepare('SELECT trial_start FROM partner_pilots').get()?.trial_start).toBeNull()
 expect(db.prepare("SELECT subscription_tier_id FROM users WHERE id='me'").get()?.subscription_tier_id).toBe('paid')
 db.close()
})
