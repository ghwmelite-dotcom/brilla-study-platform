// Read only the learner's versioned attempts. A retry replaces, rather than
// multiplies, evidence for an item. Never reassign history to a new topic.
export const RECENT_EVIDENCE_DAYS = 180;
export const learningEvidence = `
  WITH latest AS (
    SELECT v.topic_id, a.is_correct, a.created_at, a.id,
      row_number() OVER (PARTITION BY v.question_id ORDER BY a.created_at DESC, a.rowid DESC) AS retry
    FROM question_attempts a
    JOIN practice_question_versions v ON v.attempt_id = a.id AND v.question_id = a.question_id
    JOIN topics original ON original.id = v.topic_id AND original.subject_id = v.subject_id
    WHERE a.user_id = ? AND v.subject_id = ?
      AND datetime(a.created_at) >= datetime('now','-${RECENT_EVIDENCE_DAYS} days')
  ), ranked AS (
    SELECT *, row_number() OVER (PARTITION BY topic_id ORDER BY created_at DESC,id DESC) AS position
    FROM latest WHERE retry = 1
  ), evidence AS (
    SELECT topic_id, count(*) AS attempts, sum(is_correct) AS correct,
      round(avg(is_correct)*100) AS mastery,
      sum(date(created_at)=date('now')) AS today, max(created_at) AS last_seen,
      CASE WHEN count(*)=10 THEN
        sum(CASE WHEN position<=5 THEN is_correct ELSE -is_correct END)*20
      END AS change
    FROM ranked WHERE position<=10 GROUP BY topic_id
  )
`;
