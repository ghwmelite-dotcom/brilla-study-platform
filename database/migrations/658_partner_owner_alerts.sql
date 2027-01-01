-- Transactional owner outbox. No backfill and no copies of names, signatures or contact details.
CREATE TABLE IF NOT EXISTS partner_owner_alerts (
  kind TEXT NOT NULL CHECK (kind IN ('registered','claimed','premium','signed','test')),
  source_id TEXT NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  happened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  retry_at INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  delivered_at TEXT,
  PRIMARY KEY (kind,source_id),
  CHECK ((kind='test' AND user_id IS NULL) OR (kind<>'test' AND user_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS partner_owner_due ON partner_owner_alerts(retry_at,happened_at)
  WHERE delivered_at IS NULL;

-- Ordinary students also receive an affiliate code. Only explicit Partner Hub entries count.
CREATE TRIGGER IF NOT EXISTS partner_owner_registration
AFTER INSERT ON partner_entries
BEGIN
  INSERT OR IGNORE INTO partner_owner_alerts(kind,source_id,user_id)
  VALUES ('registered',NEW.user_id,NEW.user_id);
END;
CREATE TRIGGER IF NOT EXISTS partner_owner_claim
AFTER UPDATE OF user_id ON partner_pilots
WHEN OLD.user_id IS NULL AND NEW.user_id IS NOT NULL AND OLD.state='offered' AND NEW.state='offered'
BEGIN
  INSERT OR IGNORE INTO partner_owner_alerts(kind,source_id,user_id)
  VALUES ('claimed',NEW.id,NEW.user_id);
END;
CREATE TRIGGER IF NOT EXISTS partner_owner_premium
AFTER UPDATE OF trial_start ON partner_pilots
WHEN OLD.trial_start IS NULL AND NEW.trial_start IS NOT NULL AND NEW.trial_end IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO partner_owner_alerts(kind,source_id,user_id)
  VALUES ('premium',NEW.id,NEW.user_id);
END;
CREATE TRIGGER IF NOT EXISTS partner_owner_signature
AFTER UPDATE OF state ON partner_pilots
WHEN OLD.state='offered' AND NEW.state='signed' AND NEW.signed_at IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO partner_owner_alerts(kind,source_id,user_id)
  VALUES ('signed',NEW.id,NEW.user_id);
END;
