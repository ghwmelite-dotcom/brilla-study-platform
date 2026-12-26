// Called only after Paystack signature validation. Never initiates a refund.
export async function recordSubscriptionRefund(
  db: D1Database,
  event: string,
  data: Record<string, unknown>,
) {
  const reference = data.transaction_reference;
  if (typeof reference !== 'string' || !reference || reference.length > 200) return 'review';
  const amount = typeof data.amount === 'string' && /^\d+$/.test(data.amount)
    ? Number(data.amount) : data.amount;
  const payment = await db.prepare(`
    SELECT pt.id, pt.user_id, pt.plan_id, pt.amount, pt.currency, pt.status, st.user_type
    FROM payment_transactions pt JOIN subscription_tiers st ON pt.plan_id = st.id
    WHERE pt.reference = ?
  `).bind(reference).first<{
    id: string; user_id: string; plan_id: string; amount: number; currency: string;
    status: string; user_type: string;
  }>();
  const receipt = 'wh_' + crypto.randomUUID();
  const full = payment && payment.user_type !== 'school' && event === 'refund.processed'
    && data.status === 'processed' && data.currency === payment.currency
    && typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0
    && amount === Math.round(payment.amount * 100);
  if (!payment || !full) {
    const outcome = event === 'refund.processed' || event === 'refund.failed' ? 'review' : 'pending';
    const refundId = typeof data.refund_reference === 'string' ? data.refund_reference.slice(0, 150) : '';
    await db.prepare(`
      INSERT OR IGNORE INTO payment_webhook_receipts
        (id,event_type,event_key,transaction_reference,outcome)
      VALUES (?,?,?,?,?)
    `).bind(receipt, event, JSON.stringify([event, reference, refundId, Number.isSafeInteger(amount) ? amount : null]),
      reference, outcome).run();
    return outcome;
  }
  const id = payment.id;
  // Only the batch that inserted this unique receipt may reverse financial effects.
  const claimed = 'EXISTS (SELECT 1 FROM payment_webhook_receipts WHERE id = ?)';
  const commission = `SELECT * FROM affiliate_commissions
    WHERE transaction_id = ? AND effects_applied_at IS NOT NULL
      AND status IN ('approved','pending') AND payout_id IS NULL`;
  const results = await db.batch([
    db.prepare(`
      INSERT OR IGNORE INTO payment_webhook_receipts
        (id,event_type,event_key,transaction_reference,outcome)
      SELECT ?, 'refund.processed', ?, reference, CASE
        WHEN settlement_applied_at IS NOT NULL AND
          json_extract(CASE WHEN json_valid(metadata) THEN metadata ELSE '{}' END, '$.grantedExpiry') IS NULL
          THEN 'review'
        WHEN EXISTS (SELECT 1 FROM affiliate_commissions WHERE transaction_id = ?
          AND (status = 'paid' OR payout_id IS NOT NULL OR effects_applied_at IS NULL))
          THEN 'review'
        ELSE 'applied' END
      FROM payment_transactions WHERE id = ? AND status <> 'refunded'
    `).bind(receipt, 'refund.processed:' + reference, id, id),
    // Match the exact grant, never remove a newer renewal or an admin extension.
    db.prepare(`
      UPDATE users SET subscription_tier_id = 'tier_free', subscription_expires_at = NULL,
        ai_grading_credits = MAX(0, ai_grading_credits - MAX(0, grant_row.credits))
      FROM (
        SELECT json_extract(metadata,'$.grantedExpiry') AS expiry,
               json_extract(metadata,'$.grantedCredits') AS credits
        FROM payment_transactions WHERE id = ? AND json_valid(metadata) AND status = 'success'
      ) grant_row
      WHERE users.id = ? AND subscription_tier_id = ? AND subscription_expires_at = grant_row.expiry
        AND grant_row.credits IS NOT NULL AND ${claimed}
    `).bind(id, payment.user_id, payment.plan_id, receipt),
    db.prepare(`
      UPDATE affiliate_profiles SET
        pending_earnings = ROUND(pending_earnings - CASE WHEN c.status='pending' THEN c.amount ELSE 0 END, 2),
        available_earnings = ROUND(available_earnings - CASE WHEN c.status='approved' THEN c.amount ELSE 0 END, 2),
        total_earnings = ROUND(total_earnings - CASE WHEN c.status='approved' THEN c.amount ELSE 0 END, 2),
        successful_conversions = MAX(0, successful_conversions - 1)
      FROM (${commission}) c WHERE affiliate_profiles.id = c.affiliate_id AND ${claimed}
    `).bind(id, receipt),
    db.prepare(`
      UPDATE payment_webhook_receipts SET outcome='review' WHERE id=? AND EXISTS (
        SELECT 1 FROM affiliate_profiles a JOIN (${commission}) c ON a.id=c.affiliate_id
        WHERE a.available_earnings < 0 OR a.pending_earnings < 0
      )
    `).bind(receipt, id),
    db.prepare(`
      UPDATE users SET xp_points = MAX(0, xp_points - l.points)
      FROM points_ledger l WHERE l.id = ? AND users.id = l.user_id AND ${claimed}
        AND EXISTS (${commission})
    `).bind('pl_referral_' + id, receipt, id),
    db.prepare(`
      INSERT INTO points_ledger (id,user_id,points,source,source_ref,cycle_id,is_demo_data,expires_at)
      SELECT ?, user_id,-points,source,source_ref,cycle_id,is_demo_data,expires_at
      FROM points_ledger WHERE id=? AND ${claimed} AND EXISTS (${commission})
    `).bind('pl_refund_' + id, 'pl_referral_' + id, receipt, id),
    db.prepare(`
      INSERT INTO house_points (id,house_id,user_id,points,source,source_id,period,is_demo_data,expires_at)
      SELECT ?,house_id,user_id,-points,source,source_id,period,is_demo_data,expires_at
      FROM house_points WHERE id=? AND ${claimed} AND EXISTS (${commission})
    `).bind('hp_refund_' + id, 'hp_referral_' + id, receipt, id),
    db.prepare(`
      UPDATE affiliate_referrals SET status='churned', churned_at=datetime('now')
      WHERE first_payment_id=? AND ${claimed} AND EXISTS (${commission})
    `).bind(id, receipt, id),
    db.prepare(`
      UPDATE affiliate_commissions SET status='cancelled' WHERE transaction_id=?
        AND status IN ('pending','approved') AND payout_id IS NULL AND ${claimed}
    `).bind(id, receipt),
    db.prepare(`
      UPDATE payment_transactions SET status='refunded', refunded_at=datetime('now')
      WHERE id=? AND ${claimed}
    `).bind(id, receipt),
  ]);
  if (!results[0].meta.changes) return 'duplicate';
  const result = await db.prepare('SELECT outcome FROM payment_webhook_receipts WHERE id=?')
    .bind(receipt).first<{ outcome: string }>();
  return result?.outcome ?? 'review';
}
