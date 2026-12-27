import type {SchoolExam} from '../../shared/calendar';
import type {TopicEvidence} from '../../shared/examReadiness';

export async function examEvidence(db:D1Database,user:string,exam:SchoolExam){
 const result=await db.prepare(`WITH latest AS (
 SELECT a.question_id,v.topic_id,v.subject_id,a.is_correct,a.created_at,
 row_number() OVER(PARTITION BY a.question_id ORDER BY datetime(a.created_at) DESC,a.rowid DESC) pos
 FROM question_attempts a JOIN practice_question_versions v ON v.attempt_id=a.id AND v.question_id=a.question_id
 WHERE a.user_id=? AND coalesce(a.is_demo_data,0)=0 AND datetime(a.created_at)>=datetime('now','-90 days')
 )
 SELECT s.id subjectId,s.name subject,t.id topicId,t.name topic,count(*) available,
 count(l.question_id) attempted,coalesce(sum(l.is_correct),0) correct,
 coalesce(sum(date(l.created_at)=date('now')),0) today,
 max(CASE WHEN g.id IS NULL THEN 0 ELSE 1 END) goal
 FROM subjects s JOIN topics t ON t.subject_id=s.id
 JOIN questions q ON q.subject_id=s.id AND q.topic_id=t.id
 LEFT JOIN latest l ON l.pos=1 AND l.question_id=q.id AND l.topic_id=t.id AND l.subject_id=s.id
 LEFT JOIN user_goals g ON g.subject_id=s.id AND g.user_id=? AND g.exam_type=? AND (g.exam_year=2027 OR g.exam_year IS NULL)
 WHERE s.exam_type_id=? AND s.is_active=1 GROUP BY s.id,t.id ORDER BY s.name,t.name,t.id`)
 .bind(user,user,exam,'exam_'+exam).all<TopicEvidence>();
 return result.results;
}
