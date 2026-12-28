-- Additive. No changes to users.role, subscription tiers or historical attempts.
CREATE TABLE studio_grants (
  seq INTEGER PRIMARY KEY,
  subject TEXT NOT NULL REFERENCES subjects(id),
  staff TEXT NOT NULL REFERENCES users(id),
  duty TEXT NOT NULL CHECK(duty IN ('specialist','reviewer','director','revoked')),
  actor TEXT NOT NULL REFERENCES users(id),
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(actor<>staff)
);
CREATE INDEX studio_staff ON studio_grants(staff,subject,seq);
CREATE VIEW studio_access AS
SELECT g.subject,g.staff,g.duty,g.seq FROM studio_grants g
JOIN users u ON u.id=g.staff AND u.role='teacher' AND u.email_verified=1
  AND u.status='approved' AND u.is_active=1
WHERE g.duty<>'revoked' AND NOT EXISTS
(SELECT 1 FROM studio_grants n WHERE n.subject=g.subject AND n.staff=g.staff AND n.seq>g.seq);

CREATE TABLE studio_events (
  doc TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>0),
  subject TEXT NOT NULL REFERENCES subjects(id),
  author TEXT NOT NULL REFERENCES users(id),
  actor TEXT NOT NULL REFERENCES users(id),
  reviewer TEXT REFERENCES users(id),
  stage TEXT NOT NULL CHECK(stage IN ('draft','submitted','returned','reviewed','approved','published')),
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  note TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(doc,revision),
  CHECK(author IS NOT reviewer),
  CHECK(stage NOT IN ('approved','published') OR (reviewer IS NOT NULL AND actor NOT IN (author,reviewer)))
);
CREATE INDEX studio_queue ON studio_events(subject,stage,at);
CREATE VIEW studio_latest AS SELECT e.* FROM studio_events e
WHERE NOT EXISTS (SELECT 1 FROM studio_events n WHERE n.doc=e.doc AND n.revision>e.revision);

CREATE TRIGGER studio_authority BEFORE INSERT ON studio_events
BEGIN
  SELECT CASE WHEN NEW.stage='published' AND json_extract(NEW.payload,'$.original.id') IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM questions q WHERE q.id=json_extract(NEW.payload,'$.original.id')
      AND q.subject_id=NEW.subject AND q.question_type='multiple_choice' AND q.past_paper_id IS NULL
      AND q.image_url IS NULL AND q.options=json_extract(NEW.payload,'$.original.rawOptions')
      AND q.question_text=json_extract(NEW.payload,'$.original.item.prompt')
      AND q.correct_answer=json_extract(NEW.payload,'$.original.item.answer')
      AND q.topic_id IS json_extract(NEW.payload,'$.original.item.topic')
      AND coalesce(q.explanation,'')=json_extract(NEW.payload,'$.original.item.explanation')
      AND q.difficulty=json_extract(NEW.payload,'$.original.item.difficulty')
      AND q.marks IS json_extract(NEW.payload,'$.original.item.marks'))
    THEN RAISE(ABORT,'studio stale') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM studio_access a JOIN subjects s ON s.id=a.subject AND s.is_active=1
    WHERE a.subject=NEW.subject AND a.staff=NEW.actor AND (
      (a.duty='specialist' AND NEW.actor=NEW.author AND NEW.stage IN ('draft','submitted'))
      OR (a.duty='reviewer' AND NEW.actor<>NEW.author AND NEW.stage IN ('reviewed','returned'))
      OR (a.duty='director' AND NEW.actor<>NEW.author AND NEW.stage IN ('approved','published','returned'))
    )
  ) THEN RAISE(ABORT,'studio access changed') END;
END;
CREATE TRIGGER studio_keep_update BEFORE UPDATE ON studio_events
BEGIN SELECT RAISE(ABORT,'immutable history'); END;
CREATE TRIGGER studio_keep_delete BEFORE DELETE ON studio_events
BEGIN SELECT RAISE(ABORT,'immutable history'); END;
CREATE TRIGGER studio_grant_update BEFORE UPDATE ON studio_grants
BEGIN SELECT RAISE(ABORT,'immutable grants'); END;
CREATE TRIGGER studio_grant_delete BEFORE DELETE ON studio_grants
BEGIN SELECT RAISE(ABORT,'immutable grants'); END;
