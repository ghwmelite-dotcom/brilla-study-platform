-- Independent of payment and commission tables. No visitor contact information.
CREATE TABLE IF NOT EXISTS partner_video_visits (
 id TEXT PRIMARY KEY,
 affiliate_id TEXT NOT NULL REFERENCES affiliate_profiles(id) ON DELETE CASCADE,
 video TEXT NOT NULL,
 visited_at TEXT NOT NULL DEFAULT (datetime('now')),
 referral_id TEXT UNIQUE REFERENCES affiliate_referrals(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS partner_video_owner ON partner_video_visits(affiliate_id,video);
CREATE INDEX IF NOT EXISTS partner_video_expiry ON partner_video_visits(visited_at) WHERE referral_id IS NULL;
CREATE TABLE IF NOT EXISTS partner_video_alerts (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 email_enabled INTEGER NOT NULL DEFAULT 0 CHECK(email_enabled IN (0,1)),
 email_consent_at TEXT,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS partner_video_editions (
 edition TEXT PRIMARY KEY,
 ready_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS partner_video_notices (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 edition TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 next_try INTEGER NOT NULL DEFAULT 0,
 email_state TEXT NOT NULL DEFAULT 'off' CHECK(email_state IN ('off','pending','sent','suppressed','failed')),
 PRIMARY KEY(edition,user_id)
);
