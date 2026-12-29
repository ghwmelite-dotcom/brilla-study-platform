import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { isPulseExam, studyPulse } from '../studyPulse';

let db: DatabaseSync;
const api = {
  prepare: (sql: string) => ({bind: (...values: string[]) => ({
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({results: db.prepare(sql).all(...values)}),
  })}),
} as unknown as D1Database;

beforeEach(() => {
  vi.useFakeTimers({now: Date.parse('2026-12-29T12:30:00Z')});
  db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users(id,role,subscription_tier_id,subscription_expires_at,trial_expires_at);
    CREATE TABLE subjects(id,name,slug,exam_type_id,is_active);
    CREATE TABLE exam_types(id,slug,is_active);
    CREATE TABLE topics(id,name,subject_id);
    CREATE TABLE questions(id,topic_id,subject_id,question_text,difficulty);
    CREATE TABLE question_attempts(id INTEGER PRIMARY KEY,user_id,question_id,created_at,is_correct,is_demo_data);
    CREATE TABLE practice_question_versions(attempt_id,question_id,subject_id,topic_id,exam_type_id);
    INSERT INTO users VALUES('me','student','tier_free',NULL,NULL);
    INSERT INTO exam_types VALUES('exam_bece','bece',1),('cambridge_as','cambridge-as',1);
    INSERT INTO subjects VALUES('m','Mathematics','bece-mathematics','exam_bece',1),
      ('f','French','french','exam_bece',1),('c','Chemistry','chemistry','cambridge_as',1);
    INSERT INTO topics VALUES('t','Algebra','m'),('u','Grammar','f'),('v','Atoms','c');
    INSERT INTO questions VALUES ('a','t','m','First','easy'),('b','t','m',' FIRST ','easy'),
      ('c','t','m','Third','medium'),('d','t','m','Fourth','hard'),('e','t','m','Fifth','hard'),
      ('f','u','f','Sixth','medium'),('g','v','c','Seventh','hard');
    CREATE TRIGGER capture AFTER INSERT ON question_attempts BEGIN
      INSERT INTO practice_question_versions SELECT NEW.id,q.id,s.id,q.topic_id,s.exam_type_id
      FROM questions q JOIN subjects s ON s.id=q.subject_id WHERE q.id=NEW.question_id;
    END;
  `);
});
afterEach(() => {
  vi.useRealTimers();
  db.close();
});

function answer(item: string, correct: number, days = 0, user = 'me', demo = 0) {
  db.prepare("INSERT INTO question_attempts VALUES(NULL,?,?,datetime('2026-12-29',?),?,?)")
    .run(user,item,`${-days} days`,correct,demo);
}

it('rejects invalid exam scope and has no fabricated results for a new learner',async () => {
  expect(isPulseExam('exam_bece')).toBe(false);
  expect(isPulseExam('constructor')).toBe(false);
  await expect(studyPulse(api,'me',"bece' OR 1=1")).rejects.toThrow('Invalid study scope');
  await expect(studyPulse(api,'','bece')).rejects.toThrow('Invalid study scope');
  expect(await studyPulse(api,'me','bece')).toEqual({
    previous:{attempts:0,correct:0,days:0},week:{attempts:0,correct:0,days:0},
    subjects:[],recommendation:null,
  });
});

it('counts the latest answer per day for adjacent weeks, but only once for mastery', async () => {
  answer('a',1,14);
  answer('a',0,13);
  answer('a',1,7);
  answer('a',1,6);
  answer('a',1);
  answer('a',0);
  answer('a',1,0,'other');
  answer('a',1,0,'me',1);
  answer('b',1,-1);
  answer('c',1,181);
  answer('g',1);
  const pulse = await studyPulse(api,'me','bece');
  expect(pulse.week).toEqual({attempts:2,correct:1,days:2});
  expect(pulse.previous).toEqual({attempts:2,correct:1,days:2});
  expect(pulse.subjects).toEqual([{subjectId:'m',subject:'Mathematics',attempts:1,correct:0,mastery:null,readiness:'building'}]);
  expect(pulse.recommendation).toMatchObject({topicId:'t',difficulty:'easy',count:1,dueInDays:1});
  expect((await studyPulse(api,'me','cambridge-as')).recommendation).toMatchObject({topicId:'v',difficulty:'hard'});
});

it.each([
  [2,40,'practise','easy',0],
  [3,60,'steady','medium',1],
  [4,80,'strong','hard',5],
] as const)('adapts level and spacing for %i correct with no inflation across difficulty buckets', async (n,mastery,readiness,difficulty,dueInDays) => {
  [...'abcde'].forEach((q,i) => answer(q,Number(i<n),2));
  const pulse = await studyPulse(api,'me','bece');
  expect(pulse.subjects[0]).toMatchObject({attempts:5,correct:n,mastery,readiness});
  expect(pulse.recommendation).toMatchObject({difficulty,dueInDays});
});

it('keeps old evidence without linking moved questions or exposing inaccessible drills',async () => {
  answer('a',0);
  answer('f',0,4);
  db.exec("UPDATE questions SET topic_id=NULL WHERE subject_id='m'");
  const free = await studyPulse(api,'me','bece');
  expect(free.subjects).toHaveLength(2);
  expect(free.recommendation).toBeNull();
  db.exec("UPDATE users SET trial_expires_at='2027-01-01T00:00:00Z'");
  expect((await studyPulse(api,'me','bece')).recommendation).toMatchObject({topicId:'u',difficulty:'medium',dueInDays:0});
  db.exec("UPDATE subjects SET is_active=0 WHERE id='f'");
  expect((await studyPulse(api,'me','bece')).recommendation).toBeNull();
});

it('filters conflicting snapshot exams and stale or unversioned data',async () => {
  answer('a',1);
  answer('b',1);
  answer('c',0,181);
  db.exec("UPDATE practice_question_versions SET exam_type_id='cambridge_as' WHERE question_id='a'; DELETE FROM practice_question_versions WHERE question_id='b'");
  expect((await studyPulse(api,'me','bece')).subjects).toEqual([]);
});
