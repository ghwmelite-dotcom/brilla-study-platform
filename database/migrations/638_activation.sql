-- One first occurrence per step and browser; no direct student identifiers.
CREATE TABLE activation_steps (
  visit TEXT NOT NULL REFERENCES growth_visits(id) ON DELETE CASCADE,
  step TEXT NOT NULL,
  device TEXT NOT NULL,
  entry TEXT NOT NULL,
  automated INTEGER NOT NULL CHECK(automated IN (0,1)),
  subject TEXT,
  recorded TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (visit,step)
) WITHOUT ROWID;
CREATE INDEX activation_window ON activation_steps(recorded);
