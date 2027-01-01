-- Partner is an additional workspace, never an authority-bearing role.
CREATE TABLE IF NOT EXISTS partner_entries (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    preference TEXT NOT NULL CHECK(preference IN ('independent','official'))
);
CREATE TABLE IF NOT EXISTS partner_pilots (
    id TEXT PRIMARY KEY,
    email TEXT COLLATE NOCASE NOT NULL,
    user_id TEXT REFERENCES users(id),
    creator TEXT NOT NULL,
    channel TEXT NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('applied','offered','signed','accepted','closed')),
    created_at TEXT NOT NULL,
    issuer TEXT, offered_at TEXT, fee_ghs INTEGER, pay_days INTEGER, start_day TEXT,
    terms TEXT, creator_signature TEXT, signed_at TEXT,
    company_signature TEXT, accepted_at TEXT, countersigner TEXT,
    trial_start TEXT, trial_end TEXT, closed_at TEXT, closed_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS partner_single_open ON partner_pilots(email) WHERE state <> 'closed';
CREATE UNIQUE INDEX IF NOT EXISTS partner_single_account ON partner_pilots(user_id) WHERE state <> 'closed';
CREATE UNIQUE INDEX IF NOT EXISTS partner_one_evaluation ON partner_pilots(user_id) WHERE trial_start IS NOT NULL;
-- The reservation and benefit are one atomic write. No checkout or settlement is created.
CREATE TRIGGER IF NOT EXISTS partner_evaluation_after_start
AFTER UPDATE OF trial_start ON partner_pilots
WHEN OLD.trial_start IS NULL AND NEW.trial_start IS NOT NULL
BEGIN
 UPDATE users SET subscription_tier_id='tier_student_monthly', subscription_expires_at=NEW.trial_end,
    ai_grading_credits=coalesce(ai_grading_credits,0)+(SELECT ai_grading_quota FROM subscription_tiers WHERE id='tier_student_monthly'),
    updated_at=datetime('now')
 WHERE id=NEW.user_id AND email=NEW.email COLLATE NOCASE AND email_verified=1 AND role='student'
   AND status='approved' AND is_active=1 AND coalesce(subscription_tier_id,'tier_free')='tier_free'
   AND (subscription_expires_at IS NULL OR julianday(subscription_expires_at)<=julianday('now'))
   AND (trial_expires_at IS NULL OR julianday(trial_expires_at)<=julianday('now'))
   AND EXISTS(SELECT 1 FROM subscription_tiers WHERE id='tier_student_monthly' AND is_active=1 AND ai_grading_quota>0);
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'evaluation unavailable') END;
END;
