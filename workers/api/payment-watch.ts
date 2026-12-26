import { paymentIssueGroups } from './payment-exceptions';
import { historicalExpirySql } from './payment-settlement';

type Send = (subject: string, body: string, key: string) => Promise<boolean>;
type Counts = Record<string, number>;
type Snapshot = { at: number; issues: Counts; daily?: string; lifecycle?: string; gap?: boolean };
const DAY = 86400000;
const checkpoint = 'watch:v1';
const original = '2027-01-25T23:51:24.987Z';

// Only aggregate projections cross the D1 boundary. No provider calls.
export const watchSQL = `${paymentIssueGroups},
  first_flags AS (
    SELECT kind FROM grouped
    UNION ALL SELECT 'missing_receipt' FROM payment_transactions p
      WHERE status='success' AND NOT EXISTS (SELECT 1 FROM payment_webhook_receipts r
        WHERE r.transaction_reference=p.reference AND r.event_type='charge.success')
    UNION ALL SELECT 'recurring_student' FROM payment_transactions
      WHERE plan_type='student' AND paystack_subscription_code IS NOT NULL AND status='success'
    UNION ALL SELECT 'duplicate_commission' FROM affiliate_commissions
      WHERE transaction_id IS NOT NULL GROUP BY transaction_id HAVING count(*)>1
    UNION ALL SELECT 'unsettled' FROM payment_transactions
      WHERE status='success' AND (settlement_applied_at IS NULL OR affiliate_processed_at IS NULL)
  ), flags AS (
    SELECT * FROM first_flags
    UNION ALL SELECT 'unresolved_refund' FROM payment_webhook_receipts r
      WHERE event_type LIKE 'refund.%' AND outcome='pending' AND NOT EXISTS (
        SELECT 1 FROM payment_webhook_receipts f WHERE f.transaction_reference=r.transaction_reference
        AND f.event_type='refund.processed' AND f.outcome='applied')
    UNION ALL SELECT 'refund_mismatch' FROM payment_transactions p
      WHERE (status='refunded') <> EXISTS (SELECT 1 FROM payment_webhook_receipts r
        WHERE r.transaction_reference=p.reference AND event_type='refund.processed' AND outcome='applied')
    UNION ALL SELECT 'orphan_charge' FROM payment_webhook_receipts r
      WHERE event_type='charge.success' AND outcome='applied' AND NOT EXISTS (
        SELECT 1 FROM payment_transactions p WHERE p.reference=r.transaction_reference AND status IN ('success','refunded'))
    UNION ALL SELECT 'stuck_payout' FROM affiliate_payouts
      WHERE status='processing' AND datetime(requested_at)<datetime('now','-24 hours')
  ) SELECT kind,count(*) n FROM flags GROUP BY kind ORDER BY kind`;

export const dailySQL = `WITH periods AS (SELECT 'all' span,NULL cutoff UNION ALL SELECT '24h',datetime(?1,'-1 day')),
  payments AS (
    SELECT CASE WHEN status='pending' AND (${historicalExpirySql}) THEN 'archived'
      WHEN status='pending' AND datetime(created_at)<=datetime(?1,'-15 minutes') THEN 'pending_15m'
      WHEN status IN ('success','failed','pending','refunded') THEN status ELSE 'other' END metric,
      CASE WHEN currency GLOB '[A-Z][A-Z][A-Z]' THEN currency ELSE 'other' END unit,
      amount,coalesce(refunded_at,settlement_applied_at,verified_at,created_at) stamp FROM payment_transactions
    UNION ALL SELECT 'settled',CASE WHEN currency GLOB '[A-Z][A-Z][A-Z]' THEN currency ELSE 'other' END,
      amount,settlement_applied_at FROM payment_transactions WHERE status='success' AND settlement_applied_at IS NOT NULL
    UNION ALL SELECT 'checked','',0,reconciliation_checked_at FROM payment_transactions WHERE reconciliation_checked_at IS NOT NULL
    UNION ALL SELECT 'pending_checked','',0,reconciliation_checked_at FROM payment_transactions
      WHERE status='pending' AND NOT (${historicalExpirySql}) AND reconciliation_checked_at IS NOT NULL
  ), items AS (
    SELECT * FROM payments
    UNION ALL SELECT CASE WHEN event_type LIKE 'refund.%' THEN 'refund_events' ELSE 'receipts' END,'',0,processed_at FROM payment_webhook_receipts
    UNION ALL SELECT 'commissions','GHS',amount,created_at FROM affiliate_commissions
    UNION ALL SELECT 'payouts','GHS',amount,requested_at FROM affiliate_payouts
  ) SELECT span,metric,unit,count(*) n,round(sum(amount),2) total FROM periods CROSS JOIN items
    WHERE cutoff IS NULL OR (datetime(stamp)>=cutoff AND datetime(stamp)<datetime(?1))
    GROUP BY span,metric,unit ORDER BY span,metric,unit`;

