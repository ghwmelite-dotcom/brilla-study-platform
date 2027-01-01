import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { dispatchPartnerAlert, retryPartnerAlerts } from '../partner-owner-alerts';
import { sign } from 'hono/jwt';
import hub from '../partner-hub';

afterEach(() => vi.unstubAllGlobals());

function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY, name, email, role, email_verified, status, is_active, session_version,
    subscription_tier_id TEXT DEFAULT 'tier_free', subscription_expires_at,trial_expires_at,ai_grading_credits,updated_at);
    INSERT INTO users(id,name,email,role,email_verified,status,is_active,session_version)
      VALUES ('u','Akua Mensah','private@example.org','student',1,'approved',1,0);
    CREATE TABLE affiliate_profiles(id,user_id,is_active);
    INSERT INTO affiliate_profiles VALUES('a','u',1);
    CREATE TABLE subscription_tiers(id,is_active,ai_grading_quota);
    INSERT INTO subscription_tiers VALUES ('tier_student_monthly',1,30);
    CREATE TABLE studio_telegram(singleton,chat_id,enabled,confirmed);
    INSERT INTO studio_telegram VALUES(1,'123',1,1);`);
  for (const migration of ['656_partner_hub','658_partner_owner_alerts','658_partner_owner_alerts']) {
    db.exec(readFileSync('database/migrations/'+migration+'.sql','utf8'));
  }
  const prepare = (sql:string,args:SQLInputValue[]=[]) => ({
    bind:(...values:SQLInputValue[]):unknown=>prepare(sql,values),
    first:()=>db.prepare(sql).get(...args),
    all:()=>({results:db.prepare(sql).all(...args)}),
    run:()=>({meta:db.prepare(sql).run(...args)}),
  });
  const env = { DB:{prepare} as unknown as D1Database, ENVIRONMENT:'production',
    JWT_SECRET:'local-private-test-only-secret', TELEGRAM_BOT_TOKEN:'dummy', STUDIO_TELEGRAM_HANDLE:'owner_test' };
  const chat = { id:123, type:'private', username:'OWNER_TEST' };
  const messages: string[] = [];
  const api = vi.fn(async (url:string,init:RequestInit) => {
    if (url.endsWith('/getChat')) return Response.json({ok:true,result:chat});
    messages.push(String(init.body));
    return Response.json({ok:true,result:{message_id:9,chat}});
  });
  vi.stubGlobal('fetch',api);
  const register = () => db.exec("INSERT INTO partner_entries VALUES('u','official')");
  const sent = () => db.prepare('SELECT COUNT(*) AS n FROM partner_owner_alerts WHERE delivered_at IS NOT NULL').get()?.n;
  return {db,env,api,chat,messages,register,sent};
}

it('delivers four distinct milestones, never a student enrolment, admin action or failed repeat',async()=>{
  const {db,env,messages,register,sent} = fixture();
  await retryPartnerAlerts(env);
  expect(messages).toHaveLength(0);
  register();
  const scheduled:Promise<void>[]=[];
  await dispatchPartnerAlert(env,'registered','u',task=>scheduled.push(task));
  await Promise.all(scheduled);
  db.exec(`INSERT INTO partner_pilots(id,email,creator,channel,state,created_at,issuer)
    VALUES('p','private@example.org','Signing Identity','private channel','offered',CURRENT_TIMESTAMP,'staff')`);
  const token=await sign({userId:'u',role:'student'},env.JWT_SECRET);
  async function post(action:string,status=200){
    const res=await hub.request('/me',{headers:{Authorization:'Bearer '+token},method:'POST',
      body:JSON.stringify({action,id:'p',start:'2099-01-01',consent:true,signature:'Signing Identity'})},env);
    expect(res.status).toBe(status);
  }
  await post('claim');
  await post('claim',400);
  await post('start');
  db.exec("UPDATE partner_pilots SET start_day='2099-01-01',terms='Private contract'");
  await post('sign');
  await post('sign',400);
  expect(sent()).toBe(4);
  await retryPartnerAlerts(env);
  expect(messages).toHaveLength(4);
  expect(messages[0]).toContain('Official partner registered');
  expect(messages[1]).toContain('Invitation claimed');
  expect(messages[2]).toContain('Access ends');
  expect(messages[3]).toContain('before countersigning');
  for (const body of messages) {
    expect(body).toContain('Akua Mensah');
    expect(body).toContain('Accra');
    expect(body).not.toMatch(/private|Signing Identity|example.org/i);
    expect(JSON.parse(body)).toMatchObject({chat_id:'123',protect_content:true,
      reply_markup:{inline_keyboard:[[{url:'https://brillaprep.org/admin/affiliates'}]]}});
  }
  db.close();
});

it('retries failures, redacts unsafe account names and serializes concurrent claims',async()=>{
  const {db,env,api,register,chat,messages,sent}=fixture();
  db.exec("UPDATE users SET name='Contact 0201234567 or example@site.com'");
  register();
  api.mockResolvedValueOnce(Response.json({ok:true,result:chat}))
     .mockResolvedValueOnce(Response.json({ok:false},{status:429}));
  await Promise.all([retryPartnerAlerts(env),retryPartnerAlerts(env)]);
  expect(api).toHaveBeenCalledTimes(2);
  expect(sent()).toBe(0);
  db.exec('UPDATE partner_owner_alerts SET retry_at=0');
  await Promise.all([retryPartnerAlerts(env),retryPartnerAlerts(env)]);
  expect(sent()).toBe(1);
  expect(messages).toHaveLength(1);
  expect(messages[0]).not.toMatch(/0201234567|site.com/);
  db.close();
});

it('ignores nonproduction, paused pairings, groups, wrong chat IDs and changed handles',async()=>{
  const {db,env,api,register,chat,messages,sent}=fixture();
  register();
  await retryPartnerAlerts({...env,ENVIRONMENT:'staging'});
  db.exec('UPDATE studio_telegram SET confirmed=0');
  await retryPartnerAlerts(env);
  expect(api).not.toHaveBeenCalled();
  db.exec('UPDATE studio_telegram SET confirmed=1');
  for(const mismatch of [{type:'group'},{id:555},{username:'another'}]){
    db.exec('UPDATE partner_owner_alerts SET retry_at=0');
    api.mockResolvedValueOnce(Response.json({ok:true,result:{...chat,...mismatch}}));
    await retryPartnerAlerts(env);
  }
  expect(api).toHaveBeenCalledTimes(3);
  expect(messages).toHaveLength(0);
  expect(sent()).toBe(0);
  db.close();
});

it('labels a single diagnostic and never accepts a receipt for another chat',async()=>{
  const {db,env,api,chat,sent}=fixture();
  db.exec("INSERT INTO partner_owner_alerts(kind,source_id) VALUES('test','test-1')");
  api.mockResolvedValueOnce(Response.json({ok:true,result:chat}))
    .mockResolvedValueOnce(Response.json({ok:true,result:{message_id:1,chat:{...chat,id:2}}}));
  await retryPartnerAlerts(env);
  db.exec('UPDATE partner_owner_alerts SET retry_at=0');
  await retryPartnerAlerts(env);
  expect(api).toHaveBeenCalledTimes(2);
  expect(String(api.mock.calls[1][1].body)).toContain('TEST · Brilla Prep Partner Hub');
  expect(sent()).toBe(0);
  db.close();
});

it('only queues committed registrations and identifies independent affiliates',async()=>{
  const {db,env,messages,register}=fixture();
  db.exec('BEGIN');
  register();
  db.exec('ROLLBACK');
  await retryPartnerAlerts(env);
  expect(messages).toHaveLength(0);
  db.exec("INSERT INTO partner_entries VALUES('u','independent')");
  await retryPartnerAlerts(env);
  expect(messages[0]).toContain('Independent affiliate registered');
  db.close();
});
