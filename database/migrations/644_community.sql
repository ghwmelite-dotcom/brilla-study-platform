-- Additive only. Existing messages remain readable.
CREATE TABLE community_tickets (
  ticket TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  member TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE INDEX community_expiry ON community_tickets(expires);
CREATE TABLE community_receipts (
  message TEXT NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  member TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(message, member)
);
CREATE TABLE community_files (
  message TEXT PRIMARY KEY REFERENCES chat_messages(id) ON DELETE CASCADE,
  mime TEXT NOT NULL, object_key TEXT NOT NULL UNIQUE
);
CREATE TABLE community_marks (
  member TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  PRIMARY KEY(member,message)
);
CREATE TABLE community_reviews (
  message TEXT PRIMARY KEY REFERENCES chat_messages(id) ON DELETE CASCADE,
  staff TEXT NOT NULL REFERENCES users(id),
  reviewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE community_requests (
  message TEXT PRIMARY KEY REFERENCES chat_messages(id) ON DELETE CASCADE,
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE community_briefings (
  member TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  minute INTEGER NOT NULL, calls INTEGER NOT NULL, PRIMARY KEY(member,minute)
);
CREATE TABLE community_pins (
 room TEXT PRIMARY KEY REFERENCES chat_rooms(id) ON DELETE CASCADE,
 message TEXT NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
 staff TEXT NOT NULL REFERENCES users(id)
);
CREATE TABLE community_squads (
 room TEXT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
 week TEXT NOT NULL, member TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 team INTEGER NOT NULL, seat INTEGER NOT NULL CHECK(seat BETWEEN 1 AND 5),
 joined TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(room,week,member), UNIQUE(room,week,team,seat)
);
CREATE TABLE community_daily_posts (
 id TEXT PRIMARY KEY, state TEXT NOT NULL CHECK(state IN ('claimed','confirmed','review'))
);
