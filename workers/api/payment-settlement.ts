import { isFlexibleTerm, monthlyId } from '../../shared/studentTerms';
const PAYSTACK_API = 'https://api.paystack.co';
const DEFAULT_RECONCILIATION_LIMIT = 25;

import { settleSchoolSeatPayment, SCHOOL_TIER_SEATS } from './school-seats';const MAX_RECONCILIATION_LIMIT = 50;
const TERMINAL_FAILURE_STATUSES = new Set([
  'abandoned',
  'cancelled',
  'failed',
  'reversed',
]);


export type SettlementSource = 'callback' | 'webhook' | 'reconciliation';

export interface ProviderTransaction {
  reference?: unknown;
  status?: unknown;
  amount?: unknown;
  currency?: unknown;
  [key: string]: unknown;
}

export interface SanitizedProviderTransaction {
  reference: string | null;
  status: string | null;
  amount: number | null;
  currency: string | null;
}

export interface SettledPaymentContext {
  transactionId: string;
  userId: string;
  referralCode: string | null;
  amountGhs: number;
  reference: string;
}

export type SettlementOutcome =
  | 'late_review'
  | 'applied'
  | 'already_applied'
  | 'mismatch'
  | 'not_found'
  | 'not_success'
  | 'refunded';

export interface SettlementResult {
  outcome: SettlementOutcome;
  context?: SettledPaymentContext;
  planId?: string;
  expiresAt?: string;
}

export interface ReconciliationResult {
  checked: number;
  settled: number;
  failed: number;
  stillPending: number;
  providerErrors: number;
  affiliateRepairs: number;
}

interface PaymentSettlementRow {
  id: string;
  user_id: string;
  reference: string;
  amount: number;
  currency: string;
  plan_id: string;
  billing_cycle: 'monthly' | 'yearly';
  status: string;
  settlement_applied_at: string | null;
  affiliate_processed_at: string | null;
  ai_grading_quota: number;
  referred_by: string | null;
  metadata: string | null;
  user_type: string;
}

interface PaystackVerificationResult {
  ok: boolean;
  data?: ProviderTransaction;
}

export type SettlementFollowUp = (context: SettledPaymentContext) => Promise<boolean>;

function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function sanitizeProviderTransaction(
  transaction: ProviderTransaction,
): SanitizedProviderTransaction {
  const amount = typeof transaction.amount === 'number' && Number.isFinite(transaction.amount)
    ? transaction.amount
    : null;

  return {
    reference: asTrimmedString(transaction.reference),
    status: asTrimmedString(transaction.status)?.toLowerCase() ?? null,
    amount,
    currency: asTrimmedString(transaction.currency)?.toUpperCase() ?? null,
  };
}

function serializeProviderSummary(transaction: ProviderTransaction): string {
  return JSON.stringify(sanitizeProviderTransaction(transaction));
}

export async function verifyPaystackTransaction(
  secretKey: string,
  reference: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PaystackVerificationResult> {
  if (!secretKey || !reference || reference.length > 200) {
    return { ok: false };
  }

  try {
    const response = await fetchImpl(
      `${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${secretKey}` },
      },
    );

    if (!response.ok) return { ok: false };

    const payload = await response.json() as { status?: unknown; data?: unknown };
    if (payload.status !== true || !payload.data || typeof payload.data !== 'object'
      || (payload.data as ProviderTransaction).reference !== reference) {
      return { ok: false };
    }

    return { ok: true, data: payload.data as ProviderTransaction };
  } catch {
    return { ok: false };
  }
}

function paymentContext(row: PaymentSettlementRow): SettledPaymentContext {
  return {
    transactionId: row.id,
    userId: row.user_id,
    referralCode: row.referred_by,
    amountGhs: row.amount,
    reference: row.reference,
  };
}

function calculateExpiry(months: number): string {
  const expiry = new Date();
  // Clamp to the last day of the target month (including leap days).
  const day = expiry.getUTCDate();
  expiry.setUTCMonth(expiry.getUTCMonth() + months, 1);
  const end = new Date(expiry);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  expiry.setUTCDate(Math.min(day, end.getUTCDate()));
  return expiry.toISOString();
}

