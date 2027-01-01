import { studentCheckoutReady } from './student-checkout';
import { annualId, giftMinimum, isFlexibleTerm, monthlyId } from '../../shared/studentTerms';
import { sponsorRoutes } from './sponsors';
import { Hono } from 'hono';
import { requireAuth } from './auth-middleware';
import { recordSubscriptionRefund } from './subscription-refunds';
import { parseLimit } from './http';
import {
  applyFailedTransferRefund,
  applyReversedTransferRefund,
  recordSuccessfulTransfer,
} from './payment-webhooks';
import { getActiveCycleForUser, recordRaceCrossingIfReached } from './points';
import {
  isTerminalProviderFailure,
  historicalExpirySql,
  recordHistoricalReview,
  reconcilePendingSubscriptionPayments,
  sanitizeProviderTransaction,
  settleRecurringSchoolPlanCharge,
  settleVerifiedSubscriptionPayment,
  verifyPaystackTransaction,
  type SettledPaymentContext,
} from './payment-settlement';

// Types for Cloudflare bindings
interface Env {
  ENVIRONMENT?: string;
  DB: D1Database;
  JWT_SECRET: string;
  PAYSTACK_SECRET_KEY: string;
  PAYSTACK_PUBLIC_KEY: string;
  PAYSTACK_WEBHOOK_SECRET?: string;
  SPONSOR_CHECKOUT_ENABLED?: string;
  APP_URL: string;
}

// Paystack API base URL
const PAYSTACK_API = 'https://api.paystack.co';

// =============================================
// PAYSTACK UTILITY FUNCTIONS
// =============================================

// Initialize a Paystack transaction
export async function initializeTransaction(
  secretKey: string,
  email: string,
  amount: number, // in pesewas (100 pesewas = 1 GHS)
  reference: string,
  callbackUrl: string,
  metadata?: Record<string, unknown>
): Promise<{ status: boolean; data?: { authorization_url: string; reference: string; access_code: string }; message?: string }> {
  try {
    const response = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        amount,
        reference,
        callback_url: callbackUrl,
        currency: 'GHS',
        channels: ['mobile_money', 'card', 'bank'],
        metadata,
      }),
    });

    return await response.json();
  } catch (error) {
    console.error('Paystack initialize error:', error);
    return { status: false, message: 'Failed to initialize transaction' };
  }
}


// Create a transfer recipient (for affiliate payouts)
async function createTransferRecipient(
  secretKey: string,
  name: string,
  accountNumber: string,
  bankCode: string,
  type: 'mobile_money' | 'nuban' = 'mobile_money'
): Promise<{ status: boolean; data?: { recipient_code: string }; message?: string }> {
  try {
    const response = await fetch(`${PAYSTACK_API}/transferrecipient`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type,
        name,
        account_number: accountNumber,
        bank_code: bankCode,
        currency: 'GHS',
      }),
    });

    return await response.json();
  } catch (error) {
    console.error('Paystack create recipient error:', error);
    return { status: false, message: 'Failed to create transfer recipient' };
  }
}

// Initiate a transfer (for affiliate payouts)
async function initiateTransfer(
  secretKey: string,
  amount: number, // in pesewas
  recipientCode: string,
  reason: string,
  reference?: string
): Promise<{ status: boolean; data?: { transfer_code: string; status: string }; message?: string }> {
  try {
    const response = await fetch(`${PAYSTACK_API}/transfer`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source: 'balance',
        amount,
        recipient: recipientCode,
        reason,
        reference,
        currency: 'GHS',
      }),
    });

    return await response.json();
  } catch (error) {
    console.error('Paystack transfer error:', error);
    return { status: false, message: 'Failed to initiate transfer' };
  }
}

// Mobile money bank codes for Ghana
const MOBILE_MONEY_CODES: Record<string, string> = {
  'mtn': 'MTN', // MTN Mobile Money
  'vodafone': 'VOD', // Vodafone Cash
  'airteltigo': 'ATL', // AirtelTigo Money
};