export const lifecycleSQL = `WITH seed AS (
    SELECT user_id,id FROM payment_transactions WHERE amount=1 AND currency='GHS'
      AND json_extract(CASE WHEN json_valid(metadata) THEN metadata END,'$.oneOffLiveTest')=1
      AND abs(unixepoch(settlement_applied_at,'+1 month')-unixepoch(?1))<=1
  ), target AS (SELECT * FROM seed WHERE (SELECT count(*) FROM seed)=1)
  SELECT
    (SELECT count(*) FROM reminder_history WHERE user_id=u.id AND id='renew:'||u.id||':'||?1||':'||?2||':email') accepted,
    (SELECT count(*) FROM reminder_history WHERE user_id=u.id AND id='renew:'||u.id||':'||?1||':'||?2||':app') app,
    coalesce(u.subscription_tier_id<>'tier_free' AND julianday(u.subscription_expires_at)>julianday(?3),0) paid,
    coalesce(julianday(u.trial_expires_at)>julianday(?3),0) trial,
    u.role IN ('teacher','admin') privileged,
    coalesce(u.subscription_expires_at<>?1,1) changed,
    EXISTS(SELECT 1 FROM payment_transactions p WHERE p.user_id=u.id AND p.status='success'
      AND p.paystack_subscription_code IS NOT NULL) recurring,
    EXISTS(SELECT 1 FROM payment_transactions p WHERE p.user_id=u.id AND p.id<>t.id AND p.plan_id=u.subscription_tier_id
      AND p.status='success' AND p.settlement_applied_at IS NOT NULL AND p.paystack_subscription_code IS NULL
      AND julianday(p.settlement_applied_at)>=julianday(?1)
      AND json_extract(CASE WHEN json_valid(p.metadata) THEN p.metadata END,'$.grantedExpiry')=u.subscription_expires_at) renewed
    FROM target t JOIN users u ON t.user_id=u.id`;

async function milestones(db: D1Database, at: number) {
  const first = Date.parse('2027-01-19T00:15:00Z');
  if (at < first) return '';
  const final = Date.parse('2027-02-02T08:00:00Z');
  const lines: string[] = [];
  for (const day of [7,3,1,0]) {
    const start = first + (7-day)*DAY;
    if (at < start) break;
    const row = await db.prepare(lifecycleSQL).bind(original,day,new Date(at).toISOString()).first<Counts>();
    if (!row) return 'Test payment absent or ambiguous: lifecycle unverified'+(at>=final ? '; Final check' : '');
    const status = row.accepted && row.app ? 'accepted + in-app' : row.changed ? 'grant changed; check supersession'
      : at < start + DAY ? 'missing; retry window open' : 'missing after window';
    lines.push(day+'d: '+status);
    if (day===0) {
      lines.push('Access: '+(row.paid ? 'paid' : row.trial || row.privileged ? 'trial/role' : 'expired'),
        'Recurring marker: '+row.recurring,
        'Manual renewal: '+(row.renewed && row.paid ? 'settled and restored' : 'unverified'));
    }
  }
  if (at>=final) lines.push('Final check');
  return lines.join('; ');
}

export async function runPaymentWatch(db: D1Database, kv: KVNamespace, at: number, send: Send) {
  const iso = new Date(at).toISOString();
  const date = iso.slice(0,10);
  const deliver = async (topic: string, body: string, key: string) => {
    if (!await send('BrillaPrep | '+topic,body,'payment-watch-v1-'+key)) throw new Error('Monitor delivery failed');
  };
  let last: Snapshot | null = null;
  try {
    last = await kv.get<Snapshot>(checkpoint,'json');
    if (last && last.at>=at) return;
    const stale = last && at-last.at>15*60000;
    const {results} = await db.prepare(watchSQL).all<{kind:string;n:number}>();
    const issues: Counts = Object.fromEntries(results.map(r=>[r.kind,r.n]));
    const summary = JSON.stringify(issues);
    const changed = summary!==JSON.stringify(last?.issues??{});
    const next: Snapshot = { ...last, at, issues, gap:false };
    if (changed || stale || last?.gap) {
      await deliver(results.length?'CRITICAL payment review':stale?'Monitoring gap':'Payment watch recovered',
        [iso, 'Current: '+summary,'Previous: '+JSON.stringify(last?.issues??{}),
          stale?'Gap since '+new Date(last!.at).toISOString():'',
          'Check Admin > Subscriptions > Payment review and provider receipts. No automatic correction.'].join('\n'), 'alerts-'+at);
    }
    const cutoff = new Date(at-8*3600000).toISOString().slice(0,10);
    const daily = last?.daily ? last.daily<cutoff : iso.slice(11,13)>='08';
    const done = last?.lifecycle?.endsWith('Final check');
    const life = done ? last?.lifecycle : await milestones(db,at);
    if (daily || !last || (life && life!==last?.lifecycle)) {
      const report = [iso, 'Internal reconciliation only. Exception counts: '+summary];
      if (life && !done) report.push('Test lifecycle (acceptance, not inbox delivery): '+life);
      if (daily || !last) {
        // Catch up one missed period per tick. Historical counts reflect current ledger state.
        const period = last?.daily ? new Date(Date.parse(last.daily)+DAY).toISOString().slice(0,10) : cutoff;
        const end = daily ? period+'T08:00:00Z' : iso;
        const rows = await db.prepare(dailySQL).bind(end).all<{span:string;metric:string;unit:string;n:number;total:number}>();
        report.push('Current ledger and 24h ending '+end, 'Period | metric | count | amount (where applicable)',
          ...rows.results.map(r=>[r.span,r.metric,r.n,r.unit ? r.total+' '+r.unit : ''].join(' | ')));
        if (daily) next.daily=period;
      }
      await deliver(daily?'Daily payment reconciliation':!last?'Payment watch started':'Test lifecycle update',
        report.join('\n'), 'report-'+at);
      next.lifecycle=life;
    }
    await kv.put(checkpoint,JSON.stringify(next));
    console.log('Payment watch complete',iso,summary);
  } catch {
    if (!last?.gap) {
      await deliver('Monitoring gap','Payment monitoring incomplete. Check Worker logs, D1, KV and email delivery. No remediation performed.',
        'gap-'+date);
      if (last) await kv.put(checkpoint,JSON.stringify({...last,gap:true}));
    }
    throw new Error('Payment watch incomplete');
  }
}
