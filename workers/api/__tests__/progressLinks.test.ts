import Database from 'better-sqlite3';
import {readFileSync} from 'node:fs';
import {sign} from 'hono/jwt';
import {expect,it} from 'vitest';
import worker from '../index';
import {openProgress} from '../progressLinks';

it('issues only the authenticated learner’s reviewed summary and invalidates old links',async()=>{
 const sql=new Database(':memory:');
 sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role,status,is_active,session_version);
 INSERT INTO users VALUES ('a','student','approved',1,0),('b','student','approved',1,0),('t','teacher','approved',1,0);
 CREATE TABLE subjects(id,name,exam_type_id,is_active);
 INSERT INTO subjects VALUES('s','Maths','exam_bece',1);
 CREATE TABLE practice_question_versions(attempt_id,question_id,subject_id);
 CREATE TABLE question_attempts(id,user_id,question_id,is_correct,is_demo_data,created_at DEFAULT CURRENT_TIMESTAMP);
 INSERT INTO question_attempts VALUES (1,'a',1,0,0,CURRENT_TIMESTAMP),(2,'a',1,1,0,CURRENT_TIMESTAMP),
 (3,'b',2,0,0,CURRENT_TIMESTAMP),(4,'a',3,0,1,CURRENT_TIMESTAMP),(5,'a',2,0,0,datetime('now','-7 days'));
 INSERT INTO practice_question_versions SELECT id,question_id,'s' FROM question_attempts;`);
 sql.exec(readFileSync('database/migrations/640_progress_links.sql','utf8'));
 const DB={prepare:(s:string)=>({bind:(...v:unknown[])=>({
    first:()=>sql.prepare(s).get(...v),all:()=>({results:sql.prepare(s).all(...v)}),run:()=>sql.prepare(s).run(...v)
 })})} as unknown as D1Database;
 const JWT_SECRET='local-only';
 const call=async(userId:string,action:string,preview?:unknown,flag='true')=>worker.fetch(new Request('https://example.invalid/api/growth/progress-link',{
   method:'POST',headers:userId?{Authorization:'Bearer '+await sign({userId},JWT_SECRET)}:{},
   body:JSON.stringify({action,subject:'s',exam:'bece',preview})
 }),{DB,JWT_SECRET,P103_REPORTS:flag});
 expect((await call('','preview')).status).toBe(401);
 expect((await call('t','preview')).status).toBe(403);
 expect((await call('a','preview',null,'false')).status).toBe(404);
 const result=await call('a','preview');
 expect(result.headers.get('cache-control')).toContain('no-store');
 const {data:{snapshot}}=await result.json();
 expect(snapshot).toEqual({exam:'bece',subject:'Maths',through:new Date().toISOString().slice(0,10),active:1,tried:1,correct:1,accuracy:100,previous:0,previousCount:1});
 expect((await call('a','create',{...snapshot,tried:500})).status).toBe(400);
 const create=async()=> (await (await call('a','create',snapshot)).json()).data.token;
 const first=await create();
 const second=await create();
 expect(await openProgress(DB,first)).toBeNull();
 await call('b','revoke');
 expect(await openProgress(DB,second)).toEqual(snapshot);
 expect(JSON.stringify(sql.prepare('SELECT * FROM progress_links').all())).not.toContain(second);
 sql.exec("UPDATE progress_links SET expires=CURRENT_TIMESTAMP");
 expect(await openProgress(DB,second)).toBeNull();
 const third=await create();
 await call('a','revoke');
 expect(await openProgress(DB,third)).toBeNull();
 sql.close();
});
