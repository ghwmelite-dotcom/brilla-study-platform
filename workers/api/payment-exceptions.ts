import { historicalExpirySql } from './payment-settlement';

// Read-only operations queue. Never expose provider payloads or account data.
export const paymentIssueGroups = `
    WITH issues AS (
      SELECT reference, created_at occurred,
        CASE WHEN reconciliation_checked_at IS NOT NULL AND
          (paystack_response IS NULL OR json_extract(CASE WHEN json_valid(metadata) THEN metadata END,
            '$.verificationUnavailable')=1) THEN 'verification' ELSE 'pending' END kind
      FROM payment_transactions WHERE status='pending' AND NOT (${historicalExpirySql})
        AND datetime(created_at)<=datetime('now','-15 minutes')
      UNION ALL
      SELECT reference,created_at,'verification' FROM payment_transactions
        WHERE (status='success' AND settlement_applied_at IS NULL)
          OR (status='failed' AND json_extract(CASE WHEN json_valid(paystack_response)
            THEN paystack_response END,'$.status')='success')
      UNION ALL
      SELECT transaction_reference, processed_at,
        CASE WHEN event_type LIKE 'refund.%' THEN 'refund'
             WHEN outcome GLOB 'late_*' THEN 'late' ELSE 'verification' END
      FROM payment_webhook_receipts
      WHERE (event_type='charge.success' AND (outcome GLOB 'late_*' OR outcome IN ('not_found','mismatch')))
        OR (event_type LIKE 'refund.%' AND outcome='review')
      UNION ALL
      SELECT p.reference,p.created_at,'commission'
      FROM payment_transactions p LEFT JOIN affiliate_commissions a ON a.transaction_id=p.id
      GROUP BY p.id
      HAVING (p.status='success' AND p.affiliate_processed_at IS NULL)
        OR COUNT(a.id)>1 OR MAX(CASE WHEN a.status IN ('approved','pending','paid')
          AND (p.status<>'success' OR a.effects_applied_at IS NULL OR a.amount<=0 OR a.amount>p.amount)
          THEN 1 ELSE 0 END)=1
    ), grouped AS (
      SELECT kind,reference,max(occurred) occurred FROM issues WHERE reference IS NOT NULL
      GROUP BY kind,reference
    )
  `;

export async function paymentExceptions(db: D1Database, offset: number) {
  const result = await db.prepare(`${paymentIssueGroups}
    SELECT g.kind,g.reference,g.occurred,p.amount,p.currency,COUNT(*) OVER() total
    FROM grouped g LEFT JOIN payment_transactions p ON p.reference=g.reference
    ORDER BY datetime(g.occurred) DESC,g.reference,g.kind LIMIT 20 OFFSET ?
  `).bind(offset).all<{ total: number; kind: string; reference: string; occurred: string;
    amount: number | null; currency: string | null }>();
  return { total: result.results[0]?.total ?? 0, items: result.results };
}
