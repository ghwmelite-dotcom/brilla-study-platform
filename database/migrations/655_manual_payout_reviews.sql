-- A manual request, its delivery lease and its single final decision share one record.
CREATE TABLE IF NOT EXISTS manual_payout_reviews (
  payout_id TEXT PRIMARY KEY REFERENCES affiliate_payouts(id) ON DELETE CASCADE,
  request_key TEXT NOT NULL UNIQUE,
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at INTEGER NOT NULL DEFAULT 0,
  alerted_at TEXT,
  decision_id TEXT UNIQUE,
  decided_by TEXT,
  decided_at TEXT,
  receipt TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_manual_payout_due ON manual_payout_reviews(retry_at)
  WHERE alerted_at IS NULL;
