import Database from 'better-sqlite3';
import {readFileSync} from 'node:fs';
import {sign} from 'hono/jwt';
import {expect,it} from 'vitest';
import worker from '../index';
import {dailySet} from '../../../shared/readiness';
import {insights} from '../insights';
import {lastStudy} from '../revision';

function fixture(){
 const sql=new Database(':memory:');
 sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role,status DEFAULT 'approved',is_active DEFAULT 1,session_version DEFAULT 0,is_demo DEFAULT 0,created_at DEFAULT CURRENT_TIMESTAMP,referred_by,school_id DEFAULT 's');
 INSERT INTO users(id,role) VALUES ('a','student'),('b','student'),('c','student'),('d','student'),('e','student'),('t','teacher'),('other','teacher');
 CREATE TABLE rate_limits(identifier,endpoint,request_count,window_start,updated_at,UNIQUE(identifier,endpoint,window_start));
 CREATE TABLE classes(id TEXT PRIMARY KEY,name,teacher_id,is_active);
 INSERT INTO classes VALUES ('x','JHS','t',1);
 CREATE TABLE practice_sessions(user_id,questions_count,completed_at,subject_id,is_demo_data DEFAULT 0);
 CREATE TABLE question_attempts(user_id,created_at,is_demo_data);
 CREATE TABLE paper_attempts(id,user_id,status,submitted_at,is_demo_data);
 CREATE TABLE payment_transactions(id,user_id,reference,amount,currency,status,plan_type,billing_cycle,settlement_applied_at,metadata,refunded_at);
 CREATE TABLE affiliate_profiles(user_id,referral_code,tier_id);
 CREATE TABLE growth_visits(student,channel,first_seen);
 CREATE TABLE schools(id,name,status);
 CREATE TABLE subjects(id,name,exam_type_id,is_active);
 CREATE TABLE exam_types(id,slug);`);
 sql.exec(readFileSync('database/migrations/641_revision_sets.sql','utf8'));
 const DB={prepare:(s:string)=>{
  const stmt=sql.prepare(s);
  let values:unknown[]=[];
  return {bind(...args:unknown[]){values=args;return this},
   first:()=>stmt.get(...(s.includes('?1')?[{1:values[0]}]:values))??null,all:()=>({results:stmt.all(...values)})};
 }} as unknown as D1Database;
 const JWT_SECRET='local-only';
 const call=async(userId:string,body?:unknown,flag='true',path='sets')=>worker.fetch(new Request('https://example.invalid/api/growth/'+path,{
   method:body?'POST':'GET',headers:{'Content-Type':'application/json',...userId?{Authorization:'Bearer '+await sign({userId},JWT_SECRET)}:{}},
   body:JSON.stringify(body)
 }),{DB,JWT_SECRET,P104_CLASSES:flag});
 return {DB,sql,call};
}
it('isolates codes, class ownership, private aggregates and repeat submissions',async()=>{
 const {call}=fixture();
 const input={action:'create',classId:'x',exam:'BECE',subject:'Mathematics'};
 expect((await call('t',input,'false')).status).toBe(404);
 expect((await call('a',input)).status).toBe(403);
 expect((await call('other',input)).status).toBe(400);
 expect((await call('',input)).status).toBe(401);
 const created=await call('t',input);
 expect(created.status).toBe(200);
 const {data:{code}}=await created.json() as {data:{code:string}};
 const open=async(key:string)=>await (await call('',{code:key},'true','exercise')).json() as {data:{exam:string;subject:string;day:string}};
 const {data}=await open(code);
 expect(Object.keys(data).sort()).toEqual(['day','exam','subject']);
 const questions=dailySet(input.exam,input.subject,data.day);
 const body={action:'submit',code,answers:questions.map(q=>(q.key+1)%4)};
 expect((await call('a',{...body,answers:[1]})).status).toBe(400);
 expect((await call('t',body)).status).toBe(403);
 for(const student of ['a','b','c','d','a'])expect((await call(student,body)).status).toBe(200);
 const list=async()=>await (await call('t')).json() as {data:unknown[]};
 expect((await list()).data[0]).toMatchObject({participants:4,gaps:null});
 await call('e',body);
 expect((await list()).data[0]).toMatchObject({participants:5,gaps:{[questions[0].topic]:5}});
 expect((await call('other',{action:'close',code})).status).toBe(400);
 const follow=await (await call('t',{action:'create',code})).json() as {data:{code:string}};
 const second=await open(follow.data.code);
 expect(dailySet(input.exam,input.subject,second.data.day).some(q=>questions.some(a=>a.prompt===q.prompt))).toBe(false);
 await call('t',{action:'close',code});
 expect((await call('a',body)).status).toBe(400);
 expect((await call('',{code},'true','exercise')).status).toBe(404);
});
it('uses only real activity, qualified settlements and thresholded demand',async()=>{
 const {sql,DB}=fixture();
 expect(await lastStudy(DB,'a')).toEqual({idle:null,paper:null});
 sql.exec(`INSERT INTO paper_attempts VALUES('attempt','a','submitted',CURRENT_TIMESTAMP,0);
 INSERT INTO question_attempts VALUES('b',datetime('now','-4 days'),0),('b',CURRENT_TIMESTAMP,1);
 INSERT INTO schools VALUES('s','School','active');
 INSERT INTO subjects VALUES('m','Maths','e',1);
 INSERT INTO exam_types VALUES('e','bece');
 UPDATE users SET referred_by='X' WHERE id='a';
 INSERT INTO affiliate_profiles VALUES('b','X','tier_scout');
 INSERT INTO growth_visits VALUES('a','school',CURRENT_TIMESTAMP);
 INSERT INTO payment_transactions VALUES(1,'a','SUB_1',50,'GHS','success','student','monthly',CURRENT_TIMESTAMP,'{"sponsored":1}',NULL);
 INSERT INTO payment_transactions SELECT 2,'a','SUB_2',1,'GHS','success','student','monthly',CURRENT_TIMESTAMP,'{"oneOffLiveTest":1}',NULL;
 INSERT INTO payment_transactions SELECT 3,'a','SUB_3',50,'GHS','pending','student','monthly',NULL,NULL,NULL;
 INSERT INTO payment_transactions SELECT 4,'a','SUB_4',50,'GHS','success','student','monthly',CURRENT_TIMESTAMP,NULL,CURRENT_TIMESTAMP;
 INSERT INTO practice_sessions SELECT id,5,CURRENT_TIMESTAMP,'m',0 FROM users WHERE role='student' AND id!='e';`);
 expect(await lastStudy(DB,'a')).toMatchObject({paper:'attempt'});
 sql.exec("DELETE FROM practice_sessions WHERE user_id='b'");
 expect(await lastStudy(DB,'b')).toMatchObject({idle:4});
 sql.exec('ALTER TABLE payment_transactions ADD COLUMN plan_id TEXT');
 expect((await insights(DB)).schools).toEqual([]);
 sql.exec(`INSERT INTO practice_sessions SELECT id,5,CURRENT_TIMESTAMP,'m',0 FROM users;
 INSERT INTO users(id,role,created_at) VALUES('past','student',datetime('now','-50 days'));
 INSERT INTO payment_transactions SELECT 5,'past','SUB_5',50,'GHS','success','student','monthly',datetime('now','-45 days'),NULL,NULL,NULL;
 INSERT INTO payment_transactions SELECT 6,'past','SUB_6',50,'GHS','success','student','monthly',datetime('now','-15 days'),NULL,NULL,NULL;
 UPDATE payment_transactions SET plan_id='monthly',metadata=json_object('grantedExpiry',datetime('now','-15 days')) WHERE id=5;
 UPDATE payment_transactions SET plan_id='monthly',metadata=json_object('grantedExpiry',datetime('now','+15 days')) WHERE id=6;
 PRAGMA query_only=ON;`);
 const data=await insights(DB);
 expect(data.cohort).toEqual({registrations:5,practiced:5,buyers:1,scouts:1,converted:1});
 expect(data.channels).toContainEqual({channel:'school',gross:50,purchases:1,sponsored:1});
 expect(data.repeats).toEqual([{cycle:'monthly',eligible:1,returned:1}]);
 expect(data.renewals).toEqual([{cycle:'monthly',eligible:1,renewed:1}]);
 expect(data.schools).toEqual([{name:'School',learners:5}]);
 expect(data.subjects).toEqual([{name:'Maths',exam:'bece',learners:5}]);
});
