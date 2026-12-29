CREATE TABLE exam_drafts (
  student TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  revision TEXT NOT NULL,
  payload TEXT NOT NULL,
  saved INTEGER NOT NULL,
  PRIMARY KEY(student,path)
);
CREATE INDEX exam_drafts_expiry ON exam_drafts(saved);
