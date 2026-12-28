CREATE TABLE minute_attempts (
  student TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL, exercise INTEGER NOT NULL CHECK(exercise BETWEEN 0 AND 89),
  correct INTEGER NOT NULL CHECK(correct IN (0,1)),
  source TEXT NOT NULL CHECK(source IN ('web','bot','mini')),
  receipt TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(student, day)
);
CREATE INDEX minute_recent ON minute_attempts(day,student);
CREATE TABLE minute_preferences (
  student TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  exam TEXT CHECK(exam IN ('BECE','WASSCE')),
  compete INTEGER NOT NULL DEFAULT 0, remind INTEGER NOT NULL DEFAULT 0,
  last_reminder TEXT
);
