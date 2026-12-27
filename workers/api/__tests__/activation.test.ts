import {it,expect} from 'vitest';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {recordStep,activationReport} from '../activation';

it('deduplicates first actions, excludes tests and pending payments, counts mature exact-day returns once',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,created_at TEXT,is_demo INTEGER);
 CREATE TABLE practice_sessions(user_id TEXT,completed_at TEXT,questions_count INTEGER,is_demo_data INTEGER);
 CREATE TABLE payment_transactions(user_id TEXT,status TEXT,plan_type TEXT,reference TEXT,metadata TEXT,settlement_applied_at TEXT);
 INSERT INTO users VALUES('a','student',datetime('now','-9 days'),0);
 INSERT INTO practice_sessions VALUES('a',datetime('now','-2 days'),1,0),('a',datetime('now','-2 days'),1,0);
 INSERT INTO payment_transactions VALUES('a','pending','student','SUB_1','{}',CURRENT_TIMESTAMP),
 ('a','success','student','SUB_2','{"oneOffLiveTest":true}',CURRENT_TIMESTAMP);`);
 for(const file of ['636_growth_engine','638_activation'])db.exec(readFileSync('database/migrations/'+file+'.sql','utf8'));
 const d1={prepare:(s:string)=>({bind:(...a:string[])=>({run:()=>db.prepare(s).run(...a)}),all:()=>({results:db.prepare(s).all()})})} as unknown as D1Database;
 const body={id:crypto.randomUUID(),channel:'school',entry:'home',device:'small',step:'first_answer',subject:'Physics'};
 expect(await recordStep(d1,{...body,subject:'untrusted'},'')).toBe(false);
 for(let i=0;i<2;i++)expect(await recordStep(d1,body,'HeadlessChrome')).toBe(true);
 db.exec("UPDATE growth_visits SET student='a'; UPDATE activation_steps SET recorded=datetime('now','-10 days')");
 const data=await activationReport(d1);
 expect(data.stages).toMatchObject([{automated:1,browsers:1,registered:1,practiced:1,buyers:0}]);
 expect(data.retention).toEqual([{d:1,eligible:1,returned:0},{d:7,eligible:1,returned:1},{d:30,eligible:0,returned:0}]);
 db.exec("UPDATE payment_transactions SET status='success' WHERE reference='SUB_1'");
 expect((await activationReport(d1)).stages[0]).toMatchObject({buyers:1});
 db.close();
});
