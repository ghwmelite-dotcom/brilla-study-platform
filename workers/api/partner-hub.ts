import {emailRecipient,videoResults} from './partner-videos'
import { Hono } from 'hono'
import { requireAuth, requireAdmin } from './auth-middleware'
import { dispatchPartnerAlert } from './partner-owner-alerts'
import { partnerActivity } from './partner-activity'

type Env = { Bindings:{DB:D1Database;JWT_SECRET:string}; Variables:{userId:string;userRole:string} }
const hub = new Hono<Env>()
const day = 86400000
const isoDay = (ms:number) => new Date(ms).toISOString().slice(0,10)
const text = (value:unknown, max:number) => typeof value==='string' && value.trim().length<=max &&
  !/[\p{Cc}\p{Cf}<>]/u.test(value) ? value.trim() : ''
const integer = (n:unknown,max:number) => typeof n==='number' && Number.isSafeInteger(n) && n>0 && n<=max
const company = 'Hodges & Co. Limited trading as Brilla Prep'
const officer = 'Osborn M. D. K. Hodges'
function agreement(name:string, channel:string, fee:number, days:number, start:string) {
 return [
   company+' represented by '+officer+' and '+name+' agree to a 14-day education pilot starting '+start+' (Accra time).',
   'Agreed channel or community • '+channel+'. Publish one jointly approved quiz on day 1 and one reminder on day 7. Share the tracked link or code and redacted proof of delivery. Review results together on day 14.',
   'Brilla Prep will pay GH₵'+fee+' by Mobile Money within '+days+' calendar days after both placements are verified. No advance. This fee is independent of commission and sales.',
   'Commission starts at 20% of the first settled individual subscription payment by a new user attributed through your link or code. Higher earned tiers apply. A later first payment may qualify. No commission on clicks, free registrations, renewals, refunds, duplicates, fraud or school plans.',
   'Reconcile the account report together. Cleared commissions can be requested from GH₵100 by MoMo. Smaller balances carry forward. We aim to process valid requests within two hours, excluding Sunday midnight to noon in Accra.',
   'Disclose the paid relationship and commission on each placement and use the platform disclosure tool. Each party retains its materials. Use is limited to approved organic posts. No paid reuse, editing or sublicensing without written permission.',
   'Keep learner data private. Use aggregate reporting. Neither party guarantees results. Either may end the pilot by written notice. Stop new promotion and reconcile completed work and earned commissions. Agree partial fees and changes in writing. Discuss disputes first. Ghanaian law applies.',
   'By signing electronically each party accepts this complete text, confirms authority and agrees to retain a copy.'
 ].join('\n\n')
}
hub.use('*',async(c,next)=>{c.header('Cache-Control','private, no-store');await next()})
hub.use('/admin',requireAdmin)
hub.use('/me',requireAuth)
hub.get('/admin',async c=>{
 const data=await c.env.DB.prepare(`SELECT id,email,creator,channel,state,created_at,fee_ghs,pay_days,start_day,terms,
 creator_signature,signed_at,company_signature,accepted_at,trial_start,trial_end,closed_at FROM partner_pilots
 ORDER BY created_at DESC LIMIT 200`).all()
 return c.json({success:true,data:data.results})
})
type Body=Record<string,unknown>
async function read(req:Request):Promise<Body>{
 const body:unknown=await req.json().catch(()=>null)
 return body && typeof body==='object' && !Array.isArray(body) ? body as Body : {}
}
hub.post('/admin',async c=>{
 const db=c.env.DB, actor=c.get('userId'), now=new Date().toISOString()
 const b=await read(c.req.raw), id=text(b.id,64), action=b.action
 const fail=(error:string)=>c.json({success:false,error},400)
 let stmt:D1PreparedStatement
 if(action==='offer'){
   const email=text(b.email,254).toLowerCase(), creator=text(b.creator,90), channel=text(b.channel,160)
   const fee=Number(b.fee), days=Number(b.days)
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!creator||!channel||!integer(b.fee,100000)||!integer(b.days,90))return fail('Check email, name, channel, fee and payment deadline.')
   if(id){
    stmt=db.prepare(`UPDATE partner_pilots SET issuer=?,offered_at=?,fee_ghs=?,pay_days=?,state='offered'
    WHERE id=? AND state='applied' AND email=? AND creator=? AND channel=? AND user_id<>?`).bind(actor,now,fee,days,id,email,creator,channel,actor)
   }else{
    stmt=db.prepare(`INSERT OR IGNORE INTO partner_pilots(id,email,creator,channel,state,created_at,issuer,offered_at,fee_ghs,pay_days)
      SELECT ?,?,?,?,'offered',?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email)=? AND id=?)`)
      .bind(crypto.randomUUID(),email,creator,channel,now,actor,now,fee,days,email,actor)
   }
 }else if(action==='date'){
   const start=text(b.start,10)
   if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!Number.isFinite(Date.parse(start))||isoDay(Date.parse(start))!==start||start<=now.slice(0,10))return fail('Choose a future date in Accra.')
   const p=await db.prepare("SELECT creator,channel,fee_ghs,pay_days FROM partner_pilots WHERE id=? AND state='offered'").bind(id).first<{creator:string;channel:string;fee_ghs:number;pay_days:number}>()
   if(!p)return fail('Refresh the offer.')
   stmt=db.prepare(`UPDATE partner_pilots SET start_day=?,terms=? WHERE id=? AND state='offered' AND user_id IS NOT NULL
      AND (trial_end IS NULL OR trial_end<=?) AND (start_day IS NULL OR start_day<=?)`)
      .bind(start,agreement(p.creator,p.channel,p.fee_ghs,p.pay_days,start),id,start,now.slice(0,10))
 }else if(action==='accept' && b.consent===true && b.signature===officer){
   stmt=db.prepare(`UPDATE partner_pilots SET state='accepted',company_signature=?,accepted_at=?,countersigner=?
    WHERE id=? AND state='signed' AND user_id<>? AND start_day>? AND terms IS NOT NULL AND signed_at IS NOT NULL`)
    .bind(officer,now,actor,id,actor,now.slice(0,10))
 }else if(action==='close'){
   stmt=db.prepare(`UPDATE partner_pilots SET state='closed',closed_at=?,closed_by=? WHERE id=? AND state=? AND state IN ('applied','offered','signed','accepted')`).bind(now,actor,id,text(b.state,12))
 }else return fail('Check the action or authorised representative name.')
 if(!(await stmt.run()).meta.changes)return fail('Check for an open offer, expired date or unfinished evaluation. Refresh the list.')
 return c.json({success:true})
})
type Account={email:string;email_verified:number;profile:string|null;role:string;preference:string|null}
function account(db:D1Database,id:string){
 return db.prepare(`SELECT lower(u.email) email,u.email_verified,u.role,a.id profile,e.preference
   FROM users u LEFT JOIN affiliate_profiles a ON a.user_id=u.id AND a.is_active=1
   LEFT JOIN partner_entries e ON e.user_id=u.id WHERE u.id=?`).bind(id).first<Account>()
}
hub.use('/videos',requireAuth)
hub.use('/video-overview',requireAdmin)
hub.get('/video-overview',async c=>{
 c.header('Cache-Control','private, no-store')
 return c.json({success:true,data:{...await videoResults(c.env.DB,null),enabled:false}})
})
hub.get('/videos',async c=>{
 const db=c.env.DB,id=c.get('userId'),u=await account(db,id)
 if(!u?.profile||u.email_verified!==1)return c.json({success:false,error:'Verified affiliate required.'},403)
 const pref=await db.prepare(`SELECT enabled,email_enabled FROM partner_video_alerts WHERE user_id=?`).bind(id).first<{enabled:number;email_enabled:number}>()
 const active=!!u.preference||!!await db.prepare(`SELECT 1 FROM affiliate_referrals WHERE affiliate_id=?
   UNION ALL SELECT 1 FROM partner_pilots WHERE user_id=? AND state='accepted' LIMIT 1`).bind(u.profile,id).first()
 c.header('Cache-Control','private, no-store')
 return c.json({success:true,data:{...await videoResults(db,u.profile),emailEligible:!!await emailRecipient(db,id),emailEnabled:pref?.email_enabled===1,enabled:pref?pref.enabled===1:active}})
})
hub.post('/videos',async c=>{
 const db=c.env.DB,id=c.get('userId'),u=await account(db,id)
 if(!u?.profile||u.email_verified!==1)return c.json({success:false,error:'Verified affiliate required.'},403)
 const {enabled,emailEnabled}=await read(c.req.raw)
 if(typeof emailEnabled==='boolean'){
   if(emailEnabled&&!await emailRecipient(db,id))return c.json({success:false,error:'Check referral email consent first.'},403)
   await db.prepare(`INSERT INTO partner_video_alerts(user_id,enabled,email_enabled,email_consent_at)
    VALUES(?,1,?,datetime('now')) ON CONFLICT(user_id) DO UPDATE SET
      enabled=CASE WHEN excluded.email_enabled=1 THEN 1 ELSE enabled END,
      email_enabled=excluded.email_enabled,email_consent_at=datetime('now'),updated_at=datetime('now')`)
     .bind(id,Number(emailEnabled)).run()
   return c.json({success:true,data:{emailEnabled}})
 }
 if(typeof enabled!=='boolean')return c.json({success:false,error:'Choose your Monday alert preference.'},400)
 await db.prepare(`INSERT INTO partner_video_alerts(user_id,enabled) VALUES(?,?)
   ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled,email_enabled=0,updated_at=datetime('now')`).bind(id,Number(enabled)).run()
 return c.json({success:true,data:{enabled}})
})
hub.get('/me',async c=>{
 const db=c.env.DB,id=c.get('userId'),u=await account(db,id)
 if(!u?.profile)return c.json({success:false,error:'Join the affiliate programme first.'},403)
 const verified=u.email_verified===1
 const pilots=verified?(await db.prepare(`SELECT id,creator,channel,state,fee_ghs,pay_days,start_day,terms,creator_signature,
   signed_at,company_signature,accepted_at,trial_start,trial_end,closed_at,user_id IS NOT NULL AS claimed
   FROM partner_pilots WHERE (user_id=? AND email=?) OR (user_id IS NULL AND email=? AND state='offered')
   ORDER BY state='closed',created_at DESC LIMIT 20`).bind(id,u.email,u.email).all<{state:string;start_day:string}>()).results:[]
 const pilot=pilots[0]
 const today=isoDay(Date.now())
 const activity=pilot?.state==='accepted'&&pilot.start_day<=today
   ?(await partnerActivity(db,u.profile,new Date(Date.parse(pilot.start_day)+13*day))).filter(a=>a.day<=today):[]
 return c.json({success:true,data:{verified,preference:u.preference,pilots,activity,today}})
})
hub.post('/me',async c=>{
 const db=c.env.DB, user=c.get('userId'), now=new Date().toISOString()
 const u=await account(db,user)
 if(!u?.profile||u.email_verified!==1)return c.json({success:false,error:'Verify your email and join the affiliate programme first.'},403)
 const b=await read(c.req.raw), id=text(b.id,64)
 const fail=(error:string)=>c.json({success:false,error},400)
 let stmt:D1PreparedStatement
 if(b.action==='apply'){
   const creator=text(b.creator,90),channel=text(b.channel,160)
   if(!creator||!channel)return fail('Add your name and channel or community.')
   stmt=db.prepare(`INSERT OR IGNORE INTO partner_pilots(id,user_id,email,creator,channel,state,created_at)
    VALUES(?,?,?,?,?,'applied',?)`).bind(crypto.randomUUID(),user,u.email,creator,channel,now)
 }else if(b.action==='claim'){
   stmt=db.prepare(`UPDATE OR IGNORE partner_pilots SET user_id=? WHERE id=? AND email=? AND user_id IS NULL AND state='offered' AND issuer<>?`).bind(user,id,u.email,user)
 }else if(b.action==='start'){
   if(u.role!=='student')return fail('Contact support to arrange access without changing your existing plan.')
   stmt=db.prepare(`UPDATE partner_pilots SET trial_start=?,trial_end=? WHERE id=? AND user_id=? AND email=? AND state='offered'
     AND trial_start IS NULL AND start_day IS NULL AND NOT EXISTS (SELECT 1 FROM partner_pilots WHERE user_id=? AND trial_start IS NOT NULL)`)
     .bind(now,new Date(Date.parse(now)+14*day).toISOString(),id,user,u.email,user)
 }else if(b.action==='sign'&&b.consent===true&&text(b.signature,90)){
   stmt=db.prepare(`UPDATE partner_pilots SET state='signed',creator_signature=?,signed_at=? WHERE id=? AND user_id=? AND email=? AND state='offered'
     AND start_day>? AND start_day=? AND terms IS NOT NULL AND creator=?`)
     .bind(text(b.signature,90),now,id,user,u.email,now.slice(0,10),text(b.start,10),text(b.signature,90))
 }else return fail('Check your request and signature.')
 try{
  if(!(await stmt.run()).meta.changes)return fail('Check the name, start date and current status. Refresh before retrying.')
 }catch(err){
  if(String(err).includes('evaluation unavailable'))return fail('Your current access has been preserved. Contact support for a plan review.')
  throw err
 }
 if (b.action==='claim' || b.action==='start' || b.action==='sign') {
   const event = b.action==='claim' ? 'claimed' : b.action==='start' ? 'premium' : 'signed'
   await dispatchPartnerAlert(c.env,event,id,task=>c.executionCtx.waitUntil(task))
 }
 return c.json({success:true})
})
export default hub
