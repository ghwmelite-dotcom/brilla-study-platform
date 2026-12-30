-- One row per pseudonymous visit and tagged edition link. No per-viewer Studio access.
CREATE TABLE IF NOT EXISTS video_growth (
  visit TEXT NOT NULL REFERENCES growth_visits(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  entered TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now')),
  started INTEGER NOT NULL DEFAULT 0,
  finished INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (visit,code)
);
CREATE INDEX IF NOT EXISTS video_growth_code ON video_growth(code,visit);
