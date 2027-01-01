import {subscriptionsApp} from '../subscriptions';
import {readFileSync} from 'node:fs';
import {sponsorRoutes} from '../sponsors';
import worker from '../index';
import {growthReport,recordVisit} from '../growth';
import Database from 'better-sqlite3';
import { sign } from 'hono/jwt';
import { paymentsApp, runPaymentReconciliation } from '../payments';
import { isPremiumUser } from '../usage-limits';
import { recordSubscriptionRefund } from '../subscription-refunds';
import { paymentExceptions } from '../payment-exceptions';
import { sendStudentRenewalReminders } from '../student-renewals';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  reconcilePendingSubscriptionPayments,
  sanitizeProviderTransaction,
  settleVerifiedSubscriptionPayment,
} from '../payment-settlement';

interface RunnableStatement {
  run(): D1Result;
}

function sqliteD1(sqlite: Database.Database): D1Database {
  return {
    prepare(sql: string) {
      let params: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) {
          params = values;
          return statement;
        },
        first<T>() {
          return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null;
        },
        all<T>() {
          return { results: sqlite.prepare(sql).all(...params) as T[] };
        },
        run() {
          const result = sqlite.prepare(sql).run(...params);
          return { success: true, meta: { changes: result.changes } } as D1Result;
        },
      };
      return statement;
    },
    batch(statements: RunnableStatement[]) {
      const execute = sqlite.transaction(() => {
        const results: D1Result[] = [];
        for (const statement of statements) {
          results.push(statement.run());
        }
        return results;
      });
      return execute();
    },
  } as unknown as D1Database;
}

