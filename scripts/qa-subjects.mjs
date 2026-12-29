import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {sign} from 'hono/jwt';
import {active, questions} from './academic/p7-check.mjs';

export async function verifySubjects(db,request,tokens,secret) {
  const run=(sql,...args)=>db.prepare(sql).bind(...args).run();
  let passed=0;
  for(const [subject] of active) {
    const [id,topic,,exam,,,prompt,type,,options,key,explanation]=[...questions.values()].find(row=>
      row[2]===subject && row[1] && row[7]==='multiple_choice');
    const user='student-'+passed;
    await run("INSERT INTO users(id,name,email,status,subscription_tier_id,trial_expires_at) VALUES(?,?,?,'approved',NULL,datetime('now','+1 day'))",user,user,user+'@example.invalid');
    tokens[user]=await sign({userId:user,exp:Math.floor(Date.now()/1000)+600},secret);
    await run('INSERT OR IGNORE INTO exam_types(id,name,slug) VALUES(?,?,?)',exam,exam,exam);
    await run("INSERT INTO subjects(id,name,slug,icon,color,exam_type_id) VALUES(?,?,?,'book','green',?)",subject,subject,subject,exam);
    await run('INSERT INTO topics(id,subject_id,name,slug) VALUES(?,?,?,?)',topic,subject,topic,topic);
    await run('INSERT INTO questions(id,topic_id,subject_id,exam_type_id,question_text,question_type,options,correct_answer,explanation) VALUES(?,?,?,?,?,?,?,?,?)',id,topic,subject,exam,prompt,type,options,key,explanation);
    const data=await request(user,'/api/questions?'+new URLSearchParams({subject,topic,limit:'1'}));
    const [question]=data.questions??data;
    assert.equal(question.id,id);
    assert(!question.correctAnswer && !question.correct_answer);
    const attempt={answer:key,timeTaken:5,clientRequestId:randomUUID()};
    const submit=()=>request(user,'/api/questions/'+id+'/attempt',attempt);
    const first=await submit();
    assert(first.attemptId && first.isCorrect,subject);
    const xp=()=>db.prepare('SELECT xp_points FROM users WHERE id=?').bind(user).first('xp_points');
    const before=await xp();
    assert.equal((await submit()).attemptId,first.attemptId);
    assert.equal(await xp(),before);
    const session={subjectId:subject,topicId:topic,clientRequestId:randomUUID(),mode:'topic_drill',attemptIds:[first.attemptId]};
    const save=()=>request(user,'/api/practice/sessions',session);
    const result=await save();
    assert(result.id && result.correctCount===1,subject);
    const savedXp=await xp();
    assert.equal((await save()).id,result.id);
    assert.equal(await xp(),savedXp);
    passed++;
  }
  assert.equal(passed,69);
  console.log('PASS',passed,'subject drills: retrieval, marking, persistence, retry and XP');
}
