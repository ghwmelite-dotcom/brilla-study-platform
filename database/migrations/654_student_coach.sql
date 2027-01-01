-- A null snapshot keeps a version after clearing, so an offline device cannot resurrect a deleted week.
CREATE TABLE student_coach (
  student TEXT NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  snapshot TEXT CHECK(snapshot IS NULL OR (length(snapshot)<=16384 AND json_valid(snapshot))),
  version TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
