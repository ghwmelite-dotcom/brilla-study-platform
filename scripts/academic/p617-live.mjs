import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const config=readFileSync('wrangler.toml','utf8');
const id='aa806d65-d3dd-4cf9-9cac-e3ddd252f937';
const section=config.split('[[d1_databases]]')[1].split('[')[0];
assert(section.includes('database_name = "brilla-db"')&&section.includes(id));
const env={...process.env,WRANGLER_SEND_METRICS:'false'};
function run(...args){
  try{
    return JSON.parse(execFileSync(process.execPath,[resolve('node_modules/wrangler/bin/wrangler.js'),...args,
      ...(args[0]==='secret'?['--format','json']:['--json'])],{
      env,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:32*1024*1024,timeout:45000}));
  }catch{throw Error('Read failed: '+args.slice(0,2).join(' ')+'; no fallback to other accounts or environments')}
}
const accounts=run('whoami').accounts.filter(a=>/^ghwmelite@/i.test(a.name));
assert.equal(accounts.length,1);
env.CLOUDFLARE_ACCOUNT_ID=accounts[0].id;
const info=run('d1','info','brilla-db');
assert(info.uuid===id||info.database_id===id);
const dir='artifacts/academic-local/';
if(process.argv[2]==='pins'){
 const pages=run('pages','deployment','list','--project-name','brilla-study-platform','--environment','production');
 const worker=run('deployments','list','--name','brilla-api');
 const turnstile=run('secret','list','--name','brilla-api').some(v=>v.name==='TURNSTILE_SECRET');
 const recovery=run('d1','time-travel','info','brilla-db');
 console.log(Object.keys(pages[0]||{}),Object.keys(worker[0]||{}),turnstile,Object.keys(recovery));
 const pins={at:new Date(),pages:pages.slice(0,2),worker:worker.map(w=>({created_on:w.created_on,versions:w.versions})),turnstile,recovery};
 if(process.argv.includes('--preflight')){
   const prior=JSON.parse(readFileSync(dir+'p617-pins.json'));
   assert(turnstile&&recovery.bookmark&&pages[0].Id===prior.pages[0].Id);
   assert.deepEqual(pins.worker.at(-1).versions,prior.worker.at(-1).versions);
   assert.deepEqual(pins.worker[0].versions,prior.worker[0].versions);
   console.log('PASS deployment pins, Turnstile binding and recovery bookmark',pages[0].Source);
 }
 writeFileSync(dir+(process.argv.includes('--preflight')?'p619-pins.json':'p617-pins.json'),JSON.stringify(pins),{mode:0o600});
 process.exit(0);
}
function read(sql){
  assert(/^SELECT /i.test(sql)&&!sql.includes(';'));
  const result=run('d1','execute','brilla-db','--remote','--command',sql);
  assert.equal(result.length,1);
  const [{success,meta,results}]=result;
  assert(success&&meta.rows_written===0&&!meta.changed_db);
  return results;
}
const gate="SELECT (SELECT count(*) FROM questions) n,(SELECT count(*) FROM topics) t,(SELECT max(name) FROM d1_migrations WHERE name GLOB '[0-9][0-9][0-9]_*') migration,(SELECT count(*) FROM question_attempts) attempts,(SELECT max(updated_at) FROM questions) updated";
const [before]=read(gate);
console.log(before);
const topics=read('SELECT id,subject_id,name,slug FROM topics ORDER BY id');
const subjects=read('SELECT id,exam_type_id,is_active FROM subjects ORDER BY id');
const questions=[];
for(let offset=0;offset<before.n;offset+=1000){
  const page=read('SELECT id,subject_id,topic_id,exam_type_id,question_type,question_text,options,correct_answer,explanation,difficulty,points,marks FROM questions ORDER BY id LIMIT 1000 OFFSET '+offset);
  questions.push(...page);
  console.log('Read academic rows:',questions.length);
}

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const prior=JSON.parse(readFileSync(dir+'p614-cloud.json'));
const delta={};
for(const [key,rows] of Object.entries({subjects,topics,questions})){
 const old=new Map(prior[key].map(r=>[r.id,hash(r)]));
 const ids=new Set(rows.map(r=>r.id));
 delta[key]={added:rows.filter(r=>!old.has(r.id)).length,removed:[...old.keys()].filter(id=>!ids.has(id)).length,changed:rows.filter(r=>old.has(r.id)&&old.get(r.id)!==hash(r)).length};
}
const touched=new Set(JSON.parse(readFileSync(dir+'p614-forward.json')).filter(x=>x.table==='questions').map(x=>x.to.id));
const used=read('SELECT question_id,count(*) n FROM question_attempts GROUP BY question_id').filter(x=>touched.has(x.question_id));
const schema=read("SELECT name FROM sqlite_master WHERE type='table' AND (name='practice_question_versions' OR name LIKE 'growth_%') ORDER BY name");
const migrations=read("SELECT name FROM d1_migrations WHERE name GLOB '63[0-9]_*' ORDER BY name");
const after=read(gate)[0];
const report={at:new Date(),before,after,delta,schema,migrations,affectedQuestions:used.length,affectedAttempts:used.reduce((s,r)=>s+r.n,0),digest:hash([subjects,topics,questions])};
writeFileSync(dir+'p617-drift.json',JSON.stringify(report));
console.log(report);
assert.deepEqual(after,before);
assert.equal(before.migration,'636_growth_engine.sql');
assert.equal(report.digest,'8edb165c91a08fdb4e46616a2ab288bdcac296177cf247d80d11a062ec1215cf');
