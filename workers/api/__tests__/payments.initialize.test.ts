import { afterEach, describe, expect, it, vi } from 'vitest';
import { sign } from 'hono/jwt';
import { paymentsApp } from '../payments';

type Query = { sql: string; params: unknown[] };

function createMockDb(reserved = true) {
  const queries: Query[] = [];
  const db = {
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          queries.push({ sql, params });
          let row: Record<string, unknown> | null = null;
          if (sql.includes('role, status, is_active, session_version FROM users')) {
            row = { role: 'student', status: 'approved', is_active: 1, session_version: 0 };
          } else if (sql.includes('SELECT id, email, name, role FROM users')) {
            row = { id: 'user_1', email: 'student@example.com', name: 'Student', role: 'student' };
          } else if (sql.includes('FROM subscription_tiers')) {
            row = { id: 'tier_pro', price_monthly: 25, price_yearly: 250 };
          }
          return {
            first: async () => row,
            all: async () => ({ results: row ? [row] : [] }),
            run: async () => ({ meta: { changes: reserved ? 1 : 0 } }),
          };
        },
      };
    },
  } as unknown as D1Database;
  return { db, queries };
}

const JWT_SECRET = 'test-secret';

afterEach(() => vi.unstubAllGlobals());

async function authorization() {
  const token = await sign({
    userId: 'user_1',
    email: 'student@example.com',
    role: 'student',
    exp: Math.floor(Date.now() / 1000) + 3600,
  }, JWT_SECRET);
  return `Bearer ${token}`;
}

describe('POST /payments/initialize', () => {
  it('never calls Paystack when the database refuses the checkout reservation', async () => {
    const { db } = createMockDb(false);
    const provider = vi.fn();
    vi.stubGlobal('fetch', provider);
    const response = await paymentsApp.request('/initialize', {
      method: 'POST',
      headers: { Authorization: await authorization(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'tier_pro', billingCycle: 'monthly' }),
    }, { DB: db, JWT_SECRET });
    expect(response.status).toBe(409);
    expect(provider).not.toHaveBeenCalled();
  });

  it('marks the local transaction failed when Paystack initialization fails', async () => {
    const { db, queries } = createMockDb();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      status: false,
      message: 'Provider unavailable',
    }))));

    const response = await paymentsApp.request('/initialize', {
      method: 'POST',
      headers: {
        Authorization: await authorization(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ planId: 'tier_pro', billingCycle: 'monthly' }),
    }, {
      DB: db,
      JWT_SECRET,
      PAYSTACK_SECRET_KEY: 'sk_test_x',
      PAYSTACK_PUBLIC_KEY: 'pk_test_x',
      APP_URL: 'https://brillaprep.org',
    });

    expect(response.status).toBe(500);
    expect(queries.some((query) => query.sql.includes('INSERT INTO payment_transactions'))).toBe(true);
    const failure = queries.find((query) =>
      query.sql.includes('UPDATE payment_transactions') && query.sql.includes("status = 'failed'"));
    expect(failure).toBeDefined();
    expect(failure?.params[0]).toBe(JSON.stringify({ status: 'initialization_failed' }));
  });
  it('fails closed when Paystack returns a different reference', async () => {
    const { db, queries } = createMockDb();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      status: true,
      data: {
        authorization_url: 'https://checkout.paystack.test/redirect',
        access_code: 'access_test',
        reference: 'SUB_PROVIDER_DIFFERENT',
      },
    }))));

    const response = await paymentsApp.request('/initialize', {
      method: 'POST',
      headers: {
        Authorization: await authorization(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ planId: 'tier_pro', billingCycle: 'monthly' }),
    }, {
      DB: db,
      JWT_SECRET,
      PAYSTACK_SECRET_KEY: 'sk_test_x',
      PAYSTACK_PUBLIC_KEY: 'pk_test_x',
      APP_URL: 'https://brillaprep.org',
    });

    expect(response.status).toBe(502);
    const failure = queries.find((query) =>
      query.sql.includes('UPDATE payment_transactions') && query.sql.includes("status = 'failed'"));
    expect(failure).toBeDefined();
    expect(failure?.params[0]).toBe(JSON.stringify({ status: 'initialization_reference_mismatch' }));
  });
});

it.each([0,1,4.5,'5',null,12,13,5])('refuses invalid or misquoted terms %j before reserving', async months=>{
  const { db,queries }=createMockDb();
  const response=await paymentsApp.request('/initialize',{method:'POST',headers:{Authorization:await authorization()},
    body:JSON.stringify({planId:'tier_student_monthly',billingCycle:'prepaid',months,quotedPesewas:1})},{DB:db,JWT_SECRET});
  expect(response.status).toBe(months===5?409:400);
  expect(queries.some(q=>q.sql.includes('INSERT INTO payment_transactions'))).toBe(false);
});

it.each([
  ['staging', undefined, undefined],
  ['staging', 'sk_live_mock', 'sk_live_mock'],
  ['production', 'sk_test_mock', 'sk_test_mock'],
  ['production', 'sk_live_mock', undefined],
  ['production', 'sk_live_mock', 'sk_live_other'],
])('keeps unconfigured %s student checkout closed before reservation', async (environment,key,webhook) => {
  const { db,queries }=createMockDb();
  const provider=vi.fn();
  vi.stubGlobal('fetch',provider);
  const response=await paymentsApp.request('/initialize',{method:'POST',headers:{Authorization:await authorization()},
    body:JSON.stringify({planId:'tier_student_monthly',billingCycle:'prepaid',months:5,quotedPesewas:12500})},
    {DB:db,JWT_SECRET,ENVIRONMENT:environment,PAYSTACK_SECRET_KEY:key,PAYSTACK_WEBHOOK_SECRET:webhook});
  expect(response.status).toBe(503);
  expect(provider).not.toHaveBeenCalled();
  expect(queries.some(q=>q.sql.includes('INSERT INTO payment_transactions'))).toBe(false);
});
