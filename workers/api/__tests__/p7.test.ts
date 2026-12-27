import { DatabaseSync } from 'node:sqlite';
import { expect,it } from 'vitest';
import { pickQuestion, getRoadmap, dailyPractice, performance } from '../guidance';
import { selectAdaptiveQuestions } from '../adaptive';

function fixture(){
  const db=new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE subjects(id TEXT,is_active INTEGER);
    INSERT INTO subjects VALUES ('math',1),('other',1);
    CREATE TABLE topics(id TEXT,subject_id TEXT,name TEXT,display_order INTEGER);
    INSERT INTO topics VALUES ('a','math','Fractions',1),('b','math','Decimals',2),('c','math','Ratio',3);
    CREATE TABLE questions(id TEXT,subject_id TEXT,exam_type_id TEXT,topic_id TEXT,question_text TEXT,
      difficulty TEXT,question_type TEXT,options TEXT,correct_answer TEXT);
    CREATE TABLE question_attempts(id TEXT,user_id TEXT,question_id TEXT,created_at TEXT,is_correct INTEGER);
    CREATE TABLE practice_question_versions(attempt_id TEXT,question_id TEXT,topic_id TEXT,subject_id TEXT);
    CREATE TABLE topic_mastery(user_id TEXT,topic_id TEXT,mastery_level INTEGER,next_revision_due TEXT);
  `);
  const add=db.prepare("INSERT INTO questions VALUES (?,'math','exam_wassce',?,?,?,'multiple_choice','[\"2\",\"3\"]','A')");
  add.run('1','a','First','medium');
  add.run('2','b',' FIRST ','hard');
  add.run('3','a','Third','hard');
  add.run('4','c','Fourth','easy');
  const d1={prepare:(sql:string)=>({bind:(...args:string[])=>({
    first:async()=>db.prepare(sql).get(...args)??null,
    all:async()=>({results:db.prepare(sql).all(...args)})
  })})} as unknown as D1Database;
  return {db,d1};
}

it('uses saved answers for both practice and planning without mixing students, reclassifying or double counting',async()=>{
  const {db,d1}=fixture();
  const save=db.prepare("INSERT INTO question_attempts VALUES (?,?,?,datetime('now'),?)");
  const snapshot=db.prepare("INSERT INTO practice_question_versions VALUES (?,?,?,'math')");
  save.run('x','me','1',1); snapshot.run('x','1','a');
  save.run('y','me','1',0); snapshot.run('y','1','a');
  save.run('z','other','3',1); snapshot.run('z','3','a');
  db.exec("UPDATE questions SET topic_id='b' WHERE id='1'");
  const route=await getRoadmap(d1,'me','wassce','math');
  expect(route[0]).toMatchObject({topicId:'a',questionsAttempted:1,masteryScore:0,today:1});
  expect(route.find(n=>n.topicId==='b')?.questionsAttempted).toBe(0);
  expect(dailyPractice(route).map(n=>n.topicId)).toEqual(['b','c']);
  const set=await selectAdaptiveQuestions(d1,{userId:'me',subjectId:'math',count:5});
  expect(set.focusAreas.map(n=>n.topicId)).toEqual(['a']);
  db.close();
});

it('compares two five-question windows and drops stale work and the eleventh item',async()=>{
  const {d1,db}=fixture();
  expect(performance(await getRoadmap(d1,'me','wassce','math')).accuracy).toBeNull();
  const save=db.prepare("INSERT INTO question_attempts VALUES (?, 'me', ?, datetime('now',?), ?)");
  const version=db.prepare("INSERT INTO practice_question_versions VALUES (?,?,'a','math')");
  for(let i=0;i<12;i++){
    save.run(String(i),String(i),i===11?'-181 days':('-'+i+' hours'),Number(i<5));
    version.run(String(i),String(i));
  }
  const route=await getRoadmap(d1,'me','wassce','math');
  expect(route.find(n=>n.topicId==='a')?.change).toBe(100);
  expect(performance(route)).toMatchObject({accuracy:50,evidenceCount:10,confidence:'medium'});
  db.close();
});

it('samples a fresh topic before revisiting, never repeats a stem, and stops at exhaustion',async()=>{
  const {d1,db}=fixture();
  const state={asked:[] as {questionId:string;topicId:string;difficulty:string;isCorrect:number;timeTaken:number}[],
    currentDifficulty:'medium',topicQueue:[],pendingQuestionId:null,pendingOrdinal:0};
  for(const id of ['1','4','3']){
    const q=await pickQuestion(d1,'wassce','math',state);
    expect(q?.id).toBe(id);
    state.asked.push({questionId:id,topicId:q!.topic_id!,difficulty:q!.difficulty,isCorrect:1,timeTaken:10});
    state.currentDifficulty='hard';
  }
  expect(await pickQuestion(d1,'wassce','math',state)).toBeNull();
  db.close();
});
