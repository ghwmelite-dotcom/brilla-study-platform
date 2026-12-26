import { describe, it, expect } from 'vitest';
import { sign } from 'hono/jwt';
import Database from 'better-sqlite3';
import worker from '../index';
import { createMockD1, type MockHandler } from './helpers/mockD1';

const JWT_SECRET = 'test-secret-that-is-long-enough';

async function token(payload: object) {
  return sign(
    { ...payload, exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000) },
    JWT_SECRET,
  );
}

const authHandler: MockHandler = {
  match: /SELECT role, status, is_active, session_version FROM users/,
  first: () => ({ role: 'student', status: 'approved', is_active: 1 }),
};

describe('mounted admin subscription reports', () => {
  it('reports paid access, not pending attempts or a legacy subscription table', async () => {
    const sql = new Database(':memory:');
    try {
      sql.exec(`
        CREATE TABLE users(id, name, email, role, status, is_active, session_version, subscription_tier_id, subscription_expires_at);
        CREATE TABLE schools(id, seat_expires_at);
        CREATE TABLE subscription_tiers(id, name, user_type);
        CREATE TABLE payment_transactions(id, user_id, plan_id, status, amount, created_at, settlement_applied_at, metadata, paystack_subscription_code, billing_cycle);
        CREATE TABLE user_trials(id, user_id, started_at, expires_at, status, tasks_completed);
        INSERT INTO users VALUES ('a','Admin','','admin','approved',1,0,NULL,NULL),
          ('s','Test','','student','approved',1,0,'monthly','2099-01-01');
        INSERT INTO subscription_tiers VALUES ('monthly','Monthly','student');
        INSERT INTO payment_transactions VALUES
          ('paid','s','monthly','success',1,datetime('now'),datetime('now'),'{}',NULL,'monthly'),
          ('open','s','monthly','pending',50,datetime('now'),NULL,NULL,NULL,'monthly');
        INSERT INTO user_trials VALUES ('trial','s',datetime('now'),'2001-01-01','active','[]');
        PRAGMA query_only=ON;
      `);
      const db = {
        prepare(query: string) {
          const statement = sql.prepare(query);
          return {
            bind(...values: unknown[]) { statement.bind(...values); return this; },
            first: () => statement.get(),
            all: () => ({ results: statement.all() }),
          };
        },
      };
      const jwt = await token({ userId: 'a', role: 'admin' });
      const report = async (path: string) => {
        const res = await worker.fetch(new Request('http://x/api/admin/subscriptions/' + path, {
          headers: { Authorization: 'Bearer ' + jwt },
        }), { DB: db as unknown as D1Database, JWT_SECRET });
        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toContain('no-store');
        return (await res.json() as { data: unknown }).data;
      };
      expect(await report('stats')).toMatchObject({ activeSubscriptions: 1, totalSubscriptions: 1, revenueThisMonth: 1, trialUsers: 0 });
      expect(await report('list')).toEqual([expect.objectContaining({ id: 'paid', amount: 1, autoRenew: false, status: 'active', endDate: '2099-01-01' })]);
      expect(await report('trials')).toEqual([expect.objectContaining({ id: 'trial', daysRemaining: 0 })]);
      sql.exec(`
        PRAGMA query_only=OFF;
        UPDATE users SET subscription_expires_at=datetime('now','+2 days') WHERE id='s';
        INSERT INTO payment_transactions SELECT 'prior',user_id,plan_id,status,amount,
          '2020-01-01','2020-01-01',metadata,NULL,billing_cycle FROM payment_transactions WHERE id='paid';
        PRAGMA query_only=ON;
      `);
      expect(await report('stats')).toMatchObject({ activeSubscriptions: 1, expiringSoon: 1 });
      expect(await report('list')).toEqual([
        expect.objectContaining({ id: 'paid', status: 'active' }),
        expect.objectContaining({ id: 'prior', status: 'expired' }),
      ]);
    } finally { sql.close(); }
  });

  it.each(['stats','list','trials'])('rejects stale admin privileges before reading %s', async path => {
    const db = createMockD1([authHandler]);
    const jwt = await token({ userId: 's', role: 'admin' });
    const res = await worker.fetch(new Request('http://x/api/admin/subscriptions/' + path, {
      headers: { Authorization: 'Bearer ' + jwt },
    }), { DB: db as unknown as D1Database, JWT_SECRET });
    expect(res.status).toBe(403);
    expect(db.calls).toHaveLength(1);
  });
});

describe('payment operations access', () => {
  it.each([['student', '', 403], ['admin', '?offset=-1', 400], ['admin', '', 200]] as const)(
    'restricts review for %s with %s', async (role, query, expected) => {
      const db = createMockD1([
        { ...authHandler, first: () => ({ role, status: 'approved', is_active: 1 }) },
        { match: /WITH issues AS/, all: () => ({ results: [] }) },
      ]);
      const jwt = await token({ userId: 'u', role });
      const res = await worker.fetch(new Request('http://x/api/admin/subscriptions/exceptions' + query, {
        headers: { Authorization: 'Bearer ' + jwt },
      }), { DB: db as unknown as D1Database, JWT_SECRET });
      expect(res.status).toBe(expected);
      expect(db.calls.some(call => call.sql.includes('WITH issues AS'))).toBe(expected === 200);
    });

  it('never reports a cancellation or mutates a manual subscription', async () => {
    const db = createMockD1([authHandler, {
      match: /SELECT subscription_tier_id, subscription_expires_at/,
      first: () => ({ subscription_tier_id: 'tier_student_monthly', subscription_expires_at: '2099-01-01' }),
    }]);
    const jwt = await token({ userId: 'u', role: 'student' });
    const res = await worker.fetch(new Request('http://x/api/subscriptions/cancel', {
      method: 'POST', headers: { Authorization: 'Bearer ' + jwt },
    }), { DB: db as unknown as D1Database, JWT_SECRET });
    expect(res.status).toBe(409);
    expect(db.calls.every(call => /^SELECT/i.test(call.sql.trim()))).toBe(true);
  });
});

function featuresReq(db: unknown) {
  return token({ userId: 'user_1', role: 'student' }).then((t) =>
    worker.fetch(
      new Request('http://x/api/subscriptions/features', {
        headers: { Authorization: `Bearer ${t}` },
      }),
      { DB: db as D1Database, JWT_SECRET },
    ),
  );
}

const userRowHandler = (tierId: string, expiresAt: string | null): MockHandler => ({
  match: /u\.subscription_tier_id,\s*u\.subscription_expires_at,\s*u\.trial_expires_at/,
  first: () => ({
    subscription_tier_id: tierId,
    subscription_expires_at: expiresAt,
    trial_expires_at: null,
    features: '[]',
    ai_grading_quota: 0,
  }),
});

describe('GET /api/subscriptions/features', () => {
  it('free user: whiteboard false, dailyAiLimit 10', async () => {
    const db = createMockD1([authHandler, userRowHandler('tier_free', null)]);
    const res = await featuresReq(db);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { features: Record<string, unknown> } };
    expect(body.data.features.whiteboard).toBe(false);
    expect(body.data.features.dailyAiLimit).toBe(10);
  });

  it('paid user: whiteboard true, dailyAiLimit -1', async () => {
    const db = createMockD1([
      authHandler,
      userRowHandler('tier_student_monthly', new Date(Date.now() + 86400000).toISOString()),
    ]);
    const res = await featuresReq(db);
    const body = (await res.json()) as { data: { features: Record<string, unknown> } };
    expect(body.data.features.whiteboard).toBe(true);
    expect(body.data.features.dailyAiLimit).toBe(-1);
  });
});
