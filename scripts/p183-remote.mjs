import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sign} from 'hono/jwt';
import {checkRecovery} from './p183-contract.mjs';
const read=f=>JSON.parse(readFileSync('.cache/p183/'+f+'.json','utf8'));
const {name,vars}=read('wrangler');
assert.match(name,/^brilla-p183-qa-[a-f0-9]{12}$/);
assert.equal(vars.ENVIRONMENT,'staging');
const {QA_GATE,JWT_SECRET}=read('keys');
const host='https://'+name+'.ghwmelite.workers.dev';
async function request(user,path,body,status=200,method=body?'POST':'GET'){
  const userId=user==='one'?'student':'peer';
  const token=await sign({userId,exp:Math.floor(Date.now()/1000)+120},JWT_SECRET);
  const res=await fetch(host+path,{method,redirect:'error',headers:{'X-QA-Gate':QA_GATE,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const json=await res.json().catch(()=>({}));
  assert.equal(res.status,status,path+' '+res.status+' '+(json.code||json.error||''));
  return json.data;
}
assert.equal((await fetch(host+'/api/exam-drafts')).status,404);
await checkRecovery(request);
const attempt='/api/papers/attempts/';
const answer={questionId:'mc',answer:'One'};
await request('one',attempt+'expired/answer',answer,409,'PUT');
if(!process.argv.includes('--repeat')){
  await request('two',attempt+'active/answer',answer,200,'PUT');
  await request('two',attempt+'active/submit',{timeUsed:0});
}
await request('two',attempt+'active/submit',{timeUsed:0},404);
const {attempt:result}=await request('two',attempt+'active/results');
assert.equal(result.total_score,1);
assert.ok(result.time_used>0);
console.log('PASS staging timer, late edit rejection, independent objective marking and duplicate submit');
const quiz='/api/questions/mc/attempt';
const payload={answer:'A',timeTaken:7,clientRequestId:'practice-183-check-1'};
const first=await request('one',quiz,payload);
assert(first.isCorrect);
assert.equal((await request('one',quiz,payload)).attemptId,first.attemptId);
const progress=await request('one','/api/progress');
assert.equal(progress.totalAttempted,1);
assert.equal(progress.xp,first.pointsEarned);
assert.equal(progress.streak,1);
console.log('PASS staging replay, XP, daily streak and dashboard counts');
