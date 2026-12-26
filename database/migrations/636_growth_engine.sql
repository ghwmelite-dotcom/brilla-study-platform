CREATE TABLE growth_visits (
  id TEXT PRIMARY KEY NOT NULL,
  channel TEXT NOT NULL,
  first_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started TEXT,
  finished TEXT,
  student TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX growth_first_seen ON growth_visits(first_seen);

CREATE TABLE growth_plans (
  student TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  exam TEXT NOT NULL,
  subject TEXT NOT NULL,
  answers TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0 CHECK(completed BETWEEN 0 AND 16383)
);

CREATE TABLE growth_sponsors (
  digest TEXT PRIMARY KEY NOT NULL,
  student TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL REFERENCES subscription_tiers(id),
  reference TEXT NOT NULL UNIQUE,
  expires TEXT NOT NULL DEFAULT (datetime('now','+24 hours')),
  UNIQUE(student,plan)
);
