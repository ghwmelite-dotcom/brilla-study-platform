import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {publish,readCalendar} from '../calendar';
import {examEvidence} from '../examEvidence';
import {baseline} from '../../../shared/calendar';

it('rehearses 639, detects stale edits and keeps history and evidence isolated',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('database/migrations/639_exam_calendar.sql','utf8'));
 db.exec(`CREATE TABLE subjects(id TEXT,name TEXT,exam_type_id TEXT,is_active INTEGER);
 INSERT INTO subjects VALUES ('s','Science','exam_bece',1);
 CREATE TABLE topics(id TEXT,name TEXT,subject_id TEXT);
 INSERT INTO topics VALUES ('t','Energy','s');
 CREATE TABLE questions(id TEXT,subject_id TEXT,topic_id TEXT);
 INSERT INTO questions VALUES ('q','s','t');
 CREATE TABLE user_goals(id TEXT,user_id TEXT,subject_id TEXT,exam_type TEXT,exam_year INTEGER);
 INSERT INTO user_goals VALUES ('g','u','s','bece',2027);
 CREATE TABLE question_attempts(id TEXT,user_id TEXT,question_id TEXT,is_correct INTEGER,created_at TEXT DEFAULT CURRENT_TIMESTAMP,is_demo_data INTEGER DEFAULT 0);
 INSERT INTO question_attempts(id,user_id,question_id,is_correct) VALUES ('a','u','q',0),('b','u','q',1),('c','v','q',0);
 CREATE TABLE practice_question_versions(attempt_id TEXT,question_id TEXT,subject_id TEXT,topic_id TEXT);
 INSERT INTO practice_question_versions SELECT id,'q','s','t' FROM question_attempts;`);
 const d1={prepare:(sql:string)=>{
  const stmt=db.prepare(sql);
  return {all:()=>({results:stmt.all()}),bind:(...args:string[])=>({
    all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})
  })};
 }} as unknown as D1Database;
 expect((await readCalendar(d1)).schedules).toEqual(baseline);
 const schedule={...baseline[0],papers:[{subjectId:'s',title:'Theory',date:'2027-05-06'}]};
 expect(await publish(d1,schedule,'admin')).toMatchObject({revision:1});
 expect(await publish(d1,schedule,'admin')).toBe('conflict');
 expect(await publish(d1,{...schedule,revision:1,start:'2027-05-04'},'admin')).toMatchObject({revision:2});
 expect((await readCalendar(d1)).schedules[0].start).toBe('2027-05-04');
 expect(await examEvidence(d1,'u','bece')).toMatchObject([{correct:1,attempted:1,goal:1,today:1}]);
 expect(await examEvidence(d1,'v','bece')).toMatchObject([{correct:0,attempted:1,goal:0}]);
 expect(await examEvidence(d1,'u','wassce')).toEqual([]);
 db.exec("UPDATE practice_question_versions SET topic_id='old' WHERE attempt_id='b'");
 expect(await examEvidence(d1,'u','bece')).toMatchObject([{attempted:0}]);
 db.close();
});