function createPaymentDb() {
  const sqlite = new Database(':memory:');
  sqlite.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      role TEXT DEFAULT 'student', status TEXT DEFAULT 'approved', is_active INTEGER DEFAULT 1,
      session_version INTEGER DEFAULT 0, email TEXT DEFAULT 'student@example.org', name TEXT,
      trial_expires_at TEXT, school_id TEXT,
      referred_by TEXT,
      subscription_tier_id TEXT,
      subscription_expires_at TEXT,
      ai_grading_credits INTEGER DEFAULT 0,
      xp_points INTEGER DEFAULT 0,
      house TEXT
    );
    CREATE TABLE subscription_tiers (
      id TEXT PRIMARY KEY,
      price_monthly REAL DEFAULT 25, currency TEXT DEFAULT 'GHS', is_active INTEGER DEFAULT 1,
      ai_grading_quota INTEGER NOT NULL,
      user_type TEXT NOT NULL DEFAULT 'student'
    );
    CREATE TABLE payment_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      reference TEXT NOT NULL UNIQUE,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'GHS',
      plan_id TEXT,
      plan_type TEXT NOT NULL,
      billing_cycle TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      paystack_response TEXT,
      metadata TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      verified_at TEXT,
      refunded_at TEXT,
      settlement_applied_at TEXT,
      settlement_source TEXT,
      reconciliation_checked_at TEXT,
      affiliate_processed_at TEXT
    );
    CREATE TABLE user_trials (
      user_id TEXT PRIMARY KEY,
      started_at TEXT,
      status TEXT,
      converted_at TEXT
    );
    CREATE TABLE payment_webhook_receipts (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      event_key TEXT NOT NULL UNIQUE,
      transfer_code TEXT,
      transaction_reference TEXT,
      outcome TEXT,
      processed_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE affiliate_profiles (
      id TEXT PRIMARY KEY, user_id TEXT, referral_code TEXT, tier_id TEXT, is_active INTEGER DEFAULT 1,
      successful_conversions INTEGER DEFAULT 0, pending_earnings REAL DEFAULT 0,
      available_earnings REAL DEFAULT 0, total_earnings REAL DEFAULT 0, last_referral_at TEXT
    );
    CREATE TABLE affiliate_tiers (id TEXT, commission_rate REAL, min_referrals INTEGER, max_referrals INTEGER);
    CREATE TABLE affiliate_referrals (
      id TEXT, affiliate_id TEXT, referred_user_id TEXT, status TEXT, signup_at TEXT,
      converted_at TEXT, first_payment_id TEXT, churned_at TEXT
    );
    CREATE TABLE affiliate_commissions (
      id TEXT PRIMARY KEY, affiliate_id TEXT, referral_id TEXT, transaction_id TEXT UNIQUE, amount REAL,
      commission_rate REAL, status TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, approved_at TEXT,
      effects_applied_at TEXT, payout_id TEXT
    );
    CREATE TABLE points_ledger (id TEXT PRIMARY KEY, user_id TEXT, points INTEGER, source TEXT,
      source_ref TEXT, cycle_id TEXT, is_demo_data INTEGER, expires_at TEXT);
    CREATE TABLE house_points (id TEXT PRIMARY KEY, house_id TEXT, user_id TEXT, points INTEGER,
      source TEXT, source_id TEXT, period TEXT, is_demo_data INTEGER, expires_at TEXT);
    CREATE TABLE race_cycles (id TEXT, scope TEXT, status TEXT, school_id TEXT, target_points INTEGER,
      starts_at TEXT, ends_at TEXT);
    INSERT INTO users (id, ai_grading_credits) VALUES ('user_1', 2);
    INSERT INTO subscription_tiers (id, ai_grading_quota) VALUES ('tier_pro', 10);
    INSERT INTO user_trials (user_id, status) VALUES ('user_1', 'active');
    INSERT INTO payment_transactions (
      id, user_id, reference, amount, currency, plan_id, plan_type,
      billing_cycle, status, created_at
    ) VALUES (
      'tx_1', 'user_1', 'SUB_REF_1', 25, 'GHS', 'tier_pro', 'student',
      'monthly', 'pending', datetime('now', '-2 hours')
    );
  `);
  return { sqlite, db: sqliteD1(sqlite) };
}

const verifiedSuccess = {
  reference: 'SUB_REF_1',
  status: 'success',
  amount: 2500,
  currency: 'GHS',
  customer: { email: 'private@example.com' },
  authorization: { last4: '4081' },
};

function growthFixture(){
  const {sqlite,db}=createPaymentDb();
  sqlite.exec(`
    ALTER TABLE users ADD COLUMN is_demo INTEGER DEFAULT 0;
    ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1;
    ALTER TABLE users ADD COLUMN created_at TEXT;
    ALTER TABLE user_trials ADD COLUMN expires_at TEXT;
    ALTER TABLE subscription_tiers ADD COLUMN name TEXT DEFAULT 'Monthly';
    ALTER TABLE subscription_tiers ADD COLUMN price_yearly REAL;
    CREATE TABLE practice_sessions(user_id TEXT,questions_count INTEGER,is_demo_data INTEGER,completed_at TEXT);
    INSERT INTO users(id,created_at) VALUES('learner',datetime('now'));
    INSERT INTO subscription_tiers(id,ai_grading_quota) VALUES('tier_student_monthly',10);
  `);
  sqlite.exec(readFileSync('database/migrations/636_growth_engine.sql','utf8'));
  return {sqlite,db};
}

describe('growth pilot',()=>{
  it('binds optional sponsorship to a current, consenting student report and reserves only once',async()=>{
    const {sqlite,db}=growthFixture();
    sqlite.exec(readFileSync('database/migrations/640_progress_links.sql','utf8'));
    const original=sqlite.prepare("SELECT * FROM payment_transactions WHERE id='tx_1'").get();
    const token='a'.repeat(64);
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
    const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    const report=()=>sqlite.prepare("INSERT INTO progress_links VALUES('learner',?,'{}',datetime('now','+1 day'))").run(hash);
    report();
    const initialize=vi.fn(async (_key:string,_email:string,_amount:number,reference:string)=>({
      status:true,data:{reference,authorization_url:'https://checkout.paystack.com/mock',access_code:'mock'}
    }));
    const app=sponsorRoutes(initialize);
    const env={DB:db,JWT_SECRET:'local-only',PAYSTACK_SECRET_KEY:'sk_test_mock',APP_URL:'https://example.invalid',SPONSOR_CHECKOUT_ENABLED:'true',P103_REPORTS:'true',P113_FAMILY:'false'};
    const auth=await sign({userId:'learner'},env.JWT_SECRET,'HS256');
    const other=await sign({userId:'user_1'},env.JWT_SECRET,'HS256');
    const call=(path:string,extra:object={},identity='')=>app.request('/'+path,{method:'POST',
      headers:identity?{Authorization:'Bearer '+identity}:{},
      body:JSON.stringify({token,family:true,plan:'tier_student_monthly',email:'parent@example.invalid',pesewas:2500,...extra})},env);
    expect((await call('attach',{},auth)).status).toBe(404);
    env.P113_FAMILY='true';
    expect((await call('attach')).status).toBe(401);
    expect((await call('attach',{},other)).status).toBe(409);
    expect((await call('pay')).status).toBe(409);
    expect((await call('attach',{},auth)).status).toBe(200);
    expect((await call('preview',{family:false})).status).toBe(409);
    expect((await call('preview')).status).toBe(200);
    expect((await call('pay',{pesewas:1})).status).toBe(409);
    sqlite.exec("UPDATE progress_links SET expires=datetime('now','-1 day')");
    expect((await call('preview')).status).toBe(409);
    sqlite.exec("DELETE FROM progress_links");
    expect((await call('pay')).status).toBe(409);
    expect(initialize).not.toHaveBeenCalled();
    report();
    expect((await Promise.all([call('pay'),call('pay')])).map(r=>r.status).sort()).toEqual([200,409]);
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(sqlite.prepare("SELECT * FROM payment_transactions WHERE id='tx_1'").get()).toEqual(original);
    expect(sqlite.prepare("SELECT user_id,status FROM payment_transactions WHERE id!='tx_1'").all()).toEqual([{user_id:'learner',status:'pending'}]);
  });
  it('guards admin reports and scopes plan saves, stale edits and progress to the signed-in student',async()=>{
    const {sqlite,db}=growthFixture();
    const JWT_SECRET='test-only';
    const call=async(userId:string,body?:object,path='/growth/plan')=>worker.fetch(
      new Request('http://x/api'+path,{method:body?'POST':'GET',
        headers:{Authorization:'Bearer '+await sign({userId},JWT_SECRET),'Content-Type':'application/json'},
        body:JSON.stringify(body)}),{DB:db,JWT_SECRET});
    expect((await call('learner',undefined,'/admin/growth')).status).toBe(403);
    const attempt={exam:'WASSCE',subject:'Mathematics',answers:Array(10).fill(2)};
    expect((await call('learner',{...attempt,answers:[1]})).status).toBe(400);
    const saved=await call('learner',attempt);
    expect(saved.status).toBe(200);
    const {data:{version}}=await saved.json() as {data:{version:string}};
    const edit={version,day:13,done:true};
    expect((await call('user_1',edit)).status).toBe(409);
    expect((await call('learner',edit)).status).toBe(200);
    expect(await (await call('learner')).json()).toMatchObject({data:{completed:8192}});
    expect((await call('learner',{...attempt,version})).status).toBe(200);
    expect((await call('learner',edit)).status).toBe(409);
    sqlite.exec("UPDATE users SET role='admin' WHERE id='learner'");
    expect((await call('learner')).status).toBe(403);
    expect((await call('learner',undefined,'/admin/growth')).status).toBe(200);
  });
  it('deduplicates visits, preserves first touch and excludes pending money',async()=>{
    const {sqlite,db}=growthFixture();
    const id=crypto.randomUUID();
    await recordVisit(db,{id,channel:'school',stage:'finish'});
    await recordVisit(db,{id,channel:'other',stage:'visit'});
    sqlite.exec("UPDATE users SET created_at=datetime('now') WHERE id='learner'");
    await recordVisit(db,{id},'learner');
    sqlite.exec("INSERT INTO practice_sessions VALUES('learner',3,0,datetime('now'))");
    const report=await growthReport(db);
    expect(report.channels).toMatchObject([{channel:'school',visits:1,starts:1,finishes:1,registrations:1,practiced:1,buyers:0}]);
    expect(report.totals).toMatchObject({daily:1,monthly:1,revenue:0});
    sqlite.exec(`
      INSERT INTO user_trials(user_id,started_at,status) VALUES('learner',CURRENT_TIMESTAMP,'converted');
      INSERT INTO payment_transactions(id,user_id,reference,amount,plan_type,status,settlement_applied_at,metadata)
        VALUES('p1','learner','SUB_PAID',50,'student','success',CURRENT_TIMESTAMP,NULL),
              ('p2','learner','SUB_REPEAT',50,'student','success',CURRENT_TIMESTAMP,NULL),
              ('test','learner','SUB_TEST',1,'student','success',CURRENT_TIMESTAMP,'{"oneOffLiveTest":1}'),
              ('refund','learner','SUB_REFUND',50,'student','refunded',CURRENT_TIMESTAMP,NULL);
    `);
    const paid=await growthReport(db);
    expect(paid.totals).toMatchObject({buyers:1,repeat:1,revenue:100,trials:1,converted:1});
    expect(paid.channels).toMatchObject([{channel:'school',trials:1,paid:1,renewed:1}]);
  });
  it('reserves once and applies verified payment to the linked student only',async()=>{
    const {sqlite,db}=growthFixture();
    const initialize=vi.fn(async (_key:string,_email:string,_amount:number,reference:string)=>({
      status:true,data:{reference,authorization_url:'https://checkout.paystack.com/mock',access_code:'mock'}
    }));
    const app=sponsorRoutes(initialize);
    const env={DB:db,JWT_SECRET:'local-only',PAYSTACK_SECRET_KEY:'sk_test_mock',APP_URL:'https://example.org',SPONSOR_CHECKOUT_ENABLED:'false',ENVIRONMENT:'staging'};
    const auth=await sign({userId:'learner'},env.JWT_SECRET,'HS256');
    const call=(path:string,body:object)=>app.request('/'+path,{method:'POST',headers:path==='create'?{Authorization:'Bearer '+auth}:{},body:JSON.stringify(body)},env);
    const create=()=>call('create',{plan:'tier_student_monthly'});
    expect((await create()).status).toBe(404);
    env.SPONSOR_CHECKOUT_ENABLED='true';
    env.PAYSTACK_SECRET_KEY='sk_live_mock';
    expect((await create()).status).toBe(404);
    env.PAYSTACK_SECRET_KEY='sk_test_mock';
    sqlite.exec("UPDATE users SET role='teacher' WHERE id='learner'");
    expect((await create()).status).toBe(409);
    sqlite.exec("UPDATE users SET role='student' WHERE id='learner'");
    const expired=(await (await create()).json() as {data:{token:string}}).data;
    sqlite.exec("UPDATE growth_sponsors SET expires=datetime('now','-1 day')");
    expect((await call('preview',expired)).status).toBe(409);
    const replaced=(await (await create()).json() as {data:{token:string}}).data;
    const link=(await (await create()).json() as {data:{token:string}}).data;
    expect((await call('preview',replaced)).status).toBe(409);
    expect(await (await call('preview',link)).json()).toEqual({success:true,data:{name:'Monthly',cycle:'monthly',pesewas:2500}});
    const pay=()=>call('pay',{...link,email:'payer@example.org',pesewas:2500,userId:'user_1'});
    sqlite.exec('UPDATE subscription_tiers SET price_monthly=40');
    expect((await pay()).status).toBe(409);
    sqlite.exec('UPDATE subscription_tiers SET price_monthly=25');
    expect(initialize).not.toHaveBeenCalled();
    expect((await Promise.all([pay(),pay()])).map(r=>r.status).sort()).toEqual([200,409]);
    expect(initialize).toHaveBeenCalledTimes(1);
    const reference=initialize.mock.calls[0][3];
    const settle=()=>settleVerifiedSubscriptionPayment(db,{...verifiedSuccess,reference},'webhook');
    expect((await settle()).outcome).toBe('applied');
    await settle();
    expect(sqlite.prepare("SELECT id,ai_grading_credits FROM users WHERE subscription_tier_id IS NOT NULL").all()).toEqual([{id:'learner',ai_grading_credits:10}]);
    expect((await create()).status).toBe(409);
    expect((await growthReport(db)).totals).toMatchObject({buyers:1,revenue:25});
  });
});

function seedScout(sqlite: Database.Database) {
  sqlite.exec(`
    UPDATE users SET referred_by='SCOUT' WHERE id='user_1';
    INSERT INTO users(id,house) VALUES ('scout','green');
    INSERT INTO affiliate_profiles(id,user_id,referral_code,tier_id) VALUES ('a','scout','SCOUT','scout');
    INSERT INTO affiliate_tiers VALUES ('scout',0.25,0,5);
    INSERT INTO affiliate_referrals(id,affiliate_id,referred_user_id,status,signup_at)
      VALUES ('r','a','user_1','pending',datetime('now','-10 days'));
  `);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function checkoutRequest(db: D1Database) {
  const JWT_SECRET = 'test-secret';
  const jwt = await sign({ userId: 'user_1', role: 'student', exp: Math.floor(Date.now()/1000)+3600 }, JWT_SECRET);
  return () => paymentsApp.request('/initialize', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId: 'tier_pro', billingCycle: 'monthly' }),
  }, { DB: db, JWT_SECRET, PAYSTACK_SECRET_KEY: 'test', APP_URL: 'https://example.org' });
}

describe('subscription payment settlement', () => {
  it('matches a legacy manual grant only when its original billing date proves the current expiry', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      sqlite.exec(`
        ALTER TABLE users ADD COLUMN is_demo INTEGER DEFAULT 0;
        ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1;
        ALTER TABLE payment_transactions ADD COLUMN paystack_subscription_code TEXT;
        CREATE TABLE notifications(id TEXT PRIMARY KEY,user_id,type,title,message,link);
        CREATE TABLE reminder_history(id TEXT PRIMARY KEY,user_id,reminder_type,channel,title,message);
        UPDATE users SET subscription_tier_id='tier_pro',subscription_expires_at='2027-01-25T23:51:24.987Z';
        UPDATE payment_transactions SET status='success',settlement_source='webhook',
          settlement_applied_at='2026-12-25 23:51:25', metadata='{}';
      `);
      const send = vi.fn(async () => true);
      const run = () => sendStudentRenewalReminders(db, send, new Date('2027-01-19T00:00:00Z'));
      for (const change of [
        "UPDATE payment_transactions SET metadata='invalid'",
        "UPDATE payment_transactions SET metadata='{\"grantedExpiry\":null}'",
        "UPDATE payment_transactions SET metadata='{\"grantedExpiry\":\"2026-12-01\"}'",
        "UPDATE payment_transactions SET paystack_subscription_code='recurring'",
        "UPDATE payment_transactions SET status='refunded'",
        "UPDATE payment_transactions SET refunded_at=datetime('now')",
        "UPDATE payment_transactions SET billing_cycle='yearly'",
        "UPDATE payment_transactions SET settlement_applied_at='2026-12-24 23:51:25'",
        "UPDATE payment_transactions SET settlement_applied_at=NULL",
        "UPDATE users SET subscription_expires_at='2027-01-25T23:53:24.987Z'",
        "INSERT INTO payment_webhook_receipts(id,event_type,event_key,transaction_reference) VALUES ('r','refund.pending','r','SUB_REF_1')",
      ]) {
        sqlite.exec('SAVEPOINT scenario');
        sqlite.prepare(change).run();
        expect((await run()).notifications).toBe(0);
        sqlite.exec('ROLLBACK TO scenario; RELEASE scenario');
      }
      sqlite.exec(`INSERT INTO payment_transactions(id,user_id,reference,amount,plan_id,plan_type,status,settlement_applied_at)
        VALUES ('later','user_1','later',25,'tier_pro','student','refunded','2026-12-26 00:00:00')`);
      expect((await run()).notifications).toBe(0);
      sqlite.exec("DELETE FROM payment_transactions WHERE id='later'");
      expect(send).not.toHaveBeenCalled();
      expect(await run()).toEqual({ notifications: 1, emails: 1, failed: 0 });
      expect((await run()).emails).toBe(0);
      expect(send).toHaveBeenCalledTimes(1);
      for (const days of [3,1,0]) {
        const now = new Date(Date.parse('2027-01-25T23:51:24.987Z') - days * 86400000);
        expect((await sendStudentRenewalReminders(db,send,now)).emails).toBe(1);
        expect((await sendStudentRenewalReminders(db,send,now)).emails).toBe(0);
      }
      expect(send).toHaveBeenCalledTimes(4);
      expect(sqlite.prepare('SELECT metadata FROM payment_transactions').get()).toEqual({ metadata: '{}' });
    } finally { sqlite.close(); }
  });

  it('sends only the current student grant at 7, 3, 1 and expiry; retries email without duplicating notices', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      sqlite.exec(`
        ALTER TABLE users ADD COLUMN is_demo INTEGER DEFAULT 0;
        ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1;
        ALTER TABLE payment_transactions ADD COLUMN paystack_subscription_code TEXT;
        CREATE TABLE notifications(id TEXT PRIMARY KEY,user_id,type,title,message,link);
        CREATE TABLE reminder_history(id TEXT PRIMARY KEY,user_id,reminder_type,channel,title,message);
      `);
      const { expiresAt } = await settleVerifiedSubscriptionPayment(db,verifiedSuccess,'webhook');
      const send = vi.fn(async (_to: string, _title: string, _html: string, _key: string) => true)
        .mockResolvedValueOnce(false);
      const run = (days: number) => sendStudentRenewalReminders(db, send, new Date(Date.parse(expiresAt!) - days*86400000));
      expect((await run(8)).notifications).toBe(0);
      expect(await run(7)).toEqual({ emails: 0, notifications: 1, failed: 1 });
      expect(await run(6.75)).toEqual({ emails: 1, notifications: 0, failed: 0 });
      expect(send.mock.calls[0][3]).toBe(send.mock.calls[1][3]);
      for (const day of [3,1,0]) {
        expect(await run(day)).toEqual({ emails: 1, notifications: 1, failed: 0 });
        expect((await run(day)).emails).toBe(0);
      }
      expect(send.mock.calls[4][2]).toContain('https://brillaprep.org/pricing');
      expect(sqlite.prepare("SELECT count(*) n FROM notifications WHERE link='/pricing'").get()).toEqual({ n: 4 });
      sqlite.exec("DELETE FROM reminder_history; DELETE FROM notifications; UPDATE subscription_tiers SET user_type='school'");
      expect((await run(1)).notifications).toBe(0);
      sqlite.exec("UPDATE subscription_tiers SET user_type='student'; UPDATE users SET email_verified=0");
      expect(await run(1)).toEqual({ emails: 0, notifications: 1, failed: 0 });
      sqlite.exec("UPDATE users SET email_verified=1; UPDATE payment_transactions SET status='refunded'");
      expect((await run(0)).notifications).toBe(0);
    } finally { sqlite.close(); }
  });

  it('distinguishes all five review categories and excludes archived checkout noise', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      const kinds = async () => (await paymentExceptions(db,0)).items.map(row => row.kind);
      expect(await kinds()).toEqual(['pending']);
      sqlite.exec("UPDATE payment_transactions SET reconciliation_checked_at=datetime('now')");
      expect(await kinds()).toEqual(['verification']);
      sqlite.exec(`UPDATE payment_transactions SET metadata='{"historicalResolution":"expired_unverified"}'`);
      expect(await kinds()).toEqual([]);
      await settleVerifiedSubscriptionPayment(db,verifiedSuccess,'webhook');
      expect(await kinds()).toEqual(['late']);
      sqlite.exec(`INSERT INTO payment_webhook_receipts(id,event_type,event_key,transaction_reference,outcome)
        VALUES('refund','refund.failed','test','SUB_REF_1','review');
        UPDATE payment_transactions SET status='success',settlement_applied_at=datetime('now')`);
      expect((await kinds()).sort()).toEqual(['commission','late','refund']);
      expect((await paymentExceptions(db,20)).items).toHaveLength(0);
    } finally { sqlite.close(); }
  });
  it('releases only explicitly archived attempts and quarantines late success after a replacement', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      sqlite.exec(`UPDATE payment_transactions SET metadata='{"historicalResolution":"expired_unverified"}';
        DELETE FROM user_trials;`);
      const provider = vi.fn(async (_url: string, init: RequestInit) => {
        const { reference } = JSON.parse(String(init.body));
        return Response.json({ status: true, data: { reference, authorization_url: 'https://checkout.paystack.com/test' } });
      });
      vi.stubGlobal('fetch', provider);
      expect((await reconcilePendingSubscriptionPayments(db, 'test')).checked).toBe(0);
      const checkout = await checkoutRequest(db);
      expect((await checkout()).status).toBe(200);
      expect((await checkout()).status).toBe(409);
      expect(provider).toHaveBeenCalledTimes(1);
      const { reference } = sqlite.prepare("SELECT reference FROM payment_transactions WHERE id <> 'tx_1'").get() as { reference: string };
      expect((await settleVerifiedSubscriptionPayment(db, { ...verifiedSuccess, reference }, 'callback')).outcome).toBe('applied');
      const before = sqlite.prepare('SELECT * FROM users').all();
      for (const source of ['callback','webhook','webhook'] as const) {
        expect(await settleVerifiedSubscriptionPayment(db, verifiedSuccess, source)).toEqual({ outcome: 'late_review' });
      }
      expect(sqlite.prepare('SELECT * FROM users').all()).toEqual(before);
      expect(sqlite.prepare("SELECT status, settlement_applied_at FROM payment_transactions WHERE id='tx_1'").get())
        .toEqual({ status: 'pending', settlement_applied_at: null });
      expect(sqlite.prepare("SELECT outcome FROM payment_webhook_receipts WHERE transaction_reference='SUB_REF_1'").all())
        .toEqual([{ outcome: 'late_review' }]);
    } finally { sqlite.close(); }
  });
  it('releases an abandoned checkout after verification without automatically charging again', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      const checkout = await checkoutRequest(db);
      const provider = vi.fn(async () => Response.json({
        status: true, data: { ...verifiedSuccess, status: 'abandoned' },
      }));
      vi.stubGlobal('fetch', provider);
      const response = await checkout();
      expect(response.status).toBe(409);
      expect(await response.text()).toContain('new checkout');
      expect(provider).toHaveBeenCalledTimes(1);
      expect(sqlite.prepare('SELECT status FROM payment_transactions').all()).toEqual([{ status: 'failed' }]);
      expect(await isPremiumUser('user_1', db)).toBe(false);
    } finally { sqlite.close(); }
  });
  const refund = { status: 'processed', amount: '2500', currency: 'GHS', transaction_reference: 'SUB_REF_1' };

  it('reverses the exact grant, Scout earnings and points only once', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      seedScout(sqlite);
      await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'webhook');
      await runPaymentReconciliation(db, 'test');
      const apply = () => recordSubscriptionRefund(db, 'refund.processed', refund);
      expect((await Promise.all([apply(), apply()])).sort()).toEqual(['applied', 'duplicate']);
      expect((await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'callback')).outcome).toBe('refunded');
      expect(await isPremiumUser('user_1', db)).toBe(false);
      expect(sqlite.prepare("SELECT ai_grading_credits FROM users WHERE id='user_1'").get()).toEqual({ ai_grading_credits: 2 });
      expect(sqlite.prepare('SELECT * FROM affiliate_profiles').get()).toMatchObject({
        successful_conversions: 0, available_earnings: 0, total_earnings: 0, pending_earnings: 0,
      });
      expect(sqlite.prepare('SELECT status FROM affiliate_commissions').get()).toEqual({ status: 'cancelled' });
      expect(sqlite.prepare('SELECT SUM(points) AS net FROM points_ledger').get()).toEqual({ net: 0 });
      expect(sqlite.prepare('SELECT SUM(points) AS net FROM house_points').get()).toEqual({ net: 0 });
    } finally { sqlite.close(); }
  });

  it('does not revoke a later grant or automatically claw back paid commissions', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      seedScout(sqlite);
      await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'webhook');
      await runPaymentReconciliation(db, 'test');
      sqlite.exec(`UPDATE users SET subscription_expires_at='2099-01-01' WHERE id='user_1';
        UPDATE affiliate_commissions SET status='paid'`);
      expect(await recordSubscriptionRefund(db, 'refund.processed', refund)).toBe('review');
      expect(await isPremiumUser('user_1', db)).toBe(true);
      expect(sqlite.prepare('SELECT status FROM affiliate_commissions').get()).toEqual({ status: 'paid' });
    } finally { sqlite.close(); }
  });

  it('records partial and failed refunds without revoking access', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'webhook');
      expect(await recordSubscriptionRefund(db, 'refund.processed', { ...refund, amount: '100' })).toBe('review');
      expect(await recordSubscriptionRefund(db, 'refund.failed', { ...refund, status: 'failed' })).toBe('review');
      expect(await isPremiumUser('user_1', db)).toBe(true);
      expect(sqlite.prepare('SELECT status FROM payment_transactions').get()).toEqual({ status: 'success' });
    } finally { sqlite.close(); }
  });

  it('prevents a late success from granting access after a full refund', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      expect(await recordSubscriptionRefund(db, 'refund.processed', refund)).toBe('applied');
      expect((await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'webhook')).outcome).toBe('refunded');
      expect(await isPremiumUser('user_1', db)).toBe(false);
    } finally { sqlite.close(); }
  });
  it('credits a Scout once across overlapping repairs, replay and a second paid period', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      seedScout(sqlite);
      await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'webhook');
      await Promise.all([runPaymentReconciliation(db, 'test'), runPaymentReconciliation(db, 'test')]);
      await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'callback');
      sqlite.exec(`UPDATE users SET subscription_expires_at=datetime('now','-1 day') WHERE id='user_1';
        INSERT INTO payment_transactions(id,user_id,reference,amount,plan_id,plan_type,billing_cycle)
        VALUES ('tx_2','user_1','SUB_REF_2',25,'tier_pro','student','monthly')`);
      await settleVerifiedSubscriptionPayment(db, { ...verifiedSuccess, reference: 'SUB_REF_2' }, 'webhook');
      await runPaymentReconciliation(db, 'test');
      expect(sqlite.prepare('SELECT transaction_id, amount, status FROM affiliate_commissions').all())
        .toEqual([{ transaction_id: 'tx_1', amount: 6.25, status: 'approved' }]);
      expect(sqlite.prepare('SELECT * FROM affiliate_profiles').get()).toMatchObject({
        successful_conversions: 1, available_earnings: 6.25, total_earnings: 6.25, pending_earnings: 0,
      });
      expect(sqlite.prepare("SELECT xp_points FROM users WHERE id='scout'").get()).toEqual({ xp_points: 500 });
      expect(sqlite.prepare('SELECT points FROM points_ledger').all()).toEqual([{ points: 500 }]);
      expect(sqlite.prepare('SELECT points FROM house_points').all()).toEqual([{ points: 500 }]);
    } finally { sqlite.close(); }
  });
  it('blocks active subscriptions, allows expired renewal once across concurrent requests and restores access', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      sqlite.exec(`DELETE FROM payment_transactions; DELETE FROM user_trials;
        UPDATE users SET subscription_tier_id='tier_pro', subscription_expires_at=datetime('now','+1 day')`);
      const checkout = await checkoutRequest(db);
      const provider = vi.fn(async (_url: string, init: RequestInit) => {
        const { reference } = JSON.parse(String(init.body));
        return Response.json({ status: true, data: { reference, authorization_url: 'https://checkout.paystack.com/test' } });
      });
      vi.stubGlobal('fetch', provider);
      expect((await checkout()).status).toBe(409);
      expect(provider).not.toHaveBeenCalled();
      sqlite.exec("UPDATE users SET subscription_expires_at=datetime('now','-1 day')");
      expect(await isPremiumUser('user_1', db)).toBe(false);
      const attempts = await Promise.all([checkout(), checkout()]);
      expect(attempts.map(r => r.status).sort()).toEqual([200, 409]);
      expect(provider).toHaveBeenCalledTimes(1);
      const { reference } = sqlite.prepare('SELECT reference FROM payment_transactions').get() as { reference: string };
      await settleVerifiedSubscriptionPayment(db, { ...verifiedSuccess, reference }, 'webhook');
      expect(await isPremiumUser('user_1', db)).toBe(true);
      expect((await checkout()).status).toBe(409);
    } finally { sqlite.close(); }
  });

  it('clamps January 31 renewals to February instead of spilling into March', async () => {
    const { db, sqlite } = createPaymentDb();
    try {
      vi.useFakeTimers().setSystemTime(new Date('2027-01-31T12:00:00Z'));
      const result = await settleVerifiedSubscriptionPayment(db, verifiedSuccess, 'callback');
      expect(result.expiresAt).toBe('2027-02-28T12:00:00.000Z');
    } finally { sqlite.close(); }
  });
  it('persists only a sanitized provider summary', () => {
    const summary = sanitizeProviderTransaction(verifiedSuccess);
    expect(summary).toEqual({
      reference: 'SUB_REF_1',
      status: 'success',
      amount: 2500,
      currency: 'GHS',
    });
    expect(JSON.stringify(summary)).not.toContain('private@example.com');
    expect(JSON.stringify(summary)).not.toContain('4081');
  });

  it('applies subscription credits once under concurrent callback and webhook settlement', async () => {
    const state = createPaymentDb();
    try {
      const [callback, webhook] = await Promise.all([
        settleVerifiedSubscriptionPayment(state.db, verifiedSuccess, 'callback'),
        settleVerifiedSubscriptionPayment(state.db, verifiedSuccess, 'webhook'),
      ]);

      expect([callback.outcome, webhook.outcome].sort()).toEqual(['already_applied', 'applied']);
      expect(state.sqlite.prepare(`
        SELECT pt.status, ai_grading_credits, settlement_applied_at
        FROM payment_transactions pt
        JOIN users u ON u.id = pt.user_id
        WHERE pt.id = 'tx_1'
      `).get()).toMatchObject({
        status: 'success',
        ai_grading_credits: 12,
      });
      expect(state.sqlite.prepare(`
        SELECT COUNT(*) AS count FROM payment_webhook_receipts
        WHERE event_key = 'charge.success:SUB_REF_1'
      `).get()).toEqual({ count: 1 });
    } finally {
      state.sqlite.close();
    }
  });

  it('fails closed on amount mismatch without granting credits', async () => {
    const state = createPaymentDb();
    try {
      const result = await settleVerifiedSubscriptionPayment(
        state.db,
        { ...verifiedSuccess, amount: 5000 },
        'callback',
      );
      expect(result.outcome).toBe('mismatch');
      expect(state.sqlite.prepare(`SELECT status FROM payment_transactions WHERE id = 'tx_1'`).get())
        .toEqual({ status: 'failed' });
      expect(state.sqlite.prepare(`SELECT ai_grading_credits FROM users WHERE id = 'user_1'`).get())
        .toEqual({ ai_grading_credits: 2 });
    } finally {
      state.sqlite.close();
    }
  });

  it('reconciles provider success and leaves non-terminal provider states pending', async () => {
    const state = createPaymentDb();
    try {
      state.sqlite.prepare(`
        INSERT INTO payment_transactions (
          id, user_id, reference, amount, currency, plan_id, plan_type,
          billing_cycle, status, created_at
        ) VALUES (
          'tx_2', 'user_1', 'SUB_REF_2', 25, 'GHS', 'tier_pro', 'student',
          'monthly', 'pending', datetime('now', '-2 hours')
        )
      `).run();

      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
        const reference = String(input).split('/').pop();
        const status = reference === 'SUB_REF_1' ? 'success' : 'ongoing';
        return new Response(JSON.stringify({
          status: true,
          data: { ...verifiedSuccess, reference, status },
        }));
      }));

      const result = await reconcilePendingSubscriptionPayments(
        state.db,
        'sk_test_reconcile',
        25,
      );

      expect(result).toMatchObject({ checked: 2, settled: 1, failed: 0, stillPending: 1 });
      expect(state.sqlite.prepare(`SELECT status FROM payment_transactions WHERE id = 'tx_2'`).get())
        .toEqual({ status: 'pending' });
    } finally {
      state.sqlite.close();
    }
  });
  it('marks only provider-confirmed terminal states failed', async () => {
    const state = createPaymentDb();
    try {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
        status: true,
        data: { ...verifiedSuccess, status: 'failed' },
      }))));
      const result = await reconcilePendingSubscriptionPayments(state.db, 'sk_test_reconcile');
      expect(result).toMatchObject({ checked: 1, settled: 0, failed: 1, providerErrors: 0 });
      expect(state.sqlite.prepare("SELECT status FROM payment_transactions WHERE id = 'tx_1'").get())
        .toEqual({ status: 'failed' });
    } finally {
      state.sqlite.close();
    }
  });

  it('keeps a payment pending when provider verification is unavailable', async () => {
    const state = createPaymentDb();
    try {
      vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
      const result = await reconcilePendingSubscriptionPayments(state.db, 'sk_test_reconcile');
      expect(result).toMatchObject({ checked: 1, failed: 0, providerErrors: 1 });
      expect(state.sqlite.prepare("SELECT status FROM payment_transactions WHERE id = 'tx_1'").get())
        .toEqual({ status: 'pending' });
    } finally {
      state.sqlite.close();
    }
  });


});

describe('student prepayment and pickup',()=>{
  it.each(Array.from({length:12},(_,i)=>i+1))('settles %i months once and issues only qualifying tickets', async months=>{
    const {sqlite,db}=growthFixture();
    sqlite.exec(`UPDATE subscription_tiers SET price_monthly=50 WHERE id='tier_student_monthly';
      INSERT INTO subscription_tiers(id,ai_grading_quota,price_yearly,price_monthly) VALUES('tier_student_yearly',-1,480,NULL);
      INSERT INTO users(id,role) VALUES('staff','admin');`);
    const env={DB:db,JWT_SECRET:'local-only',PAYSTACK_SECRET_KEY:'sk_test_mock',PAYSTACK_WEBHOOK_SECRET:'sk_test_mock',APP_URL:'https://example.org'};
    const headers=async(userId:string)=>({Authorization:'Bearer '+await sign({userId},env.JWT_SECRET,'HS256')});
    const annual=months===12;
    const quotedPesewas=annual?48000:5000*months;
    vi.stubGlobal('fetch', vi.fn(async (_,options)=>{
      const {reference,amount}=JSON.parse(options.body);
      expect(amount).toBe(quotedPesewas);
      return Response.json({status:true,data:{reference,authorization_url:'https://checkout.paystack.com/mock',access_code:'mock'}});
    }));
    const start=await paymentsApp.request('/initialize',{method:'POST',headers:await headers('learner'),
      body:JSON.stringify({planId:annual?'tier_student_yearly':'tier_student_monthly',quotedPesewas,
        billingCycle:annual?'yearly':months===1?'monthly':'prepaid',months:annual||months===1?undefined:months})},env);
    expect(start.status).toBe(200);
    const {data:{reference}}=await start.json() as {data:{reference:string}};
    const tickets=async(user='learner')=>(await (await subscriptionsApp.request('/calculators',{headers:await headers(user)},env)).json() as {data:{id:string}[]}).data;
    expect(await tickets()).toEqual([]);
    const verify=()=>settleVerifiedSubscriptionPayment(db,{...verifiedSuccess,reference,amount:quotedPesewas},'webhook');
    const now=new Date();
    expect((await verify()).outcome).toBe('applied');
    await verify();
    const student=sqlite.prepare("SELECT * FROM users WHERE id='learner'").get() as {subscription_expires_at:string,ai_grading_credits:number};
    const end=new Date(student.subscription_expires_at);
    expect((end.getUTCFullYear()-now.getUTCFullYear())*12+end.getUTCMonth()-now.getUTCMonth()).toBe(months);
    expect(student.ai_grading_credits).toBe(annual?-1:months*10);
    const gifts=await tickets();
    expect(gifts).toHaveLength(months>=5?1:0);
    expect(await tickets('user_1')).toEqual([]);
    if(gifts.length){
      const collect=async(user:string)=>subscriptionsApp.request('/calculators/collect',{method:'POST',headers:await headers(user),body:JSON.stringify({id:gifts[0].id})},env);
      expect((await collect('learner')).status).toBe(403);
      if(months===6){
        sqlite.prepare("UPDATE payment_transactions SET status='refunded' WHERE reference=?").run(reference);
        expect(await tickets()).toEqual([]);
      }else expect((await collect('staff')).status).toBe(200);
      expect((await collect('staff')).status).toBe(409);
    }
    sqlite.close();
  });
});
