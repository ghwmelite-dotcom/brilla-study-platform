// Monday 00:00 UTC through today, one qualifying day per learner.
export const leagueSQL=`WITH days AS (
 SELECT u.school_id school,u.id learner,date(p.completed_at) day
 FROM practice_sessions p JOIN users u ON u.id=p.user_id
 WHERE p.completed_at>=date('now','-6 days','weekday 1') AND datetime(p.completed_at)<=datetime('now')
 AND u.role='student' AND u.is_active=1 AND u.status='approved' AND coalesce(u.is_demo,0)=0
 AND coalesce(p.is_demo_data,0)=0 AND p.questions_count>0
 GROUP BY u.school_id,u.id,date(p.completed_at)
 HAVING sum(p.questions_count)>=5
)
SELECT s.name school,count(*) points FROM days d JOIN schools s ON s.id=d.school
WHERE s.status='active' GROUP BY s.id HAVING count(distinct learner)>=5
ORDER BY points DESC,s.name,s.id LIMIT 10`;

// Campaign boundaries are derived on the server. Anonymous scorecards never enter this query.
export const warsSQL=`WITH days AS (
 SELECT u.school_id school,u.id learner,date(p.completed_at) day
 FROM practice_sessions p JOIN users u ON u.id=p.user_id
 WHERE p.completed_at>=? AND p.completed_at<date(?,'+1 day')
 AND datetime(p.completed_at)<=datetime('now')
 AND u.role='student' AND u.is_active=1 AND u.status='approved' AND coalesce(u.is_demo,0)=0
 AND coalesce(p.is_demo_data,0)=0 AND p.questions_count>0
 GROUP BY u.school_id,u.id,date(p.completed_at)
 HAVING sum(p.questions_count)>=5
), scores AS (
 SELECT s.name school,count(*) points FROM days d JOIN schools s ON s.id=d.school
 WHERE s.status='active' GROUP BY s.id HAVING count(distinct learner)>=5
), ranked AS (
 SELECT school,points,rank() OVER (ORDER BY points DESC) position FROM scores
)
SELECT school,points,position FROM ranked WHERE position<=10 ORDER BY position,school LIMIT 100`;

// Subject-specific evidence only. Compare full days against the prior 90 days.
export const weekSQL=`WITH latest AS (
 SELECT date(a.created_at) day,a.question_id,a.is_correct,
 row_number() OVER (PARTITION BY date(a.created_at),a.question_id ORDER BY datetime(a.created_at) DESC,a.rowid DESC) pos
 FROM question_attempts a JOIN practice_question_versions v ON v.attempt_id=a.id AND v.question_id=a.question_id
 JOIN subjects s ON s.id=v.subject_id AND s.is_active=1
 WHERE a.user_id=? AND coalesce(a.is_demo_data,0)=0 AND a.created_at>=date('now','-90 days')
 AND datetime(a.created_at)<=datetime('now') AND v.subject_id=? AND s.exam_type_id=?
)
SELECT day,count(*) tried,sum(is_correct) correct FROM latest WHERE pos=1 GROUP BY day ORDER BY day`;
