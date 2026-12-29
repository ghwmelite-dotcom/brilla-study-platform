import { createHmac } from 'node:crypto';
import {daily} from '../shared/community-daily.ts';
// Ephemeral Workers runtime. No .env, external services, crons or live bindings.
import { Miniflare, convertV4MiniflareOptions, Response as LocalResponse } from 'miniflare';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { sign } from 'hono/jwt';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const secret = randomUUID();
let testMessages = 0;
const result = await build({
  stdin: {
    contents:
      "import worker from './workers/api/index';import {chatApp} from './workers/api/chat';import {Hono} from 'hono';const app=new Hono();app.get('/favicon.ico',c=>c.body(null,204));app.get('/client/:user',c=>c.html('<!doctype html><meta charset=utf-8><main></main>'));app.all('/api/*',c=>worker.fetch(c.req.raw,c.env,c.executionCtx));app.route('/',chatApp);export default app; export {CommunityLive} from './workers/api/community-live'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  external: ['cloudflare:workers'],
  format: 'esm',
  write: false,
});
const mf = new Miniflare(
  convertV4MiniflareOptions({
    host: '127.0.0.1',
    port: 0,
    d1Persist: false,
    r2Persist: false,
    durableObjectsPersist: false,
    workers: [
      {
        name: 'chat',
        modules: true,
        script: result.outputFiles[0].text,
        compatibilityDate: '2026-05-12',
        bindings: { JWT_SECRET: secret, MINUTE_TEST_STUDENT_ID:'three', P17_ENABLED:'true',TELEGRAM_STUDY_ENABLED:'true',TELEGRAM_BOT_TOKEN:secret,TELEGRAM_WEBHOOK_SECRET:secret, COUNSELOR_BRIE_ENABLED: 'true' },
        d1Databases: ['DB'],
        r2Buckets: ['COMMUNITY_FILES'],
        durableObjects: { COMMUNITY_LIVE: { className: 'CommunityLive', useSQLite: true } },
        outboundService: async req => {
          if(req.url.endsWith('/sendMessage')){
            const payload=await req.json();
            if(payload.text?.includes('Test reminder')){
              assert.equal(payload.chat_id,'1003');
              testMessages++;
              return new LocalResponse(JSON.stringify({ok:true,result:{message_id:1,chat:{type:'private',id:1003}}}));
            }
          }
          return new LocalResponse(JSON.stringify({ok:true}));
        },
      },
    ],
  }),
);
try {
  const db = await mf.getD1Database('DB');
  const schema = readFileSync('database/schema.sql', 'utf8').replaceAll('\r', '');
  const statements = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \([^]*?\n\);/g)].map((m) =>
    m[0].replace(/--.*/g, '').replace(/\s+/g, ' '),
  );
  await db.batch(statements.map((sql) => db.prepare(sql)));
  await db.prepare('CREATE UNIQUE INDEX idx_rate_limits_bucket_unique ON rate_limits(identifier,endpoint,window_start)').run();
  const apply = async (name) => {
    const migration = readFileSync('database/migrations/' + name + '.sql', 'utf8')
      .replace(/--.*/g, '')
      .replace(/\s+/g, ' ');
    for (const sql of migration.split(';').filter((v) => v.trim())) await db.prepare(sql).run();
  };
  for (const [file, stop] of [
    ['643_academic_studio', 'CREATE TABLE studio_events'],
    ['637_practice_question_versions', 'INSERT INTO practice_question_versions'],
  ]) {
    const prefix = readFileSync('database/migrations/' + file + '.sql', 'utf8')
      .split(stop)[0]
      .replace(/--.*/g, '')
      .replace(/\s+/g, ' ');
    for (const sql of prefix.split(';').filter((x) => x.trim())) await db.prepare(sql).run();
  }
  await apply('644_community');
  await apply('645_study_minute');
  await db.prepare("INSERT INTO houses(id,name,color) VALUES('house_blue','Blue House','blue')").run();
  await db.prepare("INSERT INTO users(id,name,email,status,house,xp_points,subscription_tier_id) VALUES('legacy','L','l@example.invalid','approved','Blue House',100,NULL),('fresh','F','f@example.invalid','approved','Blue House',0,NULL)").run();
  await apply('646_canonical_house_ids');
  const readCredit=async id=>db.prepare(`SELECT house,xp_points,(SELECT count(*) FROM points_ledger WHERE user_id=users.id) credits,
    (SELECT count(*) FROM telegram_links WHERE user_id=users.id) links,(SELECT count(*) FROM house_points WHERE user_id=users.id) bonuses FROM users WHERE id=?`).bind(id).first();
  await db.prepare("INSERT INTO points_ledger(id,user_id,points,source,source_ref) VALUES('prior','legacy',100,'notification_subscribe','7701')").run();
  const connect=async(id,chat)=>{
    const token=randomUUID().replaceAll('-','').slice(0,22);
    await db.prepare("INSERT INTO telegram_link_tokens(token,user_id,expires_at) VALUES(?,?,datetime('now','+5 minutes'))").bind(token,id).run();
    const r=await mf.dispatchFetch('http://local/api/telegram/webhook',{method:'POST',headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':secret},body:JSON.stringify({message:{chat:{id:chat,type:'private'},from:{id:chat},text:'/start '+token}})});
    assert.equal(r.status,200);
  };
  await connect('legacy',7701);
  assert.deepEqual(await readCredit('legacy'),{house:'house_blue',xp_points:100,credits:1,links:1,bonuses:0});
  await db.prepare("CREATE TRIGGER fail_bonus BEFORE INSERT ON house_points BEGIN SELECT RAISE(ABORT,'fixture'); END").run();
  await connect('fresh',7702);
  assert.deepEqual(await readCredit('fresh'),{house:'house_blue',xp_points:0,credits:0,links:0,bonuses:0});
  await db.prepare('DROP TRIGGER fail_bonus').run();
  await Promise.all([connect('fresh',7702),connect('fresh',7702)]);
  assert.deepEqual(await readCredit('fresh'),{house:'house_blue',xp_points:100,credits:1,links:1,bonuses:1});
  console.log('PASS canonical house, legacy partial award, rollback and concurrent retry');
  const tokens = {};
  for (const id of ['one', 'two', 'outside', 'three', 'four', 'five', 'six','seven']) {
    await db
      .prepare(
        "INSERT INTO users(id,name,email,status,subscription_tier_id) VALUES(?,?,?,'approved',NULL)",
      )
      .bind(id, id, id + '@example.invalid')
      .run();
    tokens[id] = await sign({ userId: id, exp: Math.floor(Date.now() / 1000) + 600 }, secret);
  }
  async function request(user, path, body, status = 200, method = body ? 'POST' : 'GET') {
    const headers = { Authorization: 'Bearer ' + tokens[user] };
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    if (body instanceof FormData) {
      const encoded = new Response(body);
      headers['Content-Type'] = encoded.headers.get('content-type');
      body = new Uint8Array(await encoded.arrayBuffer());
    }
    const res = await mf.dispatchFetch('http://local' + path, { method, headers, body });
    const json = await res.json();
    assert.equal(res.status, status, path + ': ' + JSON.stringify(json).slice(0, 180));
    return json.data;
  }

  await apply('647_exam_drafts');
  await (await import('./p183-contract.mjs')).checkRecovery(request);
  await db.prepare("INSERT INTO telegram_links(user_id,chat_id) VALUES('one','1001')").run();
  const api='/api/minute';
  const signMini=(time)=> {
    const pairs=['auth_date='+time,'user={"id":1001}'];
    const key=createHmac('sha256','WebAppData').update(secret).digest();
    const hash=createHmac('sha256',key).update(pairs.join('\n')).digest('hex');
    return pairs.join('&')+'&hash='+hash;
  };
  const now=Math.floor(Date.now()/1000),init=signMini(now);
  await request('none',api,{},401);
  for(const invalid of [init+'a',init+'&user=bad',signMini(now-1000),signMini(now+100)])
    await request('none',api+'/mini',{init:invalid},403);
  assert.deepEqual(Object.keys(await request('none',api+'/mini',{init})).sort(),['done','index','streak','xp']);
  const state=await request('one',api,{});
  assert.equal(state.linked,true);
  const index=state.index,choice=daily[index].key;
  await request('two',api,{index,choice:-1});
  const hook=()=>mf.dispatchFetch('http://local/api/telegram/webhook',{method:'POST',headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':secret},body:JSON.stringify({message:{chat:{id:1001,type:'private'},from:{id:1001},text:'ABC'[choice]+' · Day '+(index+1)}})});
  await Promise.all([request('one',api,{index,choice}),request('none',api+'/mini',{init,index,choice}),hook()]);
  const after=await request('one',api,{});
  assert.equal(after.xp,5);assert.equal(after.streak,1);assert.equal(after.done,true);
  assert.equal((await request('two',api,{})).done,false);
  await db.prepare("UPDATE telegram_links SET stale=1").run();
  await request('none',api+'/mini',{init},403);
  console.log('PASS signed identity, stale and tampered rejection, three-source race, XP and streak');
  const set=(id,preferences,status)=>request(id,api,{preferences},status);
  await set('two',{remind:true},400);
  await set('two',{exam:'X'},400);
  await set('one',{compete:true});
  const board=await set('two',{exam:'BECE',compete:true});
  assert.equal(daily[board.index].exam,'BECE');
  assert.deepEqual(board.leaders,[{score:1,players:1}]);
  await request('two',api,{index:board.index,choice:daily[board.index].key});
  assert.equal((await request('two',api,{})).rank,1);
  assert.deepEqual((await set('two',{compete:false})).leaders,[]);
  const testPath='/api/admin/growth/minute/test-reminder';
  const testSend=(who,status)=>request(who,testPath,{confirm:true},status);
  await db.prepare("UPDATE users SET role='admin' WHERE id='outside'").run();
  await testSend('none',401);
  await testSend('one',403);
  await request('outside',testPath,{confirm:true,chat_id:'1001'},400);
  await testSend('outside',409);
  await db.prepare("INSERT INTO telegram_links(user_id,chat_id) VALUES('three','1003')").run();
  await testSend('outside',409);
  await set('three',{remind:true,exam:'WASSCE'});
  const beforeTest=await request('three',api,{});
  assert.deepEqual(await testSend('outside',200),{accepted:true});
  await testSend('outside',429);
  assert.equal(testMessages,1);
  assert.deepEqual(await request('three',api,{}),beforeTest);
  await db.prepare("UPDATE users SET role='student' WHERE id='outside'").run();
  console.log('PASS private admin reminder, eligibility, rate limit and unchanged progress');
  const bundle=await build({entryPoints:['workers/api/minute.ts'],format:'esm',bundle:true,write:false});
  const {reminders,saveMinute,plan}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const evening=new Date().setUTCHours(18,0,0,0);
  const sent=[];
  const capture=async(id,text)=>{sent.push(id);assert.match(text,/WASSCE/);return true};
  assert.equal(await reminders(db,evening-1,capture),0);
  assert.equal(await reminders(db,evening,capture),1);
  assert.equal(await reminders(db,evening,capture),0);
  await set('three',{remind:false});
  assert.equal(await reminders(db,evening+86400000,capture),0);
  assert.deepEqual(sent,['three']);
  await set('three',{remind:true});
  const tomorrow=evening+86400000, next=await plan(db,'three',tomorrow);
  await saveMinute(db,'three',next.index,(daily[next.index].key+1)%3,'web',tomorrow);
  assert.equal(await reminders(db,tomorrow,capture),0);
  await request('two','/api/admin/growth/minute',null,403);
  await db.prepare("UPDATE users SET role='admin' WHERE id='outside'").run();
  await db.prepare("UPDATE users SET referred_by='sample' WHERE id='one'").run();
  await db.prepare("INSERT INTO payment_transactions(id,user_id,reference,amount,plan_type,status,settlement_applied_at) VALUES('fixture','one','SUB_fixture',100,'student','success',datetime('now','+1 minute'))").run();
  const report=await request('outside','/api/admin/growth/minute');
  assert.equal(report.reduce((n,r)=>n+r.converted,0),1);
  assert.equal(report.reduce((n,r)=>n+r.referred,0),1);
  const past=Date.UTC(2026,11,29);
  const missed=await plan(db,'six',past);
  await saveMinute(db,'six',missed.index,0,'web',past);
  await set('six',{exam:'BECE'});
  const repeat=await plan(db,'six',past+2*86400000);
  assert.equal(daily[repeat.index].topic,'Ratio');
  assert.equal(await saveMinute(db,'six',repeat.index,daily[repeat.index].key,'web',past+2*86400000),5);
  assert.equal((await plan(db,'six',past+2*86400000)).streak,1);
  console.log('PASS missed-subject rotation, gap reset');
  console.log('PASS preferences, weekly ties, opt-out, reminder suppression, aggregate and admin boundaries');
  await db.prepare("INSERT INTO exam_types(id,name,slug) VALUES('exam_bece','BECE','bece')").run();
  for(const name of ['Mathematics','Integrated Science','English Language','Computing','Agricultural Science','Social Studies']){
    await db.prepare("INSERT INTO subjects(id,name,slug,icon,color,exam_type_id) VALUES(?,?,?,'book','green','exam_bece')").bind(name,name,name).run();
  }
  if(process.argv.includes('--browser'))await (await import('./p17-browser.mjs')).browserQA(mf,tokens);
  if(process.argv[2]?.endsWith('.sql')) {
    const migration=readFileSync('database/migrations/637_practice_question_versions.sql','utf8');
    for(const [trigger] of migration.matchAll(/CREATE TRIGGER[^]*?\nEND;/g)) await db.prepare(trigger).run();
    for(const [index] of schema.matchAll(/CREATE UNIQUE INDEX IF NOT EXISTS idx_(?:practice_sessions|question_attempts)_user_client_request[^;]*;/g)) await db.prepare(index).run();
    await (await import('./qa-subjects.mjs')).verifySubjects(db,request,tokens,secret);
  }
} finally {await mf.dispose()}
