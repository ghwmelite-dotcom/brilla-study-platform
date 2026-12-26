import { describe, it, expect } from 'vitest';
import { sign } from 'hono/jwt';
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