// D1's legacy status CHECK has no unknown/expired state. Only the pinned
// historical batch gets this marker; age alone never releases a checkout.
export const historicalExpirySql = `COALESCE(json_extract(
  CASE WHEN json_valid(metadata) THEN metadata ELSE '{}' END,
  '$.historicalResolution'), '') = 'expired_unverified'`;

export async function recordHistoricalReview(db: D1Database, reference: string, outcome: string) {
  const result = await db.prepare(`
    INSERT OR IGNORE INTO payment_webhook_receipts
      (id, event_type, event_key, transaction_reference, outcome, processed_at)
    SELECT ?, 'charge.success', ?, reference, ?, datetime('now')
    FROM payment_transactions WHERE reference = ? AND status = 'pending'
      AND settlement_applied_at IS NULL AND ${historicalExpirySql}
  `).bind(`wh_${crypto.randomUUID()}`, `${outcome}:${reference}`, outcome, reference).run();
  if (result.meta.changes) console.error('Historical payment confirmation requires manual review');
}

async function recordChargeReceipt(
  db: D1Database,
  reference: string,
  outcome: string,
): Promise<void> {
  await db.prepare(`
    INSERT OR IGNORE INTO payment_webhook_receipts
      (id, event_type, event_key, transaction_reference, outcome, processed_at)
    VALUES (?, 'charge.success', ?, ?, ?, datetime('now'))
  `).bind(
    `wh_${crypto.randomUUID()}`,
    `charge.success:${reference}`,
    reference,
    outcome,
  ).run();
}

