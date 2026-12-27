import {it,expect} from 'vitest';
import {DatabaseSync} from 'node:sqlite';
import {revisionSummary,recentErrors} from '../revision';

it('isolates attempts and retires corrected or moved questions',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE subjects(id TEXT,slug TEXT,name TEXT,exam_type_id TEXT,is_active INT);
 CREATE TABLE exam_types(id TEXT,slug TEXT);
 CREATE TABLE topics(id TEXT,name TEXT,subject_id TEXT);
 CREATE TABLE questions(id TEXT,topic_id TEXT,subject_id TEXT);
 CREATE TABLE question_attempts(id TEXT,user_id TEXT,question_id TEXT,is_correct INT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE practice_question_versions(attempt_id TEXT,question_id TEXT,subject_id TEXT,topic_id TEXT);
 INSERT INTO subjects VALUES('s','math','Math','w',1);
 INSERT INTO exam_types VALUES('w','wassce');
 INSERT INTO topics VALUES('a','Algebra','s'),('b','Geometry','s');
 INSERT INTO questions VALUES('q','a','s');
 INSERT INTO question_attempts(id,user_id,question_id,is_correct) VALUES('1','u','q',0),('2','v','q',1);
 INSERT INTO practice_question_versions VALUES('1','q','s','a'),('2','q','s','a');`);
 const d1={prepare:(s:string)=>({bind:(...args:string[])=>({
  first:()=>db.prepare(s).get(...args),all:()=>({results:db.prepare(s).all(...args)})
 })})} as unknown as D1Database;
 expect(await revisionSummary(d1,'u')).toMatchObject({week:{today:1,correct:0},topics:[{topicId:'a',missed:1}]});
 const draw=db.prepare(recentErrors+' AND q.subject_id=? AND q.topic_id=? ORDER BY missed_at,q.id LIMIT ?');
 expect(draw.all('u','s','a',1)).toHaveLength(1);
 expect(draw.all('v','s','a',1)).toHaveLength(0);
 db.exec("UPDATE questions SET topic_id='b'");
 expect((await revisionSummary(d1,'u')).topics).toHaveLength(0);
 db.exec("UPDATE questions SET topic_id='a'; INSERT INTO question_attempts(id,user_id,question_id,is_correct) VALUES('3','u','q',1); INSERT INTO practice_question_versions VALUES('3','q','s','a')");
 expect((await revisionSummary(d1,'u')).topics).toHaveLength(0);
 db.close();
});
