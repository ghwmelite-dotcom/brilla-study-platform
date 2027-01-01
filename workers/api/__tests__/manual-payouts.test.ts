// @vitest-environment node
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { sign } from 'hono/jwt';
import { alertPayout, decidePayout, reservePayout, retryPayoutAlerts } from '../manual-payouts';
import worker from '../index';
import { paymentsApp } from '../payments';

afterEach(()=>vi.unstubAllGlobals());
const input = () => ({amount:100,provider:'mtn',ending:'1234',requestId:crypto.randomUUID()});
function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users(id,role,status,is_active,session_version);
    INSERT INTO users VALUES ('owner','student','approved',1,0);
    CREATE TABLE affiliate_profiles(id TEXT PRIMARY KEY,user_id,is_active,available_earnings,mobile_money_number,mobile_money_provider,last_payout_at);
    INSERT INTO affiliate_profiles VALUES ('a','owner',1,320.25,'0240001234','mtn',NULL);
    CREATE TABLE studio_telegram(singleton,chat_id,enabled,confirmed);
    INSERT INTO studio_telegram VALUES(1,'123',1,1);
  `);
  db.exec(readFileSync('database/schema.sql','utf8').match(/CREATE TABLE IF NOT EXISTS affiliate_payouts [^;]+;/)![0]);
  db.exec(readFileSync('database/migrations/655_manual_payout_reviews.sql','utf8'));
  const prepare = (sql:string,args:SQLInputValue[]=[]) => ({
    bind:(...values:SQLInputValue[]):unknown=>prepare(sql,values),
    first:()=>db.prepare(sql).get(...args),
    all:()=>({results:db.prepare(sql).all(...args)}),
    run:()=>({meta:db.prepare(sql).run(...args)})
  });
  const DB={prepare,batch:(statements:Array<{run:()=>unknown}>)=>{
    db.exec('BEGIN');
    try {const rows=statements.map(s=>s.run());db.exec('COMMIT');return rows;}
    catch (e) {db.exec('ROLLBACK');throw e;}
  }} as unknown as D1Database;
  const env={DB,JWT_SECRET:'synthetic-manual-only',ENVIRONMENT:'production',TELEGRAM_BOT_TOKEN:'test',STUDIO_TELEGRAM_HANDLE:'owner_test'};
  const chat={id:123,type:'private',username:'owner_test'};
  const api=vi.fn(async(url:string,_init:RequestInit)=>Response.json({ok:true,result:url.endsWith('/getChat')?chat:{message_id:5,chat}}));
  vi.stubGlobal('fetch',api);
  return {DB,env,db,api,chat,balance:()=>db.prepare('SELECT available_earnings AS amount FROM affiliate_profiles').get()?.amount};
}

it('protects the request route and immediately sends a private alert without calling Paystack', async()=>{
  const {env,api,balance,db}=setup();
  const route='/payout/request';
  const token=await sign({userId:'owner',role:'student',exp:Math.floor(Date.now()/1000)+300},env.JWT_SECRET);
  const request={method:'POST',body:JSON.stringify(input())};
  expect((await paymentsApp.request(route,request,env)).status).toBe(401);
  const res=await paymentsApp.request(route,{...request,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}},env);
  expect(res.status).toBe(202);
  expect(balance()).toBe(220.25);
  expect(api.mock.calls.map(([url])=>url.split('/').pop())).toEqual(['getChat','sendMessage']);
  const message=JSON.parse(String(api.mock.calls[1][1].body));
  expect(message.chat_id).toBe('123');
  expect(message.text).toContain('GH₵100.00');
  expect(message.text).not.toContain('0240001234');
  expect(message.reply_markup.inline_keyboard[0][0].url).toContain('/admin/affiliates?tab=payouts');
  expect(db.prepare('SELECT alerted_at FROM manual_payout_reviews').get()?.alerted_at).toBeTruthy();
  await retryPayoutAlerts(env);
  expect(api).toHaveBeenCalledTimes(2);
});

it('reserves once, protects old requests and restores exactly once on decline',async()=>{
  const {DB,balance,db}=setup();
  const first=input();
  for (const amount of [99.99,100.001,10001,NaN]) expect(await reservePayout(DB,'owner',{...first,amount})).toBe('invalid');
  expect(await reservePayout(DB,'owner',{...first,amount:350})).toBe('unavailable');
  expect(await reservePayout(DB,'other',first)).toBe('unavailable');
  expect(await reservePayout(DB,'owner',{...first,ending:'8888'})).toBe('unavailable');
  const id=await reservePayout(DB,'owner',first);
  expect(await reservePayout(DB,'owner',input())).toBe('unavailable');
  expect(balance()).toBe(220.25);
  const decline={action:'decline',confirmed:true};
  expect(await decidePayout(DB,id,'admin',decline)).toBe('recorded');
  expect(await decidePayout(DB,id,'admin',decline)).toBe('conflict');
  expect(await reservePayout(DB,'owner',first)).toBe('unavailable');
  expect(balance()).toBe(320.25);
  expect(db.prepare('SELECT status FROM affiliate_payouts').get()?.status).toBe('failed');
});

it('requires a unique external receipt and never debits again when recording payment',async()=>{
  const {DB,balance,api}=setup();
  const id=await reservePayout(DB,'owner',input());
  const payment={action:'paid',confirmed:true,receipt:'MTN123456'};
  expect(await decidePayout(DB,id,'admin',{...payment,confirmed:false})).toBe('invalid');
  expect(await decidePayout(DB,id,'admin',payment)).toBe('recorded');
  expect(await decidePayout(DB,id,'admin',{action:'decline',confirmed:true})).toBe('conflict');
  const next=await reservePayout(DB,'owner',input());
  expect(await decidePayout(DB,next,'admin',payment)).toBe('conflict');
  expect(balance()).toBe(120.25);
  expect(api).not.toHaveBeenCalled();
});

it('queues a retry after failed delivery, checks chat identity and leases duplicate attempts',async()=>{
  const {DB,env,db,api,chat,balance}=setup();
  const id=await reservePayout(DB,'owner',input());
  api.mockResolvedValueOnce(Response.json({ok:true,result:{...chat,type:'group'}}));
  expect(await alertPayout(env,id)).toBe(false);
  expect(api).toHaveBeenCalledTimes(1);
  db.exec('UPDATE manual_payout_reviews SET retry_at=0');
  api.mockResolvedValueOnce(Response.json({ok:true,result:chat})).mockResolvedValueOnce(Response.json({ok:false}));
  await retryPayoutAlerts(env);
  expect(db.prepare('SELECT alerted_at FROM manual_payout_reviews').get()?.alerted_at).toBeNull();
  db.exec('UPDATE manual_payout_reviews SET retry_at=0');
  await Promise.all([retryPayoutAlerts(env),retryPayoutAlerts(env)]);
  expect(api).toHaveBeenCalledTimes(5);
  expect(balance()).toBe(220.25);
  expect(db.prepare('SELECT alerted_at FROM manual_payout_reviews').get()?.alerted_at).toBeTruthy();
});

it('rolls back the reservation when the alert record cannot be persisted',async()=>{
  const {DB,db,balance}=setup();
  db.exec("CREATE TRIGGER broken BEFORE INSERT ON manual_payout_reviews BEGIN SELECT RAISE(ABORT,'test'); END;");
  await expect(reservePayout(DB,'owner',input())).rejects.toThrow();
  expect(balance()).toBe(320.25);
  expect(db.prepare('SELECT count(*) AS n FROM affiliate_payouts').get()?.n).toBe(0);
});

it('lets only an approved administrator record manual settlement via the dashboard route',async()=>{
  const {env,db,balance}=setup();
  db.exec("ALTER TABLE users ADD COLUMN name TEXT; ALTER TABLE users ADD COLUMN email TEXT; INSERT INTO users(id,role,status,is_active,session_version) VALUES ('admin','admin','approved',1,0);");
  const id=await reservePayout(env.DB,'owner',input());
  const send=async (userId:string,review=true)=>{
    const token=await sign({userId,role:userId==='admin'?'admin':'student',exp:Math.floor(Date.now()/1000)+300},env.JWT_SECRET);
    const req=new Request('https://test/api/admin/affiliates/payouts'+(review?'/'+id+'/decision':''),{
      method:review?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:review?JSON.stringify({action:'paid',receipt:'123456789',confirmed:true}):undefined});
    return worker.fetch(req,env);
  };
  expect((await send('owner')).status).toBe(403);
  const list=await send('admin',false);
  expect(await list.json()).toMatchObject({success:true,data:[{id,manual:true,amount:100}]});
  expect((await send('admin')).status).toBe(200);
  expect((await send('admin')).status).toBe(409);
  expect(balance()).toBe(220.25);
});