export async function settleVerifiedSubscriptionPayment(
  db: D1Database,
  providerTransaction: ProviderTransaction,
  source: SettlementSource,
): Promise<SettlementResult> {
  const provider = sanitizeProviderTransaction(providerTransaction);
  if (provider.status !== 'success') return { outcome: 'not_success' };
  if (!provider.reference) return { outcome: 'not_found' };

  const row = await db.prepare(`
    SELECT
      pt.id, pt.user_id, pt.reference, pt.amount, pt.currency, pt.plan_id,
      pt.billing_cycle, pt.status, pt.settlement_applied_at,
      pt.affiliate_processed_at, pt.metadata, st.ai_grading_quota, st.user_type, u.referred_by
    FROM payment_transactions pt
    JOIN users u ON u.id = pt.user_id
    JOIN subscription_tiers st ON st.id = pt.plan_id
    WHERE pt.reference = ?
  `).bind(provider.reference).first<PaymentSettlementRow>();

  if (!row) {
    if (source === 'webhook') await recordChargeReceipt(db, provider.reference, 'not_found');
    return { outcome: 'not_found' };
  }

  const context = paymentContext(row);
  if (row.status === 'refunded') {
    if (source === 'webhook') await recordChargeReceipt(db, row.reference, 'refunded');
    return { outcome: 'refunded', context };
  }

  const amountMatches = Number.isSafeInteger(provider.amount) && row.amount > 0
    && provider.amount === Math.round(row.amount * 100);
  const currencyMatches = provider.currency === row.currency.toUpperCase();
  const referenceMatches = provider.reference === row.reference;

  if (row.status === 'pending' && row.metadata) {
    let resolution: unknown;
    try { resolution = JSON.parse(row.metadata)?.historicalResolution; } catch { /* legacy metadata */ }
    if (resolution === 'expired_unverified') {
      await recordHistoricalReview(db, row.reference, amountMatches && currencyMatches && referenceMatches
        ? 'late_review' : 'late_mismatch_review');
      return { outcome: 'late_review' };
    }
  }

  if (!amountMatches || !currencyMatches || !referenceMatches) {
    await db.prepare(`
      UPDATE payment_transactions
      SET status = 'failed', paystack_response = ?, reconciliation_checked_at = datetime('now')
      WHERE reference = ?
        AND settlement_applied_at IS NULL
        AND status NOT IN ('success', 'refunded')
        AND NOT (${historicalExpirySql})
    `).bind(serializeProviderSummary(providerTransaction), row.reference).run();
    if (source === 'webhook') await recordChargeReceipt(db, row.reference, 'mismatch');
    return { outcome: 'mismatch', context };
  }

  if (row.settlement_applied_at || row.status === 'success') {
    if (source === 'webhook') await recordChargeReceipt(db, row.reference, 'already_applied');
    return { outcome: 'already_applied', context, planId: row.plan_id };
  }

  // School seat packages settle onto the SCHOOL (seats, expiry, code) — never
  // the payer's users row. Affiliate commission does not apply to school sales.
  if (row.user_type === 'school') {
    const schoolResult = await settleSchoolSeatPayment(db, row, source);
    return { outcome: schoolResult.outcome, context, planId: row.plan_id, expiresAt: schoolResult.seatExpiresAt };
  }

  // Trust only our checkout reservation, never values echoed by the provider.
  let months = row.billing_cycle === 'yearly' ? 12 : 1;
  let credits = row.ai_grading_quota;
  if (row.plan_id === monthlyId && row.billing_cycle === 'monthly' && row.user_type === 'student') {
    let term: unknown;
    try { term = JSON.parse(row.metadata || '{}')?.prepaidMonths; } catch { /* legacy transaction */ }
    if (term !== undefined) {
      if (!isFlexibleTerm(term)) throw new Error('Invalid stored subscription duration');
      months = term;
      if (credits > 0) credits *= term;
    }
  }
  const expiresAt = calculateExpiry(months);
  const guard = `
    EXISTS (
      SELECT 1 FROM payment_transactions guard_tx
      WHERE guard_tx.reference = ?
        AND guard_tx.settlement_applied_at IS NULL
        AND guard_tx.status NOT IN ('success', 'refunded')
        AND NOT (${historicalExpirySql})
    )
  `;

  const statements: D1PreparedStatement[] = [
    db.prepare(`
      UPDATE users
      SET subscription_tier_id = ?,
          subscription_expires_at = ?,
          ai_grading_credits = CASE
            WHEN ? = -1 THEN -1
            ELSE MAX(0, COALESCE(ai_grading_credits, 0)) + ?
          END
      WHERE id = ? AND ${guard}
    `).bind(
      row.plan_id,
      expiresAt,
      credits,
      credits,
      row.user_id,
      row.reference,
    ),
    db.prepare(`
      UPDATE user_trials
      SET status = 'converted', converted_at = datetime('now')
      WHERE user_id = ? AND status = 'active' AND ${guard}
    `).bind(row.user_id, row.reference),
    db.prepare(`
      UPDATE payment_transactions
      SET status = 'success',
          verified_at = COALESCE(verified_at, datetime('now')),
          paystack_response = ?,
          settlement_applied_at = datetime('now'),
          settlement_source = ?,
          metadata = json_set(CASE WHEN json_valid(metadata) THEN metadata ELSE '{}' END,
            '$.grantedExpiry', ?, '$.grantedCredits', ?),
          reconciliation_checked_at = datetime('now')
      WHERE reference = ?
        AND settlement_applied_at IS NULL
        AND status NOT IN ('success', 'refunded')
        AND NOT (${historicalExpirySql})
    `).bind(serializeProviderSummary(providerTransaction), source, expiresAt, credits, row.reference),
  ];

  if (source === 'webhook') {
    statements.push(db.prepare(`
      INSERT OR IGNORE INTO payment_webhook_receipts
        (id, event_type, event_key, transaction_reference, outcome, processed_at)
      SELECT ?, 'charge.success', ?, reference, 'applied', datetime('now')
      FROM payment_transactions WHERE reference = ? AND status='success'
    `).bind(
      `wh_${crypto.randomUUID()}`,
      `charge.success:${row.reference}`,
      row.reference,
    ));
  }

  const results = await db.batch(statements);
  const settlementWrite = results[2] as D1Result;
  if (!settlementWrite.meta?.changes) {
    // The one-off archive may have landed between the initial read and batch.
    const archived = await db.prepare(`
      SELECT 1 AS expired FROM payment_transactions WHERE reference = ?
        AND status='pending' AND ${historicalExpirySql}
    `).bind(row.reference).first<{ expired: number }>();
    if (archived?.expired === 1) {
      await recordHistoricalReview(db, row.reference, 'late_review');
      return { outcome: 'late_review' };
    }
    if (source === 'webhook') await recordChargeReceipt(db, row.reference, 'already_applied');
    return { outcome: 'already_applied', context, planId: row.plan_id };
  }

  return {
    outcome: 'applied',
    context,
    planId: row.plan_id,
    expiresAt,
  };
}