// Generate unique reference
export function generateReference(prefix: string = 'BRL'): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${timestamp}_${randomPart}`.toUpperCase();
}

// SECURITY: Verify Paystack webhook signature using HMAC SHA512
async function verifyWebhookSignature(
  body: string,
  signature: string,
  secret: string
): Promise<boolean> {
  if (!signature || !secret) {
    return false;
  }

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-512' },
      false,
      ['sign']
    );

    const signatureBuffer = await crypto.subtle.sign(
      'HMAC',
      key,
      encoder.encode(body)
    );

    const computedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    // Constant-time comparison to prevent timing attacks
    if (computedSignature.length !== signature.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < computedSignature.length; i++) {
      result |= computedSignature.charCodeAt(i) ^ signature.charCodeAt(i);
    }

    return result === 0;
  } catch (error) {
    console.error('Webhook signature verification error:', error);
    return false;
  }
}

// SECURITY: Fraud detection thresholds
const FRAUD_THRESHOLDS = {
  MAX_COMMISSION_AMOUNT: 500, // Maximum commission that can be auto-approved (GHS)
  MIN_SIGNUP_TO_CONVERSION_HOURS: 1, // Minimum time between signup and conversion
  MAX_CONVERSIONS_PER_DAY: 10, // Maximum conversions per affiliate per day
};

// Growth loop: race points awarded to the affiliate when a referral makes their first payment
export const REFERRAL_PAID_CONVERSION_POINTS = 500;

// =============================================
// PAYMENTS API
// =============================================

export const paymentsApp = new Hono<{ Bindings: Env }>();
paymentsApp.route('/sponsor', sponsorRoutes(initializeTransaction));

// Get subscription plans
// PUBLIC (no requireAuth): the pricing page lists plans pre-login. Mirrors the
// public /api/subscriptions/plans route.
paymentsApp.get('/plans', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(`
      SELECT
        id,
        name,
        description,
        price_monthly,
        price_yearly,
        features,
        ai_grading_quota,
        is_active
      FROM subscription_tiers
      WHERE is_active = 1
      ORDER BY price_monthly ASC
    `).all();

    // Parse features JSON
    const plans = results.map((plan: Record<string, unknown>) => ({
      ...plan,
      features: JSON.parse((plan.features as string) || '[]'),
    }));

    return c.json({ success: true, data: plans });
  } catch (error) {
    console.error('Fetch plans error:', error);
    return c.json({ success: false, error: 'Failed to fetch plans' }, 500);
  }
});

// Initialize payment
paymentsApp.post('/initialize', requireAuth, async (c) => {
  try {
    const userId = c.get('userId') as string;
    const { planId, billingCycle: requestedCycle, months, quotedPesewas } = await c.req.json();
    // Older Workers reject 'prepaid' instead of silently selling one month.
    const prepaid = requestedCycle === 'prepaid';
    if (prepaid ? planId !== monthlyId || !isFlexibleTerm(months) : months !== undefined) {
      return c.json({ success: false, error: 'Invalid prepaid student term' }, 400);
    }
    const billingCycle = prepaid ? 'monthly' : requestedCycle;

    if (typeof planId !== 'string' || !planId || !['monthly', 'yearly'].includes(billingCycle)) {
      return c.json({ success: false, error: 'Plan ID and billing cycle required' }, 400);
    }

    // Get user details
    const user = await c.env.DB.prepare(`
      SELECT id, email, name, role FROM users WHERE id = ?
    `).bind(userId).first();

    if (!user) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    // Get plan details
    const plan = await c.env.DB.prepare(`
      SELECT * FROM subscription_tiers WHERE id = ? AND is_active = 1
        AND user_type = ? AND user_type != 'school' AND currency = 'GHS'
    `).bind(planId, user.role).first();

    if (!plan) {
      return c.json({ success: false, error: 'Plan not found' }, 404);
    }

    if (prepaid && user.role !== 'student') return c.json({ success: false, error: 'Student plan required' }, 403);
    const duration = prepaid ? months : billingCycle === 'yearly' ? 12 : 1;
    const calculator = user.role === 'student' && duration >= giftMinimum &&
      (prepaid || planId === annualId);
    const amount = billingCycle === 'yearly'
      ? (plan.price_yearly as number)
      : (plan.price_monthly as number) * duration;

    if (!Number.isFinite(amount) || amount <= 0) {
      return c.json({ success: false, error: 'Invalid plan price' }, 400);
    }

    // Convert to pesewas (Paystack uses smallest currency unit)
    const amountInPesewas = Math.round(amount * 100);

    if ((prepaid || quotedPesewas !== undefined) && quotedPesewas !== amountInPesewas) {
      return c.json({ success: false, error: 'Prices changed. Refresh the plan and check the total.' }, 409);
    }
    if ((planId === monthlyId || planId === annualId) && !studentCheckoutReady(c.env)) {
      return c.json({ success: false, error: 'Student checkout is temporarily unavailable.' }, 503);
    }
    // Generate unique reference
    const reference = generateReference('SUB');

    // Check for early bird discount
    let discountPercent = 0;
    let discountedAmount = amountInPesewas;

    const trial = await c.env.DB.prepare(`
      SELECT * FROM user_trials WHERE user_id = ? AND status = 'active'
    `).bind(userId).first();

    if (trial) {
      const trialStart = new Date(trial.started_at as string);
      const daysSinceTrial = Math.floor((Date.now() - trialStart.getTime()) / (1000 * 60 * 60 * 24));

      if (daysSinceTrial <= 7) {
        discountPercent = 25; // 25% off in first 7 days
      } else if (daysSinceTrial <= 14) {
        discountPercent = 15; // 15% off in days 8-14
      }

      if (discountPercent > 0) {
        discountedAmount = Math.round(amountInPesewas * (1 - discountPercent / 100));
      }
    }

    // Reserve the checkout in one serialized write, including across tabs.
    // Exclude explicitly reviewed historical attempts, never age out a live reservation.
    const transactionId = crypto.randomUUID();
    const reservation = await c.env.DB.prepare(`
      INSERT INTO payment_transactions (
        id, user_id, reference, amount, currency, plan_id, plan_type, billing_cycle, status, metadata
      )
      SELECT ?, ?, ?, ?, 'GHS', ?, ?, ?, 'pending', ?
      WHERE NOT EXISTS (
        SELECT 1 FROM users WHERE id = ? AND subscription_tier_id != 'tier_free'
          AND julianday(subscription_expires_at) > julianday('now')
      ) AND NOT EXISTS (
        SELECT 1 FROM payment_transactions WHERE user_id = ? AND status = 'pending'
          AND NOT (${historicalExpirySql})
          AND reference GLOB 'SUB_*'
      )
    `).bind(
      transactionId,
      userId,
      reference,
      discountedAmount / 100, // Store in GHS
      planId,
      user.role,
      billingCycle,
      JSON.stringify({ discountPercent, originalAmount: amount,
        ...(prepaid ? { prepaidMonths: duration } : {}),
        ...(calculator ? { calculatorPickup: 'Accra' } : {}) }),
      userId,
      userId,
    ).run();
    if (reservation.meta.changes !== 1) {
      // Recheck the existing checkout without waiting for the six-hour cron.
      // Throttle across tabs. Never create another charge in the same request.
      const pending = await c.env.DB.prepare(`
        UPDATE payment_transactions SET reconciliation_checked_at = datetime('now')
        WHERE id = (
          SELECT id FROM payment_transactions WHERE user_id = ? AND status = 'pending'
            AND NOT (${historicalExpirySql})
            AND reference GLOB 'SUB_*' AND settlement_applied_at IS NULL
          ORDER BY created_at DESC LIMIT 1
        ) AND datetime(COALESCE(reconciliation_checked_at, created_at)) <= datetime('now', '-1 minute')
        RETURNING reference
      `).bind(userId).first<{ reference: string }>();
      if (pending?.reference) {
        const checked = await verifyPaystackTransaction(c.env.PAYSTACK_SECRET_KEY, pending.reference);
        if (checked.ok && checked.data && checked.data.reference === pending.reference) {
          const status = sanitizeProviderTransaction(checked.data).status;
          if (isTerminalProviderFailure(status)) {
            const released = await c.env.DB.prepare(`
              UPDATE payment_transactions SET status = 'failed', paystack_response = ?
              WHERE reference = ? AND status = 'pending' AND settlement_applied_at IS NULL
                AND NOT (${historicalExpirySql})
            `).bind(JSON.stringify(sanitizeProviderTransaction(checked.data)), pending.reference).run();
            if (released.meta.changes === 1) {
              return c.json({ success: false, error: 'Your previous payment was unsuccessful. You can now start a new checkout.' }, 409);
            }
          } else if (status === 'success') {
            const settled = await settleVerifiedSubscriptionPayment(c.env.DB, checked.data, 'reconciliation');
            if (settled.outcome === 'applied' && settled.context) {
              await completeAffiliateSettlement(c.env.DB, settled.context);
            }
            if (settled.outcome === 'applied' || settled.outcome === 'already_applied') {
              return c.json({ success: false, error: 'Payment confirmed. Refresh this page to see your plan. No new charge was made.' }, 409);
            }
          }
        }
      }
      return c.json({ success: false, error: 'You have an active plan or a payment awaiting confirmation. Check your plan or try again in a minute. If you were charged, contact support before paying again.' }, 409);
    }

    // Initialize Paystack transaction
    const callbackUrl = `${c.env.APP_URL}/payment/callback?reference=${reference}`;

    const result = await initializeTransaction(
      c.env.PAYSTACK_SECRET_KEY,
      user.email as string,
      discountedAmount,
      reference,
      callbackUrl,
      {
        userId,
        planId,
        billingCycle,
        duration,
        transactionId,
        discountPercent,
      }
    );

    if (!result.status || !result.data) {
      await c.env.DB.prepare(`
        UPDATE payment_transactions
        SET status = 'failed', paystack_response = ?
        WHERE reference = ? AND status = 'pending'
      `).bind(
        JSON.stringify({ status: 'initialization_failed' }),
        reference,
      ).run();
      return c.json({ success: false, error: result.message || 'Failed to initialize payment' }, 500);
    }

    if (result.data.reference !== reference) {
      await c.env.DB.prepare(`
        UPDATE payment_transactions
        SET status = 'failed', paystack_response = ?
        WHERE reference = ? AND status = 'pending'
      `).bind(
        JSON.stringify({ status: 'initialization_reference_mismatch' }),
        reference,
      ).run();
      return c.json({ success: false, error: 'Payment provider reference mismatch' }, 502);
    }

    return c.json({
      success: true,
      data: {
        authorizationUrl: result.data.authorization_url,
        reference: result.data.reference,
        accessCode: result.data.access_code,
        amount: discountedAmount / 100,
        originalAmount: amount,
        discountPercent,
      },
    });
  } catch (error) {
    console.error('Initialize payment error:', error);
    return c.json({ success: false, error: 'Failed to initialize payment' }, 500);
  }
});

// Verify payment
paymentsApp.get('/verify/:reference', requireAuth, async (c) => {
  try {
    const userId = c.get('userId') as string;
    const reference = c.req.param('reference');

    if (!reference) {
      return c.json({ success: false, error: 'Reference required' }, 400);
    }

    const transaction = await c.env.DB.prepare(`
      SELECT user_id, status, settlement_applied_at, plan_id,
        json_extract(CASE WHEN json_valid(metadata) THEN metadata ELSE '{}' END,'$.prepaidMonths') AS months,
        json_extract(CASE WHEN json_valid(metadata) THEN metadata ELSE '{}' END,'$.grantedExpiry') AS expiry
      FROM payment_transactions
      WHERE reference = ?
    `).bind(reference).first<{
      user_id: string;
      status: string;
      settlement_applied_at: string | null;
      plan_id: string;
      months: number | null;
      expiry: string | null;
    }>();

    // SECURITY: 404 avoids leaking valid transaction references across users.
    if (!transaction || transaction.user_id !== userId) {
      return c.json({ success: false, error: 'Transaction not found' }, 404);
    }

    const months = transaction.plan_id === annualId ? 12 :
      transaction.plan_id === monthlyId ? transaction.months ?? 1 : undefined;
    if (transaction.status === 'refunded') {
      return c.json({ success: false, error: 'Payment has been refunded', data: { status: 'refunded' } }, 409);
    }
    if (transaction.status === 'success' || transaction.settlement_applied_at) {
      return c.json({
        success: true,
        data: { reference, status: 'success', alreadyVerified: true, months, planId: transaction.plan_id, expiresAt: transaction.expiry },
      });
    }

    const verification = await verifyPaystackTransaction(
      c.env.PAYSTACK_SECRET_KEY,
      reference,
    );
    if (!verification.ok || !verification.data) {
      return c.json({ success: false, error: 'Failed to verify payment' }, 502);
    }

    const provider = sanitizeProviderTransaction(verification.data);
    if (provider.reference !== reference) {
      return c.json({ success: false, error: 'Payment reference mismatch' }, 502);
    }
    if (provider.status !== 'success') {
      const terminal = isTerminalProviderFailure(provider.status);
      await c.env.DB.prepare(`
        UPDATE payment_transactions
        SET status = CASE WHEN ? THEN 'failed' ELSE status END,
            paystack_response = ?,
            reconciliation_checked_at = datetime('now')
        WHERE reference = ?
          AND status = 'pending'
          AND settlement_applied_at IS NULL
          AND NOT (${historicalExpirySql})
      `).bind(
        terminal ? 1 : 0,
        JSON.stringify(provider),
        reference,
      ).run();

      return c.json({
        success: false,
        error: terminal ? 'Payment was not successful' : 'Payment is still pending',
        data: { status: terminal ? 'failed' : 'pending' },
      }, 400);
    }

    const settlement = await settleVerifiedSubscriptionPayment(
      c.env.DB,
      verification.data,
      'callback',
    );

    if (settlement.outcome === 'late_review') {
      return c.json({ success: false, error: 'An earlier payment needs review. Please contact support before paying again.' }, 409);
    }
    if (settlement.outcome === 'mismatch') {
      console.error('ALERT: provider-confirmed payment did not match the stored transaction');
      return c.json({ success: false, error: 'Payment amount mismatch' }, 400);
    }
    if (settlement.outcome === 'refunded') {
      return c.json({ success: false, error: 'Payment has been refunded' }, 409);
    }
    if (settlement.outcome === 'not_found' || settlement.outcome === 'not_success') {
      return c.json({ success: false, error: 'Payment could not be settled' }, 409);
    }

    if (settlement.outcome === 'applied' && settlement.context) {
      const affiliateComplete = await completeAffiliateSettlement(c.env.DB, settlement.context);
      if (!affiliateComplete) {
        console.error('Affiliate payment effects require scheduled retry');
      }
    }

    return c.json({
      success: true,
      data: {
        reference,
        status: 'success',
        alreadyVerified: settlement.outcome === 'already_applied',
        months,
        planId: settlement.planId,
        expiresAt: settlement.expiresAt,
      },
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    return c.json({ success: false, error: 'Failed to verify payment' }, 500);
  }
});

// Process the first-payment referral effects as a replay-safe D1 transaction.
async function processAffiliateCommission(
  db: D1Database,
  referralCode: string,
  referredUserId: string,
  transactionId: string,
  amount: number,
): Promise<boolean> {
  try {
    if (!referralCode || !referredUserId || !transactionId || amount <= 0) {
      return false;
    }

    const affiliate = await db.prepare(`
      SELECT ap.id, ap.user_id, ap.successful_conversions, u.role AS user_role,
             at.commission_rate
      FROM affiliate_profiles ap
      JOIN users u ON ap.user_id = u.id
      JOIN affiliate_tiers at ON ap.tier_id = at.id
      WHERE ap.referral_code = ? AND ap.is_active = 1
    `).bind(referralCode.toUpperCase()).first<{
      id: string;
      user_id: string;
      successful_conversions: number;
      user_role: string;
      commission_rate: number;
    }>();
    if (!affiliate || affiliate.user_id === referredUserId) return true;

    const referral = await db.prepare(`
      SELECT id, status, signup_at
      FROM affiliate_referrals
      WHERE affiliate_id = ? AND referred_user_id = ?
    `).bind(affiliate.id, referredUserId).first<{
      id: string;
      status: string;
      signup_at: string;
    }>();
    if (!referral || !['pending', 'trial'].includes(referral.status)) return true;

    const existingCommission = await db.prepare(`
      SELECT id, effects_applied_at
      FROM affiliate_commissions
      WHERE transaction_id = ?
    `).bind(transactionId).first<{ id: string; effects_applied_at: string | null }>();
    if (existingCommission?.effects_applied_at) return true;

    const dailyConversions = await db.prepare(`
      SELECT COUNT(*) AS count
      FROM affiliate_commissions
      WHERE affiliate_id = ? AND created_at > datetime('now', '-1 day')
    `).bind(affiliate.id).first<{ count: number }>();

    const signupTime = new Date(referral.signup_at).getTime();
    const hoursSinceSignup = (Date.now() - signupTime) / (1000 * 60 * 60);
    if (!(affiliate.commission_rate > 0 && affiliate.commission_rate <= 1)) return false;
    const commissionAmount = Math.round(Math.round(amount * 100) * affiliate.commission_rate) / 100;
    const isSuspicious = !Number.isFinite(hoursSinceSignup)
      || hoursSinceSignup < FRAUD_THRESHOLDS.MIN_SIGNUP_TO_CONVERSION_HOURS
      || (dailyConversions?.count ?? 0) >= FRAUD_THRESHOLDS.MAX_CONVERSIONS_PER_DAY
      || commissionAmount > FRAUD_THRESHOLDS.MAX_COMMISSION_AMOUNT;

    const commissionId = existingCommission?.id ?? `commission_${crypto.randomUUID()}`;
    const commissionGuard = `
      EXISTS (
        SELECT 1 FROM affiliate_commissions guard_commission
        JOIN payment_transactions payment ON payment.id = guard_commission.transaction_id
        WHERE guard_commission.transaction_id = ?
          AND payment.status = 'success' AND payment.settlement_applied_at IS NOT NULL
          AND guard_commission.status IN ('pending', 'approved')
          AND guard_commission.effects_applied_at IS NULL
      )
    `;
    const now = new Date();
    const weekNumber = Math.ceil((now.getDate() - now.getDay() + 1) / 7);
    const period = `${now.getFullYear()}-W${String(weekNumber).padStart(2, '0')}`;

    const statements: D1PreparedStatement[] = [
      db.prepare(`
        INSERT OR IGNORE INTO affiliate_commissions (
          id, affiliate_id, referral_id, transaction_id, amount,
          commission_rate, status, effects_applied_at
        )
        SELECT ?, ?, ?, ?, ?, ?, 'pending', NULL
        FROM affiliate_referrals r JOIN payment_transactions p ON p.user_id = r.referred_user_id
        JOIN subscription_tiers tier ON tier.id = p.plan_id
        WHERE r.id = ? AND r.status IN ('pending','trial') AND r.first_payment_id IS NULL
          AND p.id = ? AND p.status = 'success' AND p.settlement_applied_at IS NOT NULL
          AND tier.user_type != 'school'
      `).bind(
        commissionId,
        affiliate.id,
        referral.id,
        transactionId,
        commissionAmount,
        affiliate.commission_rate,
        referral.id,
        transactionId,
      ),
      db.prepare(`
        UPDATE affiliate_referrals
        SET status = 'converted', converted_at = datetime('now'), first_payment_id = ?
        WHERE id = ? AND ${commissionGuard}
      `).bind(transactionId, referral.id, transactionId),
      db.prepare(`
        UPDATE affiliate_profiles
        SET successful_conversions = successful_conversions + 1,
            pending_earnings = pending_earnings + ?,
            last_referral_at = datetime('now')
        WHERE id = ? AND ${commissionGuard}
      `).bind(commissionAmount, affiliate.id, transactionId),
    ];

    if (!isSuspicious) {
      statements.push(
        db.prepare(`
          UPDATE affiliate_commissions
          SET status = 'approved', approved_at = datetime('now')
          WHERE transaction_id = ? AND effects_applied_at IS NULL AND status = 'pending'
        `).bind(transactionId),
        db.prepare(`
          UPDATE affiliate_profiles
          SET pending_earnings = pending_earnings - ?,
              available_earnings = available_earnings + ?,
              total_earnings = total_earnings + ?
          WHERE id = ? AND ${commissionGuard}
        `).bind(
          commissionAmount,
          commissionAmount,
          commissionAmount,
          affiliate.id,
          transactionId,
        ),
      );
    }

    statements.push(
      db.prepare(`
        UPDATE users
        SET xp_points = xp_points + ?
        WHERE id = ? AND ${commissionGuard}
      `).bind(REFERRAL_PAID_CONVERSION_POINTS, affiliate.user_id, transactionId),
      db.prepare(`
        INSERT OR IGNORE INTO points_ledger (
          id, user_id, points, source, source_ref, cycle_id, is_demo_data, expires_at
        )
        SELECT ?, ?, ?, 'referral_paid_conversion', ?, (
          SELECT rc.id
          FROM race_cycles rc
          LEFT JOIN users cycle_user ON cycle_user.id = ?
          WHERE rc.status = 'active'
            AND (
              rc.scope = 'platform'
              OR (rc.scope = 'school' AND rc.school_id = cycle_user.school_id)
            )
          ORDER BY CASE WHEN rc.scope = 'school' THEN 0 ELSE 1 END
          LIMIT 1
        ), 0, NULL
        WHERE ${commissionGuard}
      `).bind(
        `pl_referral_${transactionId}`,
        affiliate.user_id,
        REFERRAL_PAID_CONVERSION_POINTS,
        referral.id,
        affiliate.user_id,
        transactionId,
      ),
      db.prepare(`
        INSERT OR IGNORE INTO house_points (
          id, house_id, user_id, points, source, source_id, period,
          is_demo_data, expires_at
        )
        SELECT ?, u.house, u.id, ?, 'bonus', ?, ?, 0, NULL
        FROM users u
        WHERE u.id = ? AND u.house IS NOT NULL AND ${commissionGuard}
      `).bind(
        `hp_referral_${transactionId}`,
        REFERRAL_PAID_CONVERSION_POINTS,
        referral.id,
        period,
        affiliate.user_id,
        transactionId,
      ),
      db.prepare(`
        UPDATE affiliate_commissions
        SET effects_applied_at = datetime('now')
        WHERE transaction_id = ? AND effects_applied_at IS NULL
      `).bind(transactionId),
    );

    await db.batch(statements);
    if (isSuspicious) console.warn('Suspicious affiliate commission queued for review');
    const activeCycle = await getActiveCycleForUser(db, affiliate.user_id);
    if (activeCycle) {
      await recordRaceCrossingIfReached(db, activeCycle, affiliate.user_id);
    }

    await checkAffiliateTierUpgrade(db, affiliate.id, affiliate.user_role);
    return true;
  } catch (error) {
    console.error('Process affiliate commission error:', error);
    return false;
  }
}

async function completeAffiliateSettlement(
  db: D1Database,
  context: SettledPaymentContext,
): Promise<boolean> {
  if (context.referralCode) {
    const commissionComplete = await processAffiliateCommission(
      db,
      context.referralCode,
      context.userId,
      context.transactionId,
      context.amountGhs,
    );
    if (!commissionComplete) return false;
  }

  await db.prepare(`
    UPDATE payment_transactions
    SET affiliate_processed_at = COALESCE(affiliate_processed_at, datetime('now'))
    WHERE id = ? AND status = 'success' AND settlement_applied_at IS NOT NULL
  `).bind(context.transactionId).run();
  return true;
}

export async function runPaymentReconciliation(
  db: D1Database,
  secretKey: string,
) {
  return reconcilePendingSubscriptionPayments(
    db,
    secretKey,
    25,
    (context) => completeAffiliateSettlement(db, context),
  );
}

// Check and upgrade affiliate tier
async function checkAffiliateTierUpgrade(
  db: D1Database,
  affiliateId: string,
  userRole: string
): Promise<void> {
  try {
    const affiliate = await db.prepare(`
      SELECT ap.*, u.role FROM affiliate_profiles ap
      JOIN users u ON ap.user_id = u.id
      WHERE ap.id = ?
    `).bind(affiliateId).first();

    if (!affiliate) return;

    // Calculate effective referrals (teachers get 1.5x)
    let effectiveReferrals = affiliate.successful_conversions as number;
    if (userRole === 'teacher') {
      effectiveReferrals = Math.floor(effectiveReferrals * 1.5);
    }

    // Find appropriate tier
    const newTier = await db.prepare(`
      SELECT * FROM affiliate_tiers
      WHERE min_referrals <= ?
      AND (max_referrals IS NULL OR max_referrals >= ?)
      ORDER BY min_referrals DESC
      LIMIT 1
    `).bind(effectiveReferrals, effectiveReferrals).first();

    if (newTier && newTier.id !== affiliate.tier_id) {
      // Upgrade tier
      await db.prepare(`
        UPDATE affiliate_profiles SET tier_id = ? WHERE id = ?
      `).bind(newTier.id, affiliateId).run();

      // Award tier bonus XP
      if (newTier.xp_bonus) {
        await db.prepare(`
          UPDATE users SET affiliate_xp = affiliate_xp + ? WHERE id = ?
        `).bind(newTier.xp_bonus, affiliate.user_id).run();
      }
    }
  } catch (error) {
    console.error('Check tier upgrade error:', error);
  }
}

// Paystack webhook handler with proper signature verification
// PUBLIC (no requireAuth): Paystack servers call this with no JWT; it
// authenticates via the x-paystack-signature HMAC below. Fails closed: a
// missing PAYSTACK_WEBHOOK_SECRET is a 500 and nothing is processed.
paymentsApp.post('/webhook', async (c) => {
  try {
    const signature = c.req.header('x-paystack-signature');
    const body = await c.req.text();

    // SECURITY: Never process unsigned financial webhooks.
    // Missing secret is a misconfiguration = hard fail, no processing, no DB writes.
    if (!c.env.PAYSTACK_WEBHOOK_SECRET) {
      console.error('ALERT: PAYSTACK_WEBHOOK_SECRET is not configured — refusing to process webhook');
      return c.json({ success: false, error: 'Webhook not configured' }, 500);
    }

    const isValid = await verifyWebhookSignature(body, signature || '', c.env.PAYSTACK_WEBHOOK_SECRET);
    if (!isValid) {
      console.error('Webhook signature verification failed');
      return c.json({ success: false, error: 'Invalid signature' }, 401);
    }

    let event;
    try {
      event = JSON.parse(body);
    } catch {
      return c.json({ success: false, error: 'Invalid JSON body' }, 400);
    }

    // SECURITY: Validate event structure
    if (!event || typeof event.event !== 'string' || !event.data) {
      return c.json({ success: false, error: 'Invalid event structure' }, 400);
    }

    switch (event.event) {
      case 'refund.processed':
      case 'refund.failed':
      case 'refund.pending':
      case 'refund.processing': {
        const outcome = await recordSubscriptionRefund(c.env.DB, event.event, event.data);
        if (outcome === 'review') console.error('Refund requires manual reconciliation');
        break;
      }
      case 'charge.success': {
        const reference = event.data.reference;
        if (typeof reference !== 'string' || reference.length > 200) {
          break;
        }

        // Paystack recurring/subscription charges carry plan + subscription
        // objects. Tolerate them in any payload (never crash on their shape).
        const planCode = event.data.plan && typeof event.data.plan === 'object'
          && typeof event.data.plan.plan_code === 'string'
          ? event.data.plan.plan_code
          : null;
        const subscriptionCode = event.data.subscription && typeof event.data.subscription === 'object'
          && typeof event.data.subscription.subscription_code === 'string'
          ? event.data.subscription.subscription_code
          : null;

        // Recurring charges have provider-generated references (no SUB_
        // prefix) and usually no local payment_transactions row. Only school
        // seat plans (subscription_tiers.paystack_plan_code) are actionable;
        // anything else is ignored gracefully (still a 200 below).
        if (!reference.startsWith('SUB_')) {
          if (planCode) {
            const verification = await verifyPaystackTransaction(
              c.env.PAYSTACK_SECRET_KEY,
              reference,
            );
            if (!verification.ok || !verification.data) {
              console.error('Paystack recurring-charge webhook verification unavailable');
              return c.json({ success: false, error: 'Verification unavailable' }, 503);
            }
            const recurring = await settleRecurringSchoolPlanCharge(
              c.env.DB,
              verification.data,
              planCode,
              subscriptionCode,
            );
            if (recurring.outcome === 'not_found') {
              console.log(`Recurring charge ${reference}: no school plan mapping — ignored`);
            }
          }
          break;
        }

        const verification = await verifyPaystackTransaction(
          c.env.PAYSTACK_SECRET_KEY,
          reference,
        );
        if (!verification.ok || !verification.data || verification.data.reference !== reference || verification.data.status !== 'success') {
          const expired = await c.env.DB.prepare(`
            SELECT 1 AS expired FROM payment_transactions
            WHERE reference = ? AND status='pending' AND ${historicalExpirySql}
          `).bind(reference).first();
          if (expired) await recordHistoricalReview(c.env.DB, reference, 'late_unverified_review');
          console.error('Paystack charge webhook verification unavailable');
          return c.json({ success: false, error: 'Verification unavailable' }, 503);
        }

        const settlement = await settleVerifiedSubscriptionPayment(
          c.env.DB,
          verification.data,
          'webhook',
        );
        if (settlement.outcome === 'late_review') break;
        if (settlement.outcome === 'mismatch') {
          console.error('ALERT: signed charge webhook did not match stored payment');
        } else if (settlement.outcome === 'applied' && settlement.context) {
          const affiliateComplete = await completeAffiliateSettlement(
            c.env.DB,
            settlement.context,
          );
          if (!affiliateComplete) {
            console.error('Affiliate webhook effects require scheduled retry');
          }
        }

        // Persist the subscription code (recurring enablement) on the matched
        // row when the charge carries one; never overwrites an existing code.
        if (subscriptionCode) {
          await c.env.DB.prepare(`
            UPDATE payment_transactions
            SET paystack_subscription_code = COALESCE(paystack_subscription_code, ?)
            WHERE reference = ? AND status = 'success'
          `).bind(subscriptionCode, reference).run();
        }
        break;
      }

      case 'transfer.success': {
        const transferCode = event.data.transfer_code;
        if (typeof transferCode === 'string' && transferCode.length > 0 && transferCode.length <= 200) {
          await recordSuccessfulTransfer(c.env.DB, transferCode);
        }
        break;
      }

      case 'transfer.failed': {
        const transferCode = event.data.transfer_code;
        if (typeof transferCode === 'string' && transferCode.length > 0 && transferCode.length <= 200) {
          const reason = typeof event.data.reason === 'string'
            ? event.data.reason.trim().slice(0, 1000) || 'Transfer failed'
            : 'Transfer failed';
          await applyFailedTransferRefund(c.env.DB, transferCode, reason);
        }
        break;
      }

      case 'transfer.reversed': {
        const transferCode = event.data.transfer_code;
        if (typeof transferCode === 'string' && transferCode.length > 0 && transferCode.length <= 200) {
          const reason = typeof event.data.reason === 'string'
            ? event.data.reason.trim().slice(0, 1000) || 'Transfer reversed'
            : 'Transfer reversed';
          await applyReversedTransferRefund(c.env.DB, transferCode, reason);
        }
        break;
      }

      default:
        console.log('Unhandled webhook event:', event.event);
    }

    return c.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return c.json({ success: false }, 500);
  }
});

// Get user's payment history
paymentsApp.get('/history', requireAuth, async (c) => {
  try {
    const userId = c.get('userId') as string;
    const limit = parseLimit(c, 20);
    const offset = parseInt(c.req.query('offset') || '0');

    const { results } = await c.env.DB.prepare(`
      SELECT
        pt.*,
        CASE WHEN pt.status='pending' AND (${historicalExpirySql}) THEN 'expired_unverified'
          ELSE pt.status END AS effective_status,
        st.name as plan_name,
        st.description as plan_description
      FROM payment_transactions pt
      LEFT JOIN subscription_tiers st ON pt.plan_id = st.id
      WHERE pt.user_id = ?
      ORDER BY pt.created_at DESC
      LIMIT ? OFFSET ?
    `).bind(userId, limit, offset).all();

    return c.json({ success: true, data: results.map(({ effective_status, ...payment }) =>
      ({ ...payment, status: effective_status })) });
  } catch (error) {
    console.error('Fetch payment history error:', error);
    return c.json({ success: false, error: 'Failed to fetch payment history' }, 500);
  }
});

// Request affiliate payout with enhanced security
paymentsApp.post('/payout/request', requireAuth, async (c) => {
  try {
    const userId = c.get('userId') as string;
    const { amount } = await c.req.json();

    // SECURITY: Validate amount is a number
    if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
      return c.json({ success: false, error: 'Invalid amount' }, 400);
    }

    // SECURITY: Validate amount is not unreasonably large
    if (amount > 10000) {
      return c.json({ success: false, error: 'Amount exceeds maximum payout limit' }, 400);
    }

    // Get affiliate profile with explicit user ownership check
    const affiliate = await c.env.DB.prepare(`
      SELECT * FROM affiliate_profiles WHERE user_id = ? AND is_active = 1
    `).bind(userId).first();

    if (!affiliate) {
      return c.json({ success: false, error: 'Affiliate profile not found' }, 404);
    }

    // SECURITY: Double-check ownership - ensure affiliate.user_id matches authenticated userId
    if (affiliate.user_id !== userId) {
      console.error(`Payout ownership mismatch: affiliate.user_id=${affiliate.user_id}, userId=${userId}`);
      return c.json({ success: false, error: 'Unauthorized' }, 403);
    }

    // Check available balance (with exact comparison to avoid floating point issues)
    const availableEarnings = Number(affiliate.available_earnings) || 0;
    if (availableEarnings < amount) {
      return c.json({ success: false, error: 'Insufficient balance' }, 400);
    }

    // Check minimum payout (100 GHS)
    if (amount < 100) {
      return c.json({ success: false, error: 'Minimum payout is 100 GHS' }, 400);
    }

    // Check if mobile money details are set
    if (!affiliate.mobile_money_number || !affiliate.mobile_money_provider) {
      return c.json({ success: false, error: 'Please set up your mobile money details first' }, 400);
    }

    // SECURITY: Check for pending payout to prevent double requests
    const pendingPayout = await c.env.DB.prepare(`
      SELECT id FROM affiliate_payouts
      WHERE affiliate_id = ? AND status IN ('pending', 'processing')
    `).bind(affiliate.id).first();

    if (pendingPayout) {
      return c.json({ success: false, error: 'You already have a pending payout request' }, 400);
    }

    // SECURITY: Rate limit payout requests (max 3 per day)
    const dailyPayouts = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM affiliate_payouts
      WHERE affiliate_id = ? AND requested_at > datetime('now', '-1 day')
    `).bind(affiliate.id).first();

    if ((dailyPayouts?.count as number) >= 3) {
      return c.json({ success: false, error: 'Maximum payout requests per day exceeded' }, 429);
    }

    // Create payout request
    const payoutId = crypto.randomUUID();
    await c.env.DB.prepare(`
      INSERT INTO affiliate_payouts (
        id, affiliate_id, amount, mobile_money_number, mobile_money_provider, status
      ) VALUES (?, ?, ?, ?, ?, 'pending')
    `).bind(
      payoutId,
      affiliate.id,
      amount,
      affiliate.mobile_money_number,
      affiliate.mobile_money_provider
    ).run();

    // Deduct from available earnings
    await c.env.DB.prepare(`
      UPDATE affiliate_profiles
      SET available_earnings = available_earnings - ?
      WHERE id = ?
    `).bind(amount, affiliate.id).run();

    // Process payout via Paystack Transfer
    const bankCode = MOBILE_MONEY_CODES[affiliate.mobile_money_provider as string];

    // Create transfer recipient
    const user = await c.env.DB.prepare(`
      SELECT name FROM users WHERE id = ?
    `).bind(userId).first();

    const recipientResult = await createTransferRecipient(
      c.env.PAYSTACK_SECRET_KEY,
      user?.name as string || 'Brilla Affiliate',
      affiliate.mobile_money_number as string,
      bankCode
    );

    if (!recipientResult.status || !recipientResult.data) {
      // Revert balance deduction
      await c.env.DB.prepare(`
        UPDATE affiliate_profiles
        SET available_earnings = available_earnings + ?
        WHERE id = ?
      `).bind(amount, affiliate.id).run();

      await c.env.DB.prepare(`
        UPDATE affiliate_payouts SET status = 'failed', failure_reason = ?
        WHERE id = ?
      `).bind(recipientResult.message || 'Failed to create recipient', payoutId).run();

      return c.json({ success: false, error: 'Failed to process payout' }, 500);
    }

    // Initiate transfer
    const transferRef = generateReference('PAY');
    const transferResult = await initiateTransfer(
      c.env.PAYSTACK_SECRET_KEY,
      amount * 100, // Convert to pesewas
      recipientResult.data.recipient_code,
      `Brilla Affiliate Payout - ${payoutId}`,
      transferRef
    );

    if (!transferResult.status || !transferResult.data) {
      // Revert balance deduction
      await c.env.DB.prepare(`
        UPDATE affiliate_profiles
        SET available_earnings = available_earnings + ?
        WHERE id = ?
      `).bind(amount, affiliate.id).run();

      await c.env.DB.prepare(`
        UPDATE affiliate_payouts SET status = 'failed', failure_reason = ?
        WHERE id = ?
      `).bind(transferResult.message || 'Failed to initiate transfer', payoutId).run();

      return c.json({ success: false, error: 'Failed to process payout' }, 500);
    }

    // Update payout with transfer details
    await c.env.DB.prepare(`
      UPDATE affiliate_payouts
      SET
        status = 'processing',
        paystack_transfer_code = ?,
        paystack_recipient_code = ?
      WHERE id = ?
    `).bind(
      transferResult.data.transfer_code,
      recipientResult.data.recipient_code,
      payoutId
    ).run();

    return c.json({
      success: true,
      data: {
        payoutId,
        amount,
        status: 'processing',
        message: 'Your payout is being processed',
      },
    });
  } catch (error) {
    console.error('Payout request error:', error);
    return c.json({ success: false, error: 'Failed to process payout request' }, 500);
  }
});

