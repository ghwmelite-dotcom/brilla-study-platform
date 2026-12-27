// Read-only. Use the beneficiary for sponsored purchases, never the payer's details.
const settled=`WITH students AS (
 SELECT id,datetime(created_at) joined,referred_by FROM users WHERE role='student' AND coalesce(is_demo,0)=0
), paid AS (
 SELECT p.id,p.user_id,datetime(p.settlement_applied_at) stamp,p.amount,p.billing_cycle,p.plan_id,
 CASE WHEN json_valid(metadata) THEN datetime(json_extract(metadata,'$.grantedExpiry')) END expiry,
 CASE WHEN json_valid(metadata) THEN json_extract(metadata,'$.sponsored')=1 ELSE 0 END sponsored
 FROM payment_transactions p JOIN students u ON u.id=p.user_id
 WHERE p.plan_type='student' AND p.reference GLOB 'SUB_*' AND p.currency='GHS'
 AND p.status='success' AND p.refunded_at IS NULL AND datetime(p.settlement_applied_at) BETWEEN u.joined AND CURRENT_TIMESTAMP
 AND CASE WHEN json_valid(metadata) THEN coalesce(json_extract(metadata,'$.oneOffLiveTest'),0)=0 ELSE metadata IS NULL END
)`;
const demand=`WITH activity AS (
 SELECT DISTINCT u.id,u.school_id,p.subject_id FROM practice_sessions p JOIN users u ON p.user_id=u.id
 WHERE u.role='student' AND coalesce(u.is_demo,0)=0 AND coalesce(p.is_demo_data,0)=0
 AND p.questions_count>0 AND datetime(p.completed_at) BETWEEN datetime('now','-30 days') AND CURRENT_TIMESTAMP
)`;
export async function insights(db:D1Database){
 const cohort=await db.prepare(settled+`, grouped AS (
 SELECT u.id,EXISTS(SELECT 1 FROM practice_sessions p WHERE p.user_id=u.id AND p.questions_count>0
 AND coalesce(p.is_demo_data,0)=0 AND datetime(p.completed_at) BETWEEN u.joined AND CURRENT_TIMESTAMP) practiced,
 EXISTS(SELECT 1 FROM paid WHERE user_id=u.id) buyer,
 EXISTS(SELECT 1 FROM affiliate_profiles a JOIN students s ON s.id=a.user_id
 WHERE a.referral_code=u.referred_by AND s.id<>u.id AND a.tier_id='tier_scout') scout
 FROM students u WHERE joined BETWEEN datetime('now','-30 days') AND CURRENT_TIMESTAMP)
 SELECT count(*) registrations,count(*) FILTER(WHERE practiced) practiced,count(*) FILTER(WHERE buyer) buyers,
 count(*) FILTER(WHERE scout) scouts,count(*) FILTER(WHERE scout AND buyer) converted FROM grouped`).first();
 const channels=await db.prepare(settled+`
 SELECT coalesce(v.channel,'Unattributed') channel,count(*) purchases,round(sum(p.amount),2) gross,
 count(*) FILTER(WHERE sponsored) sponsored FROM paid p LEFT JOIN growth_visits v ON v.student=p.user_id AND datetime(v.first_seen)<=p.stamp
 WHERE stamp>=datetime('now','-30 days') GROUP BY 1 ORDER BY gross DESC`).all();
 const repeats=await db.prepare(settled+`, ranked AS (
 SELECT *,row_number() OVER(PARTITION BY user_id ORDER BY stamp,id) seq,
 lead(stamp) OVER(PARTITION BY user_id ORDER BY stamp,id) following,
 CASE billing_cycle WHEN 'monthly' THEN 31 WHEN 'yearly' THEN 366 END days FROM paid)
 SELECT billing_cycle cycle,count(*) eligible,count(*) FILTER(WHERE following>stamp AND following<=datetime(stamp,'+'||days||' days')) returned
 FROM ranked WHERE seq=1 AND datetime(stamp,'+'||days||' days')>datetime('now','-30 days')
 AND datetime(stamp,'+'||days||' days')<=CURRENT_TIMESTAMP GROUP BY billing_cycle`).all();
 const renewals=await db.prepare(settled+`, grants AS (
 SELECT *,lead(stamp) OVER w following,lead(plan_id) OVER w next_plan,lead(expiry) OVER w next_expiry
 FROM paid WINDOW w AS (PARTITION BY user_id ORDER BY stamp,id))
 SELECT billing_cycle cycle,count(*) eligible,
 count(*) FILTER(WHERE next_plan=plan_id AND following>stamp AND following<=datetime(expiry,'+7 days') AND next_expiry>expiry) renewed
 FROM grants WHERE plan_id IS NOT NULL AND expiry>stamp AND billing_cycle IN ('monthly','yearly')
 AND expiry>datetime('now','-37 days') AND expiry<=datetime('now','-7 days') GROUP BY billing_cycle`).all();
 const schools=await db.prepare(demand+`SELECT s.name,count(distinct a.id) learners FROM activity a JOIN schools s ON s.id=a.school_id
 WHERE s.status='active' GROUP BY s.id HAVING learners>=5 ORDER BY learners DESC,s.name LIMIT 10`).all();
 const subjects=await db.prepare(demand+`SELECT s.name,et.slug exam,count(distinct a.id) learners FROM activity a JOIN subjects s ON s.id=a.subject_id
 JOIN exam_types et ON et.id=s.exam_type_id WHERE s.is_active=1 GROUP BY s.id HAVING learners>=5 ORDER BY learners DESC,s.name LIMIT 10`).all();
 return {cohort,channels:channels.results,repeats:repeats.results,renewals:renewals.results,schools:schools.results,subjects:subjects.results};
}