async function markReconciliationChecked(
  db: D1Database,
  reference: string,
  provider?: ProviderTransaction,
): Promise<void> {
  await db.prepare(`
    UPDATE payment_transactions
    SET reconciliation_checked_at = datetime('now'),
        metadata = json_set(CASE WHEN json_valid(metadata) THEN metadata ELSE '{}' END,
          '$.verificationUnavailable', ?),
        paystack_response = COALESCE(?, paystack_response)
    WHERE reference = ? AND status = 'pending' AND settlement_applied_at IS NULL
      AND NOT (${historicalExpirySql})
  `).bind(provider ? 0 : 1, provider ? serializeProviderSummary(provider) : null, reference).run();
}

export function isTerminalProviderFailure(status: string | null): boolean {
  return status !== null && TERMINAL_FAILURE_STATUSES.has(status);
}

async function markProviderFailure(
  db: D1Database,
  reference: string,
  provider: ProviderTransaction,
): Promise<boolean> {
  const result = await db.prepare(`
    UPDATE payment_transactions
    SET status = 'failed',
        paystack_response = ?,
        reconciliation_checked_at = datetime('now')
    WHERE reference = ? AND status = 'pending' AND settlement_applied_at IS NULL
      AND NOT (${historicalExpirySql})
  `).bind(serializeProviderSummary(provider), reference).run();
  return (result.meta?.changes ?? 0) === 1;
}

export async function reconcilePendingSubscriptionPayments(
  db: D1Database,
  secretKey: string,
  requestedLimit = DEFAULT_RECONCILIATION_LIMIT,
  followUp?: SettlementFollowUp,
): Promise<ReconciliationResult> {
  const limit = Math.max(1, Math.min(MAX_RECONCILIATION_LIMIT, Math.trunc(requestedLimit)));
  const pending = await db.prepare(`
    SELECT reference
    FROM payment_transactions
    WHERE status = 'pending'
      AND NOT (${historicalExpirySql})
      AND settlement_applied_at IS NULL
      AND reference LIKE 'SUB_%'
      AND datetime(created_at) <= datetime('now', '-15 minutes')
    ORDER BY COALESCE(reconciliation_checked_at, '1970-01-01 00:00:00'), created_at
    LIMIT ?
  `).bind(limit).all<{ reference: string }>();

  const aggregate: ReconciliationResult = {
    checked: 0,
    settled: 0,
    failed: 0,
    stillPending: 0,
    providerErrors: 0,
    affiliateRepairs: 0,
  };

  for (const item of pending.results) {
    aggregate.checked += 1;
    const verification = await verifyPaystackTransaction(secretKey, item.reference);
    if (!verification.ok || !verification.data || verification.data.reference !== item.reference) {
      aggregate.providerErrors += 1;
      await markReconciliationChecked(db, item.reference);
      continue;
    }

    const provider = sanitizeProviderTransaction(verification.data);
    if (provider.status === 'success') {
      const settlement = await settleVerifiedSubscriptionPayment(
        db,
        verification.data,
        'reconciliation',
      );
      if (settlement.outcome === 'applied' || settlement.outcome === 'already_applied') {
        aggregate.settled += 1;
        if (followUp && settlement.context && await followUp(settlement.context)) {
          aggregate.affiliateRepairs += 1;
        }
      } else if (settlement.outcome === 'mismatch') {
        aggregate.failed += 1;
      }
      continue;
    }

    if (isTerminalProviderFailure(provider.status)) {
      if (await markProviderFailure(db, item.reference, verification.data)) {
        aggregate.failed += 1;
      }
      continue;
    }

    aggregate.stillPending += 1;
    await markReconciliationChecked(db, item.reference, verification.data);
  }

  if (followUp) {
    const incomplete = await db.prepare(`
      SELECT
        pt.id AS transactionId,
        pt.user_id AS userId,
        u.referred_by AS referralCode,
        pt.amount AS amountGhs,
        pt.reference
      FROM payment_transactions pt
      JOIN users u ON u.id = pt.user_id
      WHERE pt.status = 'success'
        AND pt.settlement_applied_at IS NOT NULL
        AND pt.affiliate_processed_at IS NULL
      ORDER BY pt.verified_at
      LIMIT ?
    `).bind(limit).all<SettledPaymentContext>();

    for (const context of incomplete.results) {
      if (await followUp(context)) aggregate.affiliateRepairs += 1;
    }
  }

  return aggregate;
}

