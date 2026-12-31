CREATE TABLE IF NOT EXISTS search_sessions (
 id TEXT PRIMARY KEY,
 visit TEXT NOT NULL REFERENCES growth_visits(id) ON DELETE CASCADE,
 landing TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('organic','paid','campaign','other')),
 device TEXT NOT NULL CHECK(device IN ('mobile','desktop')),
 entered TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 started INTEGER NOT NULL DEFAULT 0,
 answered INTEGER NOT NULL DEFAULT 0,
 finished INTEGER NOT NULL DEFAULT 0,
 registered INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS search_sessions_entered ON search_sessions(entered);
CREATE UNIQUE INDEX IF NOT EXISTS search_registration ON search_sessions(visit) WHERE registered=1;
