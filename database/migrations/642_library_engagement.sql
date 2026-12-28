CREATE TABLE IF NOT EXISTS library_engagement (
  event_id INTEGER PRIMARY KEY,
  student TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource TEXT NOT NULL REFERENCES library_resources(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK(action IN ('preview','pricing','read','answer','practice','brie')),
  recorded TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS library_daily ON library_engagement(student,resource,action,date(recorded));
CREATE INDEX IF NOT EXISTS library_recent ON library_engagement(recorded);
CREATE INDEX IF NOT EXISTS library_item ON library_engagement(resource);
