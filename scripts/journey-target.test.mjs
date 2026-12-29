import test from 'node:test';
import assert from 'node:assert/strict';
import {checkBoth,runMonitor} from './journey-target.mjs';

const domain='https://brillaprep.org';
const pages='https://brilla-study-platform.pages.dev';
const challenge={status:403,mitigation:'challenge'};
test('manual checks require both hosts and report each separately',async()=>{
  const seen=[],reports=[];
  await checkBoth(async origin=>seen.push(origin),(...args)=>reports.push(args));
  assert.deepEqual(seen,[domain,pages]);
  assert.deepEqual(reports,[[domain],[pages]]);
});
test('manual checks never substitute a Pages success for a challenge or hide a failure',async()=>{
  for(const failed of [[domain],[pages],[domain,pages]]){
    const reports=[];
    await assert.rejects(checkBoth(async origin=>{
      if(failed.includes(origin))throw origin===domain?challenge:new Error('overflow');
    },(...args)=>reports.push(args)),err=>err instanceof AggregateError && err.errors.length===failed.length);
    assert.deepEqual(reports,[failed.includes(domain)?[domain,'Cloudflare challenge; unverified']:[domain],
      failed.includes(pages)?[pages,'Checks failed']:[pages]]);
  }
});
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
