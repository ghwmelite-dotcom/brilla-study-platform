// @vitest-environment node
import {DatabaseSync,type SQLInputValue} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {expect,it} from 'vitest'
import {sign} from 'hono/jwt'
import {notifyReadyEdition,deliverVideoMail,mondayVideos,claimVideoVisit,recordVideoVisit,videoResults} from '../partner-videos'
import {validVideo,visitReceipt} from '../../../shared/partnerVideo'
import {registrationSearch} from '../../../src/growth/registrationIntent'
import hub from '../partner-hub'

const monday=Date.parse('2027-01-04T06:00:00Z')
function setup(){
 const db=new DatabaseSync(':memory:')
 db.exec(`
 CREATE TABLE users(id TEXT PRIMARY KEY,email,email_verified,status,is_active,is_demo,role,session_version);
 INSERT INTO users VALUES ('me','a@example.test',1,'approved',1,0,'student',0),
 ('you','b@example.test',1,'approved',1,0,'student',0),
 ('other','c@example.test',1,'approved',1,0,'student',0);
 CREATE TABLE affiliate_profiles(id TEXT PRIMARY KEY,user_id,is_active);
 INSERT INTO affiliate_profiles VALUES ('a','me',1),('b','you',1),('c','other',1);
 CREATE TABLE affiliate_referrals(id TEXT PRIMARY KEY,affiliate_id,referred_user_id,first_payment_id);
 CREATE TABLE payment_transactions(id,user_id,status,settlement_applied_at,refunded_at);
 CREATE TABLE partner_entries(user_id,preference);
 INSERT INTO partner_entries VALUES ('me','independent');
 CREATE TABLE partner_pilots(user_id,state);
 CREATE TABLE marketing_email_preferences(user_id,referral_rewards_opt_in,eligibility_basis,consent_version,unsubscribed_at,provider_sync_status);
 CREATE TABLE marketing_email_suppressions(user_id,email_hash,expires_at);
 CREATE TABLE notifications(id TEXT PRIMARY KEY,user_id,type,title,message,link);
 `)
 const migration=readFileSync('database/migrations/657_partner_video_insights.sql','utf8')
 db.exec(migration)
 db.exec(migration)
 function prepare(s:string,args:SQLInputValue[]=[]){
  return {bind:(...values:SQLInputValue[]):unknown=>prepare(s,values),run:()=>({meta:db.prepare(s).run(...args)}),
    all:()=>({results:db.prepare(s).all(...args)}),first:()=>db.prepare(s).get(...args)}
 }
 const DB={prepare,batch:(q:ReturnType<typeof prepare>[])=>q.map(x=>x.run())} as unknown as D1Database
 return {db,DB}
}

