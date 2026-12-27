// Only current questions still in their attempted topic can be redrawn.
// Latest answer wins, including a correction later on the same day.
export const recentErrors = `WITH ranked AS (
 SELECT a.question_id,a.is_correct,a.created_at,v.subject_id,v.topic_id,
 row_number() OVER (PARTITION BY a.question_id ORDER BY datetime(a.created_at) DESC,a.rowid DESC) position
 FROM question_attempts a JOIN practice_question_versions v ON v.attempt_id=a.id AND v.question_id=a.question_id
 WHERE a.user_id=? AND a.created_at>=datetime('now','-180 days')
)
SELECT q.*,r.created_at missed_at,t.name topic_name,s.name subject_name,et.slug exam_slug,s.slug subject_slug
FROM ranked r JOIN questions q ON q.id=r.question_id AND q.subject_id=r.subject_id AND q.topic_id=r.topic_id
JOIN subjects s ON s.id=q.subject_id AND s.is_active=1
JOIN exam_types et ON et.id=s.exam_type_id
JOIN topics t ON t.id=q.topic_id AND t.subject_id=q.subject_id
WHERE r.position=1 AND r.is_correct=0`;

export async function lastStudy(db:D1Database,user:string){
 return db.prepare(`WITH latest AS (
 SELECT max(datetime(created_at)) stamp,NULL paper FROM question_attempts WHERE user_id=?1 AND coalesce(is_demo_data,0)=0
 UNION ALL SELECT max(datetime(completed_at)),NULL FROM practice_sessions WHERE user_id=?1 AND questions_count>0 AND coalesce(is_demo_data,0)=0
 UNION ALL SELECT datetime(submitted_at),id FROM paper_attempts WHERE user_id=?1 AND status IN ('submitted','graded') AND coalesce(is_demo_data,0)=0)
 SELECT cast(julianday('now')-julianday(stamp) AS integer) idle,
 CASE WHEN stamp>=datetime('now','-3 days') THEN paper END paper
 FROM latest ORDER BY stamp DESC,paper DESC LIMIT 1`).bind(user).first();
}

export async function revisionSummary(db:D1Database,user:string){
 const week=await db.prepare(`SELECT count(*) answers,
   coalesce(sum(is_correct),0) correct,count(distinct date(created_at)) days,
   coalesce(sum(date(created_at)=date('now')),0) today
   FROM question_attempts WHERE user_id=? AND created_at>=date('now','-6 days')`).bind(user).first();
 const topics=await db.prepare(`SELECT subject_id subjectId,subject_name subject,topic_id topicId,topic_name topic,
   count(*) missed FROM (${recentErrors}) GROUP BY subject_id,topic_id
   ORDER BY missed DESC,min(missed_at),topic_id LIMIT 30`).bind(user).all();
 return {week,topics:topics.results};
}
