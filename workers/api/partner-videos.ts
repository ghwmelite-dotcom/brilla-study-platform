import {validVideo, type VideoRow} from '../../shared/partnerVideo'

// Analytics may fail independently. Never deny a referral, login or payment.
export async function recordVideoVisit(db:D1Database,owner:string,video:unknown) {
  if(!validVideo(video))return null
  const id=crypto.randomUUID()
  try{
    await db.prepare('INSERT INTO partner_video_visits (id,affiliate_id,video) VALUES (?,?,?)')
      .bind(id,owner,video).run()
    return id
  }catch{console.warn('Video visit unavailable');return null}
}
export async function claimVideoVisit(db:D1Database,owner:string,referral:string,receipt:unknown) {
  if(typeof receipt!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(receipt))return
  try{
    await db.prepare(`UPDATE OR IGNORE partner_video_visits SET referral_id=?
      WHERE id=? AND affiliate_id=? AND referral_id IS NULL
      AND visited_at BETWEEN datetime('now','-7 days') AND datetime('now')
      AND EXISTS (SELECT 1 FROM affiliate_referrals WHERE id=? AND affiliate_id=?)`)
      .bind(referral,receipt,owner,referral,owner).run()
  }catch{console.warn('Video attribution unavailable')}
}

// Null is reserved for the separate, admin-authorised aggregate endpoint.
export const resultsSql=`
WITH scope(owner) AS (VALUES (?)),
  paid AS (
    SELECT r.id,r.affiliate_id FROM affiliate_referrals r JOIN payment_transactions p
      ON p.id=r.first_payment_id AND p.user_id=r.referred_user_id
    CROSS JOIN scope
    WHERE (owner IS NULL OR r.affiliate_id=owner)
      AND p.status='success' AND p.settlement_applied_at IS NOT NULL AND p.refunded_at IS NULL
  ),
  grouped AS (
    SELECT v.video, count(*) visits, count(v.referral_id) signups, count(p.id) paid
    FROM partner_video_visits v CROSS JOIN scope
    LEFT JOIN paid p ON p.id=v.referral_id AND v.affiliate_id=p.affiliate_id
    WHERE owner IS NULL OR v.affiliate_id=owner
    GROUP BY v.video
  )
SELECT * FROM grouped
UNION ALL SELECT '',0,0,count(*) FROM paid p WHERE NOT EXISTS
  (SELECT 1 FROM partner_video_visits v WHERE v.referral_id=p.id AND v.affiliate_id=p.affiliate_id)
ORDER BY paid DESC, signups DESC, visits DESC, video`

export async function videoResults(db:D1Database,owner:string|null){
  const {results}=await db.prepare(resultsSql).bind(owner).all<VideoRow>()
  return {rows:results.filter(row=>row.video),untagged:results.find(row=>!row.video)?.paid??0}
}

// A profile can be issued automatically to a learner. Require actual participation.
export const eligibleSql=`SELECT u.id FROM users u
  JOIN affiliate_profiles a ON a.user_id=u.id AND a.is_active=1
  LEFT JOIN partner_video_alerts pref ON pref.user_id=u.id
  WHERE u.is_active=1 AND u.status='approved' AND u.email_verified=1
    AND coalesce(u.is_demo,0)=0 AND coalesce(pref.enabled,1)=1 AND (
      pref.enabled=1 OR EXISTS(SELECT 1 FROM partner_entries e WHERE e.user_id=u.id)
      OR EXISTS(SELECT 1 FROM partner_pilots p WHERE p.user_id=u.id AND p.state='accepted')
      OR EXISTS(SELECT 1 FROM affiliate_referrals r WHERE r.affiliate_id=a.id)
    )`

