import test from 'node:test';
import assert from 'node:assert/strict';
import {runMonitor} from './journey-target.mjs';

const domain='https://brillaprep.org';
const pages='https://brilla-study-platform.pages.dev';
const challenge={status:403,mitigation:'challenge'};
test('healthy production never switches hosts', async()=>{
  const result=await runMonitor(async origin=>{assert.equal(origin,domain);});
  assert.equal(result,domain);
});
test('only a confirmed challenge permits a complete Pages run', async()=>{
  const seen=[];
  const target=await runMonitor(async origin=>{
    seen.push(origin);
    if(origin===domain)throw challenge;
  });
  assert.equal(target,pages);
  assert.deepEqual(seen,[domain,pages]);
});
test('ordinary denial, outage and render failures are never masked',async()=>{
  for(const failure of [{status:403},{status:500,mitigation:'challenge'},new Error('timeout')]){
    await assert.rejects(runMonitor(async origin=>{
      if(origin===domain)throw failure;
    }),err=>err===failure);
  }
});
test('a second challenge or a Pages regression fails the job',async()=>{
  for(const failure of [challenge,new Error('overflow')]){
    await assert.rejects(runMonitor(async origin=>{
      throw origin===domain?challenge:failure;
    }),err=>err===failure);
  }
});
