import { Hono } from 'hono';
import { requireAuth } from './auth-middleware';
import { historicalExpirySql } from './payment-settlement';
import type { initializeTransaction } from './payments';

type Bindings={DB:D1Database;JWT_SECRET:string;APP_URL:string;PAYSTACK_SECRET_KEY:string;SPONSOR_CHECKOUT_ENABLED?:string;ENVIRONMENT?:string;P103_REPORTS?:string;P113_FAMILY?:string};
const familyEnabled=(env:Bindings)=>env.P113_FAMILY==='true'&&env.P103_REPORTS==='true';
// Separate namespace: a regular sponsor token can never bypass the report check.
const familyDigest=async(token:string)=>'family:'+await digest('family:'+token);
async function digest(token:string) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}

// The same eligibility + price query runs inside the single atomic reservation.
// Never accept a beneficiary, amount or billing interval from the payer.
const eligible=`
  u.role='student' AND u.status='approved' AND u.is_active=1 AND coalesce(u.is_demo,0)=0
  AND u.email_verified=1 AND t.is_active=1 AND t.user_type='student' AND t.currency='GHS'
  AND ((t.id='tier_student_monthly' AND t.price_monthly>0)
    OR (t.id='tier_student_yearly' AND t.price_yearly>0))
  AND (u.subscription_tier_id IS NULL OR u.subscription_tier_id='tier_free'
    OR julianday(u.subscription_expires_at)<=julianday('now'))
  AND NOT EXISTS (SELECT 1 FROM payment_transactions WHERE user_id=u.id
    AND status='pending' AND reference GLOB 'SUB_*' AND NOT (${historicalExpirySql}))`;
const reportGuard=` AND EXISTS (SELECT 1 FROM progress_links p WHERE p.student=s.student AND p.digest=? AND p.expires>CURRENT_TIMESTAMP)`;
const quote=(family:boolean)=>`WITH prices AS (
  SELECT s.reference,s.student,t.id plan,t.name,
    CASE WHEN t.id='tier_student_yearly' THEN 'yearly' ELSE 'monthly' END cycle,
    CASE WHEN t.id='tier_student_yearly' THEN t.price_yearly ELSE t.price_monthly END original,
    CASE WHEN julianday('now')-julianday(r.started_at)<8 THEN 25
      WHEN julianday('now')-julianday(r.started_at)<15 THEN 15 ELSE 0 END discount
  FROM growth_sponsors s JOIN users u ON u.id=s.student JOIN subscription_tiers t ON t.id=s.plan
  LEFT JOIN user_trials r ON r.user_id=u.id AND r.status='active'
  WHERE s.digest=? AND s.expires>CURRENT_TIMESTAMP AND ${eligible}${family?reportGuard:''}
    AND NOT EXISTS (SELECT 1 FROM payment_transactions WHERE reference=s.reference)
), offer AS (SELECT *,cast(round(round(original*100)*(100-discount)/100.0) AS INTEGER) pesewas FROM prices)`;