/**
 * Settle a Paystack RECURRING charge for a school seat plan (phase 2 enablement).
 * Recurring charges arrive with provider-generated references (no SUB_ prefix)
 * and no local payment_transactions row. When the charge's plan_code maps to a
 * subscription_tiers.paystack_plan_code with user_type='school', the school is
 * resolved from its most recent successful school-tier payment, a pending row
 * is recorded (storing paystack_subscription_code on the row), and settlement
 * converges through settleVerifiedSubscriptionPayment → settleSchoolSeatPayment.
 * Fully defensive: unknown plan codes, unmappable schools, and non-success
 * charges are ignored gracefully (the webhook still 200s), and replays are
 * idempotent by reference (the recorded row is found already settled).
 */
export async function settleRecurringSchoolPlanCharge(
  db: D1Database,
  providerTransaction: ProviderTransaction,
  planCode: string,
  subscriptionCode: string | null,
): Promise<SettlementResult> {
  const provider = sanitizeProviderTransaction(providerTransaction);
  if (provider.status !== 'success') return { outcome: 'not_success' };
  if (!provider.reference) return { outcome: 'not_found' };

  const tier = await db.prepare(`
    SELECT id, price_monthly, price_yearly FROM subscription_tiers
    WHERE paystack_plan_code = ? AND user_type = 'school'
  `).bind(planCode).first<{ id: string; price_monthly: number; price_yearly: number }>();
  if (!tier) return { outcome: 'not_found' };

  // Resolve the school from its most recent successful school-tier payment.
  const { results: recentPayments } = await db.prepare(`
    SELECT user_id, metadata FROM payment_transactions
    WHERE plan_id = ? AND status = 'success'
    ORDER BY created_at DESC LIMIT 10
  `).bind(tier.id).all<{ user_id: string; metadata: string | null }>();
  let payer: { userId: string; schoolId: string } | null = null;
  for (const row of recentPayments) {
    try {
      const meta = row.metadata ? JSON.parse(row.metadata) : {};
      if (typeof meta.school_id === 'string' && meta.school_id) {
        payer = { userId: row.user_id, schoolId: meta.school_id };
        break;
      }
    } catch {
      // keep scanning older payments
    }
  }
  if (!payer) return { outcome: 'not_found' };

  const existing = await db.prepare(`
    SELECT id FROM payment_transactions WHERE reference = ?
  `).bind(provider.reference).first<{ id: string }>();

  if (!existing) {
    const amountGhs = provider.amount !== null ? provider.amount / 100 : tier.price_monthly;
    const billingCycle = amountGhs === tier.price_yearly ? 'yearly' : 'monthly';
    const metadata = JSON.stringify({
      school_id: payer.schoolId,
      seats: SCHOOL_TIER_SEATS[tier.id] ?? null,
      recurring: true,
      paystack_plan_code: planCode,
    });
    await db.prepare(`
      INSERT INTO payment_transactions (
        id, user_id, reference, amount, currency, plan_id, plan_type, billing_cycle,
        status, paystack_subscription_code, metadata
      ) VALUES (?, ?, ?, ?, 'GHS', ?, 'school', ?, 'pending', ?, ?)
    `).bind(
      `pay_${crypto.randomUUID()}`,
      payer.userId,
      provider.reference,
      amountGhs,
      tier.id,
      billingCycle,
      subscriptionCode,
      metadata,
    ).run();
  } else if (subscriptionCode) {
    await db.prepare(`
      UPDATE payment_transactions
      SET paystack_subscription_code = COALESCE(paystack_subscription_code, ?)
      WHERE reference = ?
    `).bind(subscriptionCode, provider.reference).run();
  }

  return settleVerifiedSubscriptionPayment(db, providerTransaction, 'webhook');
}
