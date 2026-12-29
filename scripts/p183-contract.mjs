import assert from 'node:assert/strict';
export async function checkRecovery(request) {
  const url='/api/exam-drafts';
  const path='/exam/practice?count=2';
  const draft={path,base:null,revision:crypto.randomUUID(),data:{questions:[{id:'test'}],answers:{test:'A'}}};
  await request('one',url,{...draft,path:'//external'},400);
  await request('one',url,draft);
  await request('one',url,draft);
  assert.deepEqual(await request('two',url),[]);
  assert.equal((await request('one',url))[0].revision,draft.revision);
  await request('two',url,{read:path},404);
  assert.equal((await request('one',url,{read:path})).data.answers.test,'A');
  await request('one',url,{...draft,revision:crypto.randomUUID()},409);
  const del={...draft,base:draft.revision,revision:crypto.randomUUID(),data:null};
  await request('one',url,del);
  assert.deepEqual(await request('one',url),[]);
  await request('one',url,{...draft,base:draft.revision},409);
  console.log('PASS authenticated cloud restore, replay, concurrent device conflict, deletion and owner isolation');
}
