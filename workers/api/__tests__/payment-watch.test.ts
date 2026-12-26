import { expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import worker, { type Env } from '../index';
import { runPaymentWatch } from '../payment-watch';

function fixture() {
  const sql = new Database(':memory:');
  sql.exec(`
    CREATE TABLE users(id,role,subscription_expires_at,trial_expires_at,subscription_tier_id);
    CREATE TABLE payment_transactions(id,user_id,reference,status,plan_id,plan_type,metadata,
      amount,currency,created_at,verified_at,settlement_applied_at,affiliate_processed_at,
      reconciliation_checked_at,paystack_response,paystack_subscription_code,refunded_at);
    CREATE TABLE payment_webhook_receipts(event_type,processed_at,transaction_reference,outcome);
    CREATE TABLE affiliate_commissions(id,transaction_id,status,effects_applied_at,amount,created_at);
    CREATE TABLE affiliate_payouts(status,requested_at,amount);
    CREATE TABLE reminder_history(id,user_id);
    INSERT INTO users VALUES (1,'student','2027-01-25T23:51:24.987Z',NULL,'monthly');
    INSERT INTO payment_transactions(id,user_id,reference,status,metadata,amount,currency,settlement_applied_at,affiliate_processed_at)
      VALUES (1,1,'private','success','{"oneOffLiveTest":true}',1,'GHS','2026-12-25 23:51:25','ok');
    INSERT INTO payment_transactions(reference,status,metadata,created_at)
      VALUES ('old','pending','{"historicalResolution":"expired_unverified"}','2020-01-01');
    INSERT INTO payment_webhook_receipts VALUES ('charge.success','2026-12-25','private','applied');
  `);
  let saved: string | undefined;
  const kv = {get:async()=>saved && JSON.parse(saved), put:async (_k:string,v:string)=>{saved=v;}} as unknown as KVNamespace;
  const db = {prepare(q:string) {
    const stmt = sql.prepare(q);
    expect(stmt.readonly).toBe(true);
    let params: Record<string,unknown> = {};
    return {
      bind(...values:unknown[]) { params=Object.fromEntries(values.map((v,i)=>[String(i+1),v])); return this; },
      all:()=>({results:stmt.all(params)}), first:()=>stmt.get(params),
    };
  }} as unknown as D1Database;
  const send=vi.fn(async (_subject:string,_text:string,_key:string)=>true);
  return {sql,db,kv,send,run:(iso:string)=>runPaymentWatch(db,kv,Date.parse(iso),send)};
}

it('runs the production watch schedule without touching checkout, cleanup or reconciliation',async()=>{
  const {sql,db,kv,run,send}=fixture();
  await run('2026-12-26T08:00Z');
  expect(send.mock.calls[0][1]).toContain('archived');
  expect(send.mock.calls[0][1]).not.toContain('private');
  await worker.scheduled({cron:'*/5 * * * *',scheduledTime:Date.parse('2026-12-26T08:05Z')} as ScheduledEvent,
    {DB:db,PAYMENT_WATCH:kv,ENVIRONMENT:'production',RESEND_API_KEY:'dummy',NOTIFICATION_EMAILS:'brillaprepgh@gmail.com'} as Env,
    {waitUntil:()=>{throw Error('unexpected work')}} as unknown as ExecutionContext);
  sql.exec("INSERT INTO affiliate_commissions(id,transaction_id) VALUES (1,1),(2,1)");
  await run('2026-12-26T08:10Z');
  await run('2026-12-26T08:15Z');
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1][1]).toContain('duplicate_commission');
  sql.close();
});
it('checks all reminder stages and stops the test review after February 2',async()=>{
  const {sql,run,send}=fixture();
  await run('2027-01-26T00:15Z');
  expect(send.mock.calls.at(-1)?.[1]).toContain('7d: missing after window');
  expect(send.mock.calls.at(-1)?.[1]).toContain('Access: expired');
  await run('2027-02-02T08:00Z');
  expect(send.mock.calls.at(-1)?.[1]).toContain('Final check');
  sql.exec('DROP TABLE reminder_history');
  await run('2027-02-03T08:00Z');
  expect(send.mock.calls.at(-1)?.[1]).not.toContain('Test lifecycle');
  sql.close();
});
it('raises a gap instead of reporting healthy when a query fails',async()=>{
  const {sql,run,send}=fixture();
  sql.close();
  await expect(run('2026-12-26T08:00Z')).rejects.toThrow('incomplete');
  expect(send.mock.calls[0][0]).toContain('Monitoring gap');
});
