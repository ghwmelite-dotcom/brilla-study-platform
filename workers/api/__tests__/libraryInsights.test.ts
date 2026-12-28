import {expect,it} from 'vitest';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {libraryEvent,libraryReport,preview,sample} from '../libraryInsights';

const id='bp12-bece_math-01-4', freeId=id.slice(0,-1)+'1', other=id.slice(0,-1)+'5';
const origin='https://local.test';
function fixture(){
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role,is_demo,subscription_tier_id,subscription_expires_at,trial_expires_at);
    INSERT INTO users VALUES('a','student',0,NULL,NULL,NULL);
    CREATE TABLE library_resources(id TEXT PRIMARY KEY,title,subject_id,topic_id,access_level,content_url,is_active,is_downloadable,resource_type,expires_at,is_demo_data);
    CREATE TABLE payment_transactions(user_id,status,plan_type,reference,metadata,settlement_applied_at,amount,refunded_at,currency);`);
  for(const key of [freeId,id,other])db.prepare("INSERT INTO library_resources VALUES(?,?,'s','t',?,?,1,0,'document',NULL,0)")
    .run(key,key,key===freeId?'free':'premium',origin+'/api/library/files/resources/p127-local-'+key+'.md');
  const migration=readFileSync('database/migrations/642_library_engagement.sql','utf8');
  db.exec(migration);
  db.exec(migration);
  const d1={prepare:(s:string)=>{
    const stmt=db.prepare(s);
    return {bind:(...a:string[])=>({first:()=>stmt.get(...a),run:()=>stmt.run(...a)}),run:()=>stmt.run(),all:()=>({results:stmt.all()})};
  },batch:(q:{run:()=>unknown}[])=>q.map(x=>x.run())} as unknown as D1Database;
  return {db,d1};
}
const text=(key:string)=>['# BrillaPrep Originals — Title','Exam','## Key idea','Idea','## Worked example','Question','Solution','## Your turn','Try','## Check your reasoning','Answer','Original · '+key].join('\n\n');
const bucket={get:async(key:string)=>({size:512,text:async()=>text(key.includes(other)?other:id)})} as unknown as R2Bucket;
it('projects only approved fields and fails closed on mismatches, draft, expiry and entitlement',async()=>{
  const {db,d1}=fixture();
  const open=()=>preview(d1,bucket,origin,'a',id);
  expect(await open()).toEqual({id,title:id,freeId,idea:'Idea',exercise:'Try'});
  expect(sample(id,text(other))).toBeNull();
  expect(sample(id,text(id).replace('Original ·','Draft ·'))).toBeNull();
  expect(sample(id,text(id).replace('## Your turn','## Solution'))).toBeNull();
  expect(await preview(d1,bucket,'https://wrong.test','a',id)).toBeNull();
  db.exec("UPDATE library_resources SET is_active=0 WHERE access_level='free'");
  expect((await open())?.freeId).toBeNull();
  db.exec("UPDATE users SET trial_expires_at=datetime('now','+1 day')");
  expect(await open()).toBeNull();
  db.exec("UPDATE users SET trial_expires_at=NULL; UPDATE library_resources SET expires_at='2020-01-01'");
  expect(await open()).toBeNull();
});
it('bounds actions, rejects extra fields and deduplicates daily activity without exposing students',async()=>{
  const {db,d1}=fixture();
  const send=(action:string,key=id)=>libraryEvent(d1,'a',{id:key,action});
  expect(await send('read')).toBe(false);
  expect(await send('preview')).toBe(false);
  expect(await send('pricing',freeId)).toBe(false);
  expect(await libraryEvent(d1,'a',{id:freeId,action:'read',email:'no'})).toBe(false);
  await send('pricing');
  expect(await libraryReport(d1)).toEqual([]);
  for(const action of ['read','read','answer','practice','brie'])expect(await send(action,freeId)).toBe(true);
  expect((await libraryReport(d1))[0]).toEqual({id:null,title:null,readers:1,answers:1,practice:1,brie:1,plans:0,paid:0,previews:0});
  expect(db.prepare('SELECT count(*) n FROM library_engagement').get()?.n).toBe(4);
  db.exec('UPDATE users SET is_demo=1');
  expect(await libraryReport(d1)).toEqual([]);
});
it('credits one last sample click once; excludes tests, pending, refunds, renewals and stale clicks',async()=>{
  const {db,d1}=fixture();
  for(const key of [id,other]){
    await preview(d1,bucket,origin,'a',key);
    await libraryEvent(d1,'a',{id:key,action:'pricing'});
    await libraryEvent(d1,'a',{id:key,action:'pricing'});
    db.exec("UPDATE library_engagement SET recorded=datetime('now','start of day')");
  }
  db.exec(`INSERT INTO payment_transactions VALUES
    ('a','pending','student','SUB_1','{}',CURRENT_TIMESTAMP,50,NULL,'GHS'),
    ('a','success','student','SUB_2','{"oneOffLiveTest":true}',CURRENT_TIMESTAMP,1,NULL,'GHS'),
    ('a','success','student','SUB_4','{}',CURRENT_TIMESTAMP,50,NULL,'USD'),
    ('a','success','student','SUB_3','{}',CURRENT_TIMESTAMP,50,CURRENT_TIMESTAMP,'GHS');`);
  expect((await libraryReport(d1))[0].paid).toBe(0);
  db.exec("UPDATE payment_transactions SET status='success' WHERE reference='SUB_1'");
  expect(await libraryReport(d1)).toMatchObject([{paid:1,previews:1,plans:1},{id:other,paid:1},{id,paid:0}]);
  db.exec("UPDATE library_engagement SET recorded=datetime(recorded,'-8 days')");
  expect((await libraryReport(d1))[0].paid).toBe(0);
  db.exec("INSERT INTO payment_transactions VALUES('a','success','student','SUB_0','{}',datetime('now','-15 days'),50,NULL,'GHS')");
  expect((await libraryReport(d1))[0].paid).toBe(0);
});
