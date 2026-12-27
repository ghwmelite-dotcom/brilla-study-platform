CREATE TABLE exam_calendar_versions (
  exam TEXT NOT NULL CHECK (exam IN ('bece','wassce')),
  revision INTEGER NOT NULL CHECK (revision > 0),
  schedule TEXT NOT NULL CHECK (json_valid(schedule)),
  editor TEXT NOT NULL,
  published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (exam,revision)
) WITHOUT ROWID;
