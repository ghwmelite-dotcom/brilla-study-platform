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
const topics=read('SELECT * FROM topics ORDER BY id');
const subjects=read('SELECT * FROM subjects ORDER BY id');
const questions=[];
for(let offset=0;offset<before.n;offset+=1000){
  const page=read('SELECT * FROM questions ORDER BY id LIMIT 1000 OFFSET '+offset);
  questions.push(...page);
  console.log('Read academic rows:',questions.length);
}


const counts=read("SELECT question_id,count(*) n FROM question_attempts GROUP BY question_id ORDER BY question_id");
const schema=read("SELECT type,name,sql FROM sqlite_master WHERE tbl_name IN ('questions','question_attempts','subjects','topics') AND sql IS NOT NULL ORDER BY type DESC,name");
const refs=read("SELECT name,sql FROM sqlite_master WHERE type='table' AND (lower(sql) LIKE '%references%questions%' OR lower(sql) LIKE '%references%topics%') ORDER BY name");
const [after]=read(gate);
const preflight=process.argv.includes('--preflight');
assert.deepEqual(after,preflight?{...before,attempts:after.attempts}:before);
assert.equal(before.migration,'636_growth_engine.sql');
const sampled=counts.reduce((n,r)=>n+r.n,0);
assert(before.attempts<=sampled&&sampled<=after.attempts);
console.log('Attempt counts start/sample/end',before.attempts,sampled,after.attempts);
assert.equal(new Set(questions.map(q=>q.id)).size,before.n);
assert.equal(topics.length,before.t);
if(process.argv.includes('--preflight')){
 const prior=JSON.parse(readFileSync(dir+'p618-snapshot.json'));
 const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
 assert.equal(digest(prior),'5b5f25443b12b19109b508250185c7b2797c6c01136c4995028594591e92f3e1');
 for(const [k,v] of Object.entries({subjects,topics,questions,schema,refs}))assert.equal(digest(v),digest(prior[k]),k+' drift');
 const [state]=read("SELECT (SELECT count(*) FROM sqlite_master WHERE name LIKE 'p619_%' OR name='practice_question_versions') collisions,(SELECT count(*) FROM question_attempts a LEFT JOIN questions q ON a.question_id=q.id WHERE q.id IS NULL) orphaned,(SELECT count(*) FROM d1_migrations WHERE name='636_growth_engine.sql') growth");
 assert.deepEqual(state,{collisions:0,orphaned:0,growth:1});
 console.log('PASS migration, schema, academic records, references, attempt coverage',state);
}else writeFileSync(dir+'p618-snapshot.json',JSON.stringify({at:new Date(),before,subjects,topics,questions,counts,schema,refs}),{mode:0o600});
console.log('Read-only capture verified',counts.length);
