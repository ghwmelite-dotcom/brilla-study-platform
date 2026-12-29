-- An account-wide target, independent of daily progress, rewards and billing.
CREATE TABLE student_daily_goals (
  student TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  goal INTEGER NOT NULL CHECK (goal IN (5, 10)),
  version TEXT NOT NULL
);