export async function notifyReadyEdition(db:D1Database,time:number,request:typeof fetch=fetch){
  const now=new Date(time)
  if(now.getUTCDay()!==1||now.getUTCHours()<6)return
  const edition=now.toISOString().slice(0,10)
  if(await db.prepare('SELECT 1 FROM partner_video_editions WHERE edition=?').bind(edition).first())return
  const ready=await Promise.all(['bece','wassce','nsmq','tour','season'].map(async name=>{
    const response=await request('https://brillaprep.org/partner-films/weekly/'+name+'.m4a',
      {method:'GET',redirect:'manual',signal:AbortSignal.timeout(12000)})
    // Pages can omit Content-Length, including on healthy HEAD responses.
    if(!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/'))return false
    const bytes=await response.arrayBuffer()
    return bytes.byteLength>1024 && new DataView(bytes).getUint32(4)===0x66747970 // M4A ftyp
  }))
  if(!ready.every(Boolean))throw Error('Weekly audio unavailable')
  await mondayVideos(db,time)
}

export async function mondayVideos(db:D1Database,time:number){
  const now=new Date(time)
  if(now.getUTCDay()!==1||now.getUTCHours()<6)return 0
  const edition=now.toISOString().slice(0,10)
  // Batch freezes the audience and deduplicates retries, even after a notification is deleted.
  const [notices]=await db.batch([
    db.prepare(`INSERT INTO notifications(id,user_id,type,title,message,link)
      SELECT 'video-'||?||'-'||e.id,e.id,'content','Your weekly videos are ready',
        'Choose a BECE, WASSCE or NSMQ quiz, a product demo or a study challenge. Save your MP4 and use its matching caption.',
        '/affiliate?studio=weekly'
      FROM (${eligibleSql}) e WHERE NOT EXISTS (
        SELECT 1 FROM partner_video_notices n WHERE n.edition=? AND n.user_id=e.id)
      ON CONFLICT(id) DO NOTHING`).bind(edition,edition),
    db.prepare(`INSERT OR IGNORE INTO partner_video_notices(user_id,edition,email_state)
      SELECT n.user_id,?,CASE WHEN a.email_enabled=1 THEN 'pending' ELSE 'off' END
      FROM notifications n LEFT JOIN partner_video_alerts a ON a.user_id=n.user_id
      WHERE n.id='video-'||?||'-'||n.user_id`).bind(edition,edition),
    db.prepare('INSERT OR IGNORE INTO partner_video_editions(edition) VALUES(?)').bind(edition),
  ])
  return notices.meta.changes
}

export async function emailRecipient(db:D1Database,id:string){
  const row=await db.prepare(`SELECT lower(trim(u.email)) email
    FROM users u JOIN marketing_email_preferences m ON m.user_id=u.id
    JOIN affiliate_profiles a ON a.user_id=u.id AND a.is_active=1
    WHERE u.id=? AND u.is_active=1 AND u.email_verified=1 AND u.status='approved'
      AND coalesce(u.is_demo,0)=0 AND m.referral_rewards_opt_in=1
      AND m.eligibility_basis IN ('explicit_opt_in','guardian_confirmed')
      AND m.consent_version IS NOT NULL AND m.unsubscribed_at IS NULL
      AND m.provider_sync_status<>'suppressed'`).bind(id).first<{email:string}>()
  if(!row?.email||row.email.length>254||!/^\S+@\S+\.\S+$/.test(row.email))return null
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.email))
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
  const blocked=await db.prepare(`SELECT 1 FROM marketing_email_suppressions
    WHERE (user_id=? OR email_hash=?) AND (expires_at IS NULL OR datetime(expires_at)>datetime('now'))`)
    .bind(id,hash).first()
  return blocked?null:row.email
}

type Mail=(to:string,subject:string,html:string,key:string)=>Promise<boolean>
const retryMs=15*60*1000
const emailHtml=`<div style="max-width:540px;margin:auto;font:16px/1.6 Arial;color:#062e28">
<p style="background:#062e28;color:#ffdc58;padding:16px;font-weight:bold">BRILLA PREP &nbsp; / &nbsp; PARTNER HUB</p>
<h2>Your new videos are ready</h2>
<p>Try a BECE, WASSCE or NSMQ challenge, show how Brilla Prep works or share a weekly study tip.</p>
<p>Save a fresh video and copy its matching caption so you can see which clips lead to paid subscriptions. Keep the disclosure in your post.</p>
<p><a style="background:#006247;color:white;padding:12px;display:inline-block" href="https://brillaprep.org/affiliate?studio=weekly">Choose a video</a></p>
<p>You opted into Monday video emails. <a href="https://brillaprep.org/affiliate?studio=weekly">Manage or turn off Monday email</a> in Marketing studio.</p></div>`

export async function deliverVideoMail(db:D1Database,time:number,send:Mail){
  const now=new Date(time)
  if(now.getUTCDay()!==1||now.getUTCHours()<6)return
  const edition=now.toISOString().slice(0,10)
  const {results}=await db.prepare(`SELECT user_id FROM partner_video_notices
    WHERE edition=? AND email_state='pending' AND next_try<=?
    ORDER BY attempts,user_id LIMIT 8`).bind(edition,time).all<{user_id:string}>()
  for(const {user_id:id} of results){
    const lease=await db.prepare(`UPDATE partner_video_notices SET next_try=?,attempts=attempts+1
      WHERE user_id=? AND edition=? AND email_state='pending' AND next_try<=?
      RETURNING attempts`).bind(time+retryMs,id,edition,time).first<{attempts:number}>()
    if(!lease)continue
    const email=await emailRecipient(db,id)
    const consent=email && await db.prepare(`SELECT 1 FROM partner_video_alerts WHERE user_id=? AND enabled=1 AND email_enabled=1`).bind(id).first()
    let state='suppressed'
    if(email&&consent){
      const sent=await send(email,'Your Brilla Prep videos for '+edition,emailHtml,'partner-video-'+edition+'-'+id).catch(()=>false)
      state=sent?'sent':lease.attempts>=4?'failed':'pending'
    }
    await db.prepare(`UPDATE partner_video_notices SET email_state=?
      WHERE user_id=? AND edition=? AND attempts=?`).bind(state,id,edition,lease.attempts).run()
  }
}
