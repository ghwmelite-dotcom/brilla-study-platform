const channels = ['direct','referral','whatsapp','google','facebook','instagram','tiktok','youtube','video','school','other'];

export async function recordVisit(db: D1Database, body: { id?: string; channel?: string; stage?: string }, student?: string) {
  if (typeof body?.id !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(body.id)) return false;
  if (student) {
    await db.prepare(`UPDATE OR IGNORE growth_visits SET student = ?
      WHERE id = ? AND student IS NULL AND EXISTS (
        SELECT 1 FROM users WHERE id = ? AND role='student' AND coalesce(is_demo,0)=0
        AND datetime(created_at) BETWEEN first_seen AND datetime(first_seen,'+30 days'))`)
      .bind(student,body.id,student).run();
  } else {
    if (!channels.includes(body.channel ?? '') || !['visit','start','finish'].includes(body.stage ?? '')) return false;
    await db.prepare(`INSERT INTO growth_visits(id,channel,started,finished)
      VALUES(?,?,CASE WHEN ?!='visit' THEN CURRENT_TIMESTAMP END,CASE WHEN ?='finish' THEN CURRENT_TIMESTAMP END)
      ON CONFLICT(id) DO UPDATE SET started=coalesce(started,excluded.started), finished=coalesce(finished,excluded.finished)
      WHERE (started IS NULL AND excluded.started IS NOT NULL) OR (finished IS NULL AND excluded.finished IS NOT NULL)`)
      .bind(body.id,body.channel,body.stage,body.stage).run();
  }
  return true;
}

export async function growthReport(db: D1Database) {
  const base = `
    WITH activity AS (
      SELECT user_id, min(datetime(completed_at)) first_play, max(datetime(completed_at)) last_play
      FROM practice_sessions WHERE questions_count>0 AND coalesce(is_demo_data,0)=0 GROUP BY user_id
    ), money AS (
      SELECT user_id, min(datetime(settlement_applied_at)) first_paid, count(*) purchases,
        sum(CASE WHEN datetime(settlement_applied_at)>=datetime('now','-30 days') THEN amount ELSE 0 END) gross
      FROM payment_transactions WHERE plan_type='student' AND reference GLOB 'SUB_*'
        AND status='success' AND settlement_applied_at IS NOT NULL
        AND CASE WHEN json_valid(metadata) THEN coalesce(json_extract(metadata,'$.oneOffLiveTest'),0)=0 ELSE 1 END
      GROUP BY user_id
    ), learners AS (
      SELECT u.id, datetime(u.created_at) joined, u.referred_by, a.*, m.first_paid,m.purchases,m.gross,
        datetime(t.started_at) trial, datetime(t.expires_at) expiry,t.status trial_status
      FROM users u LEFT JOIN activity a ON a.user_id=u.id LEFT JOIN money m ON m.user_id=u.id
      LEFT JOIN user_trials t ON t.user_id=u.id WHERE u.role='student' AND coalesce(u.is_demo,0)=0
    )`;
  const rows = await db.prepare(`${base}, cohort AS (
      SELECT v.channel,v.started,v.finished,l.* FROM growth_visits v LEFT JOIN learners l ON v.student=l.id
      WHERE v.first_seen>=datetime('now','-30 days')
    )
    SELECT channel,count(*) visits,count(started) starts,count(finished) finishes,
      count(id) registrations,count(first_play) activated,
      count(CASE WHEN finished<=joined THEN 1 END) saved,
      count(CASE WHEN finished<=joined AND first_play IS NOT NULL THEN 1 END) practiced,
      count(CASE WHEN finished<=joined AND first_play<=trial THEN 1 END) trials,
      count(CASE WHEN finished<=joined AND first_play<=trial AND trial<=first_paid THEN 1 END) paid,
      count(CASE WHEN finished<=joined AND first_play<=trial AND trial<=first_paid AND purchases>1 THEN 1 END) renewed,
      count(first_paid) buyers,count(CASE WHEN joined<=datetime('now','-7 days') THEN 1 END) eligible,
      count(CASE WHEN last_play>=datetime(joined,'+7 days') THEN 1 END) retained
    FROM cohort GROUP BY channel ORDER BY visits DESC`).all();
  const totals = await db.prepare(`${base}
    SELECT count(CASE WHEN last_play>=datetime('now','-1 day') THEN 1 END) daily,
      count(CASE WHEN last_play>=datetime('now','-30 days') THEN 1 END) monthly,
      count(CASE WHEN joined>=datetime('now','-30 days') THEN 1 END) registrations,
      count(CASE WHEN first_play>=datetime('now','-30 days') THEN 1 END) activated,
      count(CASE WHEN joined>=datetime('now','-30 days') AND referred_by IS NOT NULL THEN 1 END) referred,
      count(CASE WHEN trial>=datetime('now','-30 days') THEN 1 END) trials,
      count(CASE WHEN trial>=datetime('now','-30 days') AND first_paid>=trial THEN 1 END) converted,
      count(CASE WHEN expiry BETWEEN datetime('now','-30 days') AND datetime('now') AND trial_status='expired' THEN 1 END) expired,
      count(CASE WHEN gross>0 THEN 1 END) buyers,
      count(CASE WHEN gross>0 AND purchases>1 THEN 1 END) repeat,
      round(coalesce(sum(gross),0),2) revenue FROM learners`).first();
  return { channels: rows.results, totals };
}