it('permits only known video IDs and real past or current Monday editions',()=>{
 for(const key of ['soil','turn','bond','practice','bece-2027-01-04'])expect(validVideo(key,monday)).toBe(true)
 for(const key of ['year','bece-2027-01-11','bece-2027-02-32','bece-2027-01-03','turn&url=x'])expect(validVideo(key,monday)).toBe(false)
})
it('binds a single visit to its affiliate, preserves registration and ignores stale or replayed receipts',async()=>{
 const {db,DB}=setup()
 db.exec("INSERT INTO affiliate_referrals VALUES ('1','a','user1','pay'),('2','a','user2',NULL),('3','b','user3',NULL)")
 const visit=await recordVideoVisit(DB,'a','practice')
 expect(visitReceipt(registrationSearch('?ref=TEST01&visit='+visit).slice(1))).toBe(visit)
 expect(registrationSearch('?ref=TEST01&visit=bad')).not.toContain('visit')
 await claimVideoVisit(DB,'b','3',visit)
 await claimVideoVisit(DB,'a','3',visit)
 await claimVideoVisit(DB,'a','1',visit)
 await claimVideoVisit(DB,'a','2',visit)
 const old=await recordVideoVisit(DB,'a','soil')
 db.exec("UPDATE partner_video_visits SET visited_at=datetime('now','-8 days') WHERE video='soil'")
 await claimVideoVisit(DB,'a','2',old)
 expect(db.prepare('SELECT referral_id FROM partner_video_visits WHERE referral_id IS NOT NULL').all()).toEqual([{referral_id:'1'}])
 db.close()
})
it('ranks settled first payments only and separates untagged, mismatched, refunded and duplicate payments',async()=>{
 const {db,DB}=setup()
 db.exec(`INSERT INTO affiliate_referrals VALUES ('1','a','u1','p1'),('2','a','u2','p2'),('3','b','u3','p3'),('4','a','u4','p4'),('5','a','u5','p5');
 INSERT INTO payment_transactions VALUES ('p1','u1','success',CURRENT_TIMESTAMP,NULL),('renew','u1','success',CURRENT_TIMESTAMP,NULL),
 ('p2','u2','success',NULL,NULL),('p3','u3','success',CURRENT_TIMESTAMP,NULL),
 ('p4','wrong','success',CURRENT_TIMESTAMP,NULL),('p5','u5','success',CURRENT_TIMESTAMP,NULL);`)
 for(const [ref,video,owner] of [['1','turn','a'],['2','soil','a'],['3','turn','b'],['4','soil','a']]){
   await claimVideoVisit(DB,owner,ref,await recordVideoVisit(DB,owner,video))
 }
 expect(await videoResults(DB,'a')).toEqual({rows:[{video:'turn',visits:1,signups:1,paid:1},{video:'soil',visits:2,signups:2,paid:0}],untagged:1})
 expect((await videoResults(DB,null)).rows[0].paid).toBe(2)
 db.exec("UPDATE payment_transactions SET refunded_at=CURRENT_TIMESTAMP WHERE id='p1'")
 expect((await videoResults(DB,'a')).rows.map(row=>row.paid)).toEqual([0,0])
 db.close()
})
it('alerts verified participants once per Monday, even after deletion, and honours opt-outs',async()=>{
 const {db,DB}=setup()
 db.exec("INSERT INTO partner_pilots VALUES ('you','accepted')")
 expect(await mondayVideos(DB,monday-1)).toBe(0)
 expect(await mondayVideos(DB,monday+86400000)).toBe(0)
 expect(await mondayVideos(DB,monday)).toBe(2)
 expect(db.prepare('SELECT DISTINCT link FROM notifications').all()).toEqual([{link:'/affiliate?studio=weekly'}])
 db.exec('DELETE FROM notifications')
 expect(await mondayVideos(DB,monday)).toBe(0)
 db.exec("UPDATE users SET email_verified=0 WHERE id='you';INSERT INTO partner_video_alerts(user_id,enabled) VALUES ('me',0)")
 expect(await mondayVideos(DB,monday+7*86400000)).toBe(0)
 db.exec("INSERT INTO partner_video_alerts(user_id,enabled) VALUES ('other',1)")
 expect(await mondayVideos(DB,monday+14*86400000)).toBe(1)
 db.close()
})
it('restricts reporting to the session and protects the aggregate and preference endpoints',async()=>{
 const {db,DB}=setup()
 const JWT_SECRET='synthetic-test-value'
 const token=await sign({userId:'me',role:'student',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+600},JWT_SECRET)
 const call=(path:string,body?:object)=>hub.request(path,{headers:{Authorization:'Bearer '+token},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined},{DB,JWT_SECRET})
 await recordVideoVisit(DB,'b','turn')
 expect((await call('/video-overview')).status).toEqual(403)
 expect((await call('/videos',{enabled:'false'})).status).toEqual(400)
 expect((await call('/videos',{enabled:false})).status).toEqual(200)
 expect(await (await call('/videos?owner=b')).json()).toMatchObject({success:true,data:{enabled:false,rows:[]}})
 db.exec("UPDATE users SET email_verified=0 WHERE id='me'")
 expect((await call('/videos')).status).toEqual(403)
 db.close()
})

it('requires separate Monday consent, retries with the same key and rechecks suppression',async()=>{
 const {db,DB}=setup()
 db.exec(`INSERT INTO marketing_email_preferences VALUES ('me',1,'explicit_opt_in','1',NULL,'synced');
  INSERT INTO partner_video_alerts(user_id,enabled,email_enabled) VALUES ('me',1,0)`)
 const keys:string[]=[]
 const send=async(_to:string,_title:string,_body:string,key:string)=>{keys.push(key);return keys.length>1}
 await mondayVideos(DB,monday)
 await deliverVideoMail(DB,monday,send)
 expect(keys).toHaveLength(0)
 const week=7*86400000
 db.exec("UPDATE partner_video_alerts SET email_enabled=1 WHERE user_id='me'")
 await mondayVideos(DB,monday+week)
 for(const offset of [0,1,15,30])await deliverVideoMail(DB,monday+week+offset*60000,send)
 expect(keys).toHaveLength(2)
 expect(keys[1]).toEqual(keys[0])
 await mondayVideos(DB,monday+week*2)
 db.exec("INSERT INTO marketing_email_suppressions VALUES ('me','hash',NULL)")
 await deliverVideoMail(DB,monday+week*2,send)
 expect(keys).toHaveLength(2)
 db.close()
})

it('defers the whole edition until all five audio files are present and runs once',async()=>{
 const {db,DB}=setup()
 let calls=0,offline=true
 const audio=async(url:RequestInfo|URL,options?:RequestInit)=>{
   calls++
   expect(options?.method).toBe('GET')
   expect(options?.redirect).toBe('manual')
   const file=String(url).split('/').pop()
   const body=offline&&file==='tour.m4a'?new Uint8Array():new Uint8Array(readFileSync('public/partner-films/weekly/'+file))
   return new Response(body,{headers:{'content-type':'audio/mp4'}})
 }
 await expect(notifyReadyEdition(DB,monday,audio)).rejects.toThrow('unavailable')
 expect(db.prepare('SELECT * FROM notifications').all()).toEqual([])
 offline=false
 await notifyReadyEdition(DB,monday+300000,audio)
 await notifyReadyEdition(DB,monday+600000,audio)
 expect(calls).toBe(10)
 expect(db.prepare('SELECT user_id FROM notifications').all()).toEqual([{user_id:'me'}])
 db.close()
})
