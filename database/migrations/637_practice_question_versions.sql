-- Preserve the pre-release representation for existing attempts; capture new ones atomically.
-- No user identifiers or submitted answers are duplicated.
CREATE TABLE practice_question_versions (
  attempt_id TEXT PRIMARY KEY NOT NULL REFERENCES question_attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  topic_id TEXT,
  exam_type_id TEXT,
  question_type TEXT NOT NULL,
  question_text TEXT NOT NULL,
  options TEXT,
  correct_answer TEXT NOT NULL,
  explanation TEXT,
  points INTEGER,
  marks INTEGER,
  origin TEXT NOT NULL CHECK(origin IN ('pre_release','at_submission'))
);

INSERT INTO practice_question_versions
SELECT a.id,q.id,q.subject_id,q.topic_id,q.exam_type_id,q.question_type,q.question_text,
       q.options,q.correct_answer,q.explanation,q.points,q.marks,'pre_release'
FROM question_attempts a JOIN questions q ON q.id=a.question_id;

CREATE TRIGGER capture_practice_question_version
AFTER INSERT ON question_attempts
BEGIN
  INSERT INTO practice_question_versions
  SELECT NEW.id,q.id,q.subject_id,q.topic_id,q.exam_type_id,q.question_type,q.question_text,
         q.options,q.correct_answer,q.explanation,q.points,q.marks,'at_submission'
  FROM questions q WHERE q.id=NEW.question_id;
  SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'QUESTION_VERSION_MISSING') END;
END;

CREATE TRIGGER protect_practice_question_version
BEFORE UPDATE ON practice_question_versions
BEGIN
  SELECT RAISE(ABORT,'IMMUTABLE_QUESTION_VERSION');
END;

CREATE TRIGGER protect_attempted_question
BEFORE DELETE ON questions
WHEN EXISTS (SELECT 1 FROM question_attempts WHERE question_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT,'QUESTION_HAS_HISTORY');
END;
