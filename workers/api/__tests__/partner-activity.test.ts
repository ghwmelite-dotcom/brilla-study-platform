// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { expect, it } from 'vitest'
import { sign } from 'hono/jwt'
import { affiliatesApp } from '../affiliates'
import { partnerActivity } from '../partner-activity'

it('attributes events separately, scopes to the signed-in owner and reconciles monthly results', async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(`
 CREATE TABLE users(id, name, role, school_name, avatar_url, status, is_active, session_version);
 INSERT INTO users VALUES ('me','Partner','student',NULL,NULL,'approved',1,0);
 CREATE TABLE affiliate_profiles(id,user_id,is_active,successful_conversions,total_referrals,tier_id,referral_code);
 INSERT INTO affiliate_profiles VALUES ('a','me',1,2,5,'s','CODE001'),('b','other',1,3,3,'s','OTHER01');
 CREATE TABLE affiliate_tiers(id);
 CREATE TABLE affiliate_campaigns(is_active,start_date,end_date);
 CREATE TABLE affiliate_clicks(affiliate_id,clicked_at);
 INSERT INTO affiliate_clicks VALUES ('a',date('now','-14 days')),('a',date('now','-13 days')),
 ('a',CURRENT_TIMESTAMP),('b',CURRENT_TIMESTAMP);
 CREATE TABLE affiliate_referrals(id,affiliate_id,referred_user_id,signup_at,status,first_payment_id);
 INSERT INTO affiliate_referrals VALUES
 ('r','a','u',date('now','-40 days'),'converted','p'),
 ('r2','a','u2',date('now','start of month'),'converted','p2'),
 ('r3','a','u3',CURRENT_TIMESTAMP,'converted','p3'),
 ('r4','a','u4',CURRENT_TIMESTAMP,'pending',NULL),
 ('r5','b','u5',CURRENT_TIMESTAMP,'converted','p5');
 CREATE TABLE payment_transactions(id,user_id,status,settlement_applied_at,refunded_at);
 INSERT INTO payment_transactions VALUES
 ('p','u','success',CURRENT_TIMESTAMP,NULL),('renew','u','success',CURRENT_TIMESTAMP,NULL),
 ('p2','u2','success',CURRENT_TIMESTAMP,NULL),('p3','u3','success',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('p5','u5','success',CURRENT_TIMESTAMP,NULL);
 CREATE TABLE affiliate_commissions(referral_id,affiliate_id,transaction_id,amount,status,approved_at,created_at);
 INSERT INTO affiliate_commissions VALUES
 ('r','a','p',12.34,'approved',CURRENT_TIMESTAMP,date('now','-40 days')),
 ('r','a','renew',5,'approved',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('r2','a','p2',10,'pending',NULL,CURRENT_TIMESTAMP),
 ('r3','a','p3',100,'paid',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
 ('r5','b','p5',500,'paid',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);`)
 const prepare=(s:string,args:string[]=[])=>({
   bind:(...a:string[]):unknown=>prepare(s,a),
   first:()=>db.prepare(s).get(...args),
   all:()=>({results:db.prepare(s).all(...args)})
 })
 const DB={prepare} as unknown as D1Database
 const JWT_SECRET='synthetic-partner-test-secret-only'
 const token=await sign({userId:'me',role:'student',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+600},JWT_SECRET)
 const report=()=>affiliatesApp.request('/dashboard?affiliate_id=b',{headers:{Authorization:'Bearer '+token}},{DB,JWT_SECRET,APP_URL:'https://brillaprep.org'})
 const res=await report()
 expect(res.status).toBe(200)
 expect(res.headers.get('Cache-Control')).toContain('no-store')
 const {data}=await res.json() as {data:{stats:unknown;activity:Awaited<ReturnType<typeof partnerActivity>>}}
 expect(data.stats).toMatchObject({totalReferrals:4, conversionRate:50, referralsThisMonth:3, conversionsThisMonth:2, earningsThisMonth:12.34})
 expect(data.activity).toHaveLength(14)
 expect(data.activity[0].clicks).toBe(1)
 expect(data.activity.reduce((n,r)=>n+r.clicks,0)).toBe(2)
 expect(data.activity[13]).toMatchObject({payments:2,pesewas:1234,clicks:1})
 expect(Object.keys(data.activity[13]).sort()).toEqual(['clicks','day','payments','pesewas','signups'])
 db.exec("UPDATE affiliate_profiles SET is_active=0 WHERE id='a'")
 expect((await report()).status).toBe(404)
 expect((await partnerActivity(DB,'nobody')).every(d=>d.clicks+d.signups+d.payments+d.pesewas===0)).toBe(true)
 db.close()
})