export function sponsorRoutes(initialize:typeof initializeTransaction){
  const app=new Hono<{Bindings:Bindings}>();
  app.use('*',async(c,next)=>{
    c.header('Cache-Control','no-store');
    const prefix=c.env.ENVIRONMENT==='production'?'sk_live_':'sk_test_';
    if(c.env.SPONSOR_CHECKOUT_ENABLED!=='true'||!c.env.PAYSTACK_SECRET_KEY?.startsWith(prefix))
      return c.json({success:false,error:'Unavailable'},404);
    await next();
  });
  app.post('/create',requireAuth,async c=>{
    const body=await c.req.json().catch(()=>null);
    if(typeof body?.plan!=='string')return c.json({success:false,error:'Select a student plan'},400);
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    const result=await c.env.DB.prepare(`INSERT INTO growth_sponsors(digest,student,plan,reference)
      SELECT ?,u.id,t.id,? FROM users u JOIN subscription_tiers t ON t.id=?
      WHERE u.id=? AND ${eligible}
      ON CONFLICT(student,plan) DO UPDATE SET digest=excluded.digest,reference=excluded.reference,expires=excluded.expires`)
      .bind(await digest(token),'SUB_'+crypto.randomUUID(),body.plan,c.get('userId')).run();
    if(!result.meta.changes)return c.json({success:false,error:'Check your verified student email, current subscription and pending payments.'},409);
    return c.json({success:true,data:{token}});
  });
  app.post('/attach',requireAuth,async c=>{
    if(!familyEnabled(c.env))return c.json({success:false},404);
    const body=await c.req.json().catch(()=>null);
    if(typeof body?.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token)||typeof body.plan!=='string')
      return c.json({success:false},400);
    const result=await c.env.DB.prepare(`INSERT INTO growth_sponsors(digest,student,plan,reference,expires)
      SELECT ?,u.id,t.id,?,p.expires FROM users u JOIN subscription_tiers t ON t.id=?
      JOIN progress_links p ON p.student=u.id AND p.digest=? AND p.expires>CURRENT_TIMESTAMP
      WHERE u.id=? AND ${eligible}
      ON CONFLICT(student,plan) DO UPDATE SET digest=excluded.digest,reference=excluded.reference,expires=excluded.expires`)
      .bind(await familyDigest(body.token),'SUB_'+crypto.randomUUID(),body.plan,await digest(body.token),c.get('userId')).run();
    return result.meta.changes?c.json({success:true,data:{attached:true}}):c.json({success:false},409);
  });
  for(const path of ['/preview','/pay'] as const){
    app.post(path,async c=>{
      const body=await c.req.json().catch(()=>null);
      if(typeof body?.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return c.json({success:false,error:'Invalid link'},400);
      const family=body.family===true;
      if(family&&!familyEnabled(c.env))return c.json({success:false},404);
      const hash=await digest(body.token);
      const keys=family?[await familyDigest(body.token),hash]:[hash];
      const db=c.env.DB;
      const unavailable='This link expired, was used, or the offer changed. Ask the student for a fresh link.';
      if(path==='/preview'){
        const offer=await db.prepare(quote(family)+' SELECT name,cycle,pesewas FROM offer WHERE pesewas>0').bind(...keys).first();
        return offer?c.json({success:true,data:offer}):c.json({success:false,error:unavailable},409);
      }
      if(!Number.isSafeInteger(body.pesewas)||body.pesewas<1||typeof body.email!=='string'||body.email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(body.email))
        return c.json({success:false,error:'Check receipt email and amount'},400);
      const reservation=await db.prepare(quote(family)+`
        INSERT INTO payment_transactions(id,user_id,reference,amount,currency,plan_id,plan_type,billing_cycle,status,metadata)
        SELECT ?,student,reference,pesewas/100.0,'GHS',plan,'student',cycle,'pending',
          json_object('sponsored',1,'originalAmount',original,'discountPercent',discount,
            'calculatorPickup',CASE WHEN cycle='yearly' THEN 'Accra' END)
        FROM offer WHERE pesewas=? RETURNING reference`).bind(...keys,crypto.randomUUID(),body.pesewas).first<{reference:string}>();
      if(!reservation)return c.json({success:false,error:unavailable},409);
      const {reference}=reservation;
      const result=await initialize(c.env.PAYSTACK_SECRET_KEY,body.email,body.pesewas,reference,
        c.env.APP_URL+'/sponsor?return=1',{sponsored:true});
      if(!result.status||result.data?.reference!==reference||!/^https:\/\/checkout\.paystack\.com\//.test(result.data.authorization_url)){
        // No checkout URL was shared. Never overwrite a concurrent settlement.
        await db.prepare("UPDATE payment_transactions SET status='failed' WHERE reference=? AND status='pending' AND settlement_applied_at IS NULL").bind(reference).run();
        return c.json({success:false,error:'Could not open Paystack. Request a new link.'},502);
      }
      return c.json({success:true,data:{url:result.data.authorization_url}});
    });
  }
  return app;
}
