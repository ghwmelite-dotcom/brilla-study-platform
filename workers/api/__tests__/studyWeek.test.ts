import {DatabaseSync} from 'node:sqlite';
import {it,expect} from 'vitest';
import {weekSQL,leagueSQL} from '../studyWeek';
it('keeps schools below five hidden, counts one day per learner, and excludes demos',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE schools(id,name,status);
  CREATE TABLE users(id,school_id,role,is_demo,status,is_active);
  CREATE TABLE practice_sessions(user_id,completed_at,is_demo_data,questions_count);
  INSERT INTO schools VALUES(1,'Sample','active');
  INSERT INTO users SELECT value,1,'student',value=5,'approved',1 FROM json_each('[1,2,3,4,5]');
  INSERT INTO practice_sessions SELECT id,CURRENT_TIMESTAMP,0,5 FROM users;
  INSERT INTO practice_sessions SELECT * FROM practice_sessions;`);
  expect(db.prepare(leagueSQL).all()).toEqual([]);
  db.exec('UPDATE users SET is_demo=0');
  expect(db.prepare(leagueSQL).all()).toEqual([{school:'Sample',points:5}]);
  db.exec("UPDATE practice_sessions SET is_demo_data=1 WHERE user_id=1");
  expect(db.prepare(leagueSQL).all()).toEqual([]);
  db.close();
});
it('uses the latest answer per day without mixing users or demo answers',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE subjects(id,exam_type_id,is_active);
  CREATE TABLE practice_question_versions(attempt_id,question_id,subject_id);
  CREATE TABLE question_attempts(id,user_id,question_id,is_correct,is_demo_data,created_at DEFAULT CURRENT_TIMESTAMP);
  INSERT INTO subjects VALUES('s','exam_bece',1);
  INSERT INTO question_attempts(id,user_id,question_id,is_correct,is_demo_data) VALUES
    (1,'u',1,0,0),(2,'u',1,1,0),(3,'v',1,0,0),(4,'u',1,0,1);
  INSERT INTO practice_question_versions SELECT id,question_id,'s' FROM question_attempts;`);
  expect(db.prepare(weekSQL).all('u','s','exam_bece')).toMatchObject([{tried:1,correct:1}]);
  expect(db.prepare(weekSQL).all('u','s','exam_wassce')).toEqual([]);
  db.close();
});