// Get payout history
paymentsApp.get('/payouts', requireAuth, async (c) => {
  try {
    const userId = c.get('userId') as string;

    // Get affiliate profile
    const affiliate = await c.env.DB.prepare(`
      SELECT id FROM affiliate_profiles WHERE user_id = ?
    `).bind(userId).first();

    if (!affiliate) {
      return c.json({ success: true, data: [] });
    }

    const { results } = await c.env.DB.prepare(`
      SELECT * FROM affiliate_payouts
      WHERE affiliate_id = ?
      ORDER BY requested_at DESC
    `).bind(affiliate.id).all();

    return c.json({ success: true, data: results });
  } catch (error) {
    console.error('Fetch payouts error:', error);
    return c.json({ success: false, error: 'Failed to fetch payouts' }, 500);
  }
});

// Update mobile money details
paymentsApp.put('/mobile-money', requireAuth, async (c) => {
  try {
    const userId = c.get('userId') as string;
    const { mobileMoneyNumber, mobileMoneyProvider } = await c.req.json();

    if (!mobileMoneyNumber || !mobileMoneyProvider) {
      return c.json({ success: false, error: 'Mobile money number and provider required' }, 400);
    }

    if (!['mtn', 'vodafone', 'airteltigo'].includes(mobileMoneyProvider)) {
      return c.json({ success: false, error: 'Invalid mobile money provider' }, 400);
    }

    // Validate phone number format (Ghana)
    const phoneRegex = /^0[235][0-9]{8}$/;
    if (!phoneRegex.test(mobileMoneyNumber)) {
      return c.json({ success: false, error: 'Invalid phone number format' }, 400);
    }

    await c.env.DB.prepare(`
      UPDATE affiliate_profiles
      SET mobile_money_number = ?, mobile_money_provider = ?
      WHERE user_id = ?
    `).bind(mobileMoneyNumber, mobileMoneyProvider, userId).run();

    return c.json({ success: true, message: 'Mobile money details updated' });
  } catch (error) {
    console.error('Update mobile money error:', error);
    return c.json({ success: false, error: 'Failed to update mobile money details' }, 500);
  }
});

export default paymentsApp;
