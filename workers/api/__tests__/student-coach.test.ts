// @vitest-environment node
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {sign} from 'hono/jwt'
import {beforeEach,afterEach,expect,it} from 'vitest'
import worker,{waecGradeForPercentage} from '../index'
import {coachReport,forecasts} from '../student-coach'
import {cleanSnapshot} from '../../../shared/studentCoach'

let db:DatabaseSync
const DB={prepare:(sql:string)=>({bind:(...args:(number|string|null)[])=>({
 first:async()=>db.prepare(sql).get(...args)??null,
 all:async()=>({results:db.prepare(sql).all(...args)}),
 run:async()=>({meta:{changes:db.prepare(sql).run(...args).changes}}),
})})} as unknown as D1Database
const JWT_SECRET=crypto.randomUUID()
const snapshot={plan:{exam:'BECE',subjects:['Computer Club','French'],start:'2027-01-01',focus:'French',minutes:30},marks:{0:{done:true,allocation:{times:[15,15]}}},checks:{}}
beforeEach(()=>{
 db=new DatabaseSync(':memory:')
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,status TEXT DEFAULT 'approved',is_active INTEGER DEFAULT 1,is_demo INTEGER DEFAULT 0,session_version INTEGER DEFAULT 0);
 INSERT INTO users(id,role) VALUES('learner','student'),('other','student'),('guardian','parent');
 CREATE TABLE parent_activity_log(id,parent_id,student_id,action);
 CREATE TABLE parent_student_links(id,parent_id,student_id,status,student_opted_out);
 CREATE TABLE exam_types(id,slug,is_active);
 CREATE TABLE subjects(id,name,exam_type_id,is_active);
 INSERT INTO exam_types VALUES('b','bece',1),('w','wassce',1),('n','nsmq',1);
 INSERT INTO subjects VALUES('s','English Language','b',1);
 CREATE TABLE question_attempts(id INTEGER PRIMARY KEY,user_id,question_id,created_at,is_correct,is_demo_data);
 CREATE TABLE practice_question_versions(attempt_id,question_id,subject_id,topic_id,exam_type_id,question_text);`)
 db.exec(readFileSync('database/migrations/654_student_coach.sql','utf8'))
})
afterEach(()=>db.close())
async function request(user:string,path='/growth/coach',body?:unknown){
 const token=await sign({userId:user,exp:Math.floor(Date.now()/1000)+300},JWT_SECRET)
 const req=new Request('https://test.invalid/api'+path,{method:body?'PUT':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined})
 return worker.fetch(req,{DB,JWT_SECRET} as Parameters<typeof worker.fetch>[1],{waitUntil:()=>{}} as unknown as ExecutionContext)
}
it('enforces student ownership, reload, conflicts, retries and tombstones',async()=>{
 const write=(version:string|null,value:unknown=snapshot)=>request('learner',undefined,{account:'learner',version,snapshot:value})
 expect((await request('guardian')).status).toBe(403)
 expect((await request('other',undefined,{account:'learner',snapshot,version:null})).status).toBe(403)
 expect((await write(null,{})).status).toBe(400)
 const first=await write(null)
 expect(first.status).toBe(200)
 const {data}=await first.json()
 expect((await (await request('learner')).json()).data.version).toBe(data.version)
 expect((await (await request('other')).json()).data.snapshot).toBeNull()
 expect((await write(null)).status).toBe(200)
 expect((await write(null,null)).status).toBe(409)
 expect((await write(data.version,null)).status).toBe(200)
 expect((await write(data.version)).status).toBe(409)
 expect((await write(null)).status).toBe(409)
})
it('authorises parents per child and never serialises private snapshot fields',async()=>{
 const report=()=>request('guardian','/parents/students/learner/coach-report')
 expect((await report()).status).toBe(403)
 db.exec("INSERT INTO parent_student_links VALUES(1,'guardian','learner','active',0)")
 await request('learner',undefined,{account:'learner',version:null,snapshot})
 const result=await report()
 expect(result.headers.get('cache-control')).toContain('no-store')
 const reply=await result.json()
 expect(reply.data.week).toEqual({exam:'BECE',start:'2027-01-01',total:14,done:1})
 expect(JSON.stringify(reply)).not.toMatch(/Computer Club|French|checks|marks|focus|allocation/)
 expect((await request('guardian','/parents/students/other/coach-report')).status).toBe(403)
 db.exec('UPDATE parent_student_links SET student_opted_out=1')
 expect((await report()).status).toBe(403)
 db.exec("UPDATE parent_student_links SET student_opted_out=0,status='revoked'")
 expect((await report()).status).toBe(403)
})
function seed(id:string,correct:number){
 for(let i=0;i<20;i++){
  const a=db.prepare("INSERT INTO question_attempts(user_id,question_id,created_at,is_correct,is_demo_data) VALUES(?,?,datetime('now',?),?,0)").run(id,i,'-'+i%4+' days',Number(i<correct))
  db.prepare("INSERT INTO practice_question_versions VALUES(?,?,'s',?,NULL,?)").run(a.lastInsertRowid,i,i%3,'Question '+i)
 }
}
it('suppresses low evidence, ignores retries and avoids grading competition scores',async()=>{
 const rows=()=>forecasts(DB,'learner',waecGradeForPercentage)
 expect((await coachReport(DB,'learner',waecGradeForPercentage)).forecasts).toEqual([])
 seed('learner',16);seed('learner',20)
 expect((await rows())[0]).toMatchObject({grade:null,estimate:77.3,count:20})
 db.exec("UPDATE subjects SET exam_type_id='w'")
 expect((await rows())[0]).toMatchObject({grade:'A1',count:20})
 db.exec("UPDATE subjects SET exam_type_id='n'")
 expect((await rows())[0]).toMatchObject({grade:null,estimate:77.3})
 db.exec("UPDATE question_attempts SET is_demo_data=1 WHERE question_id=1")
 expect((await rows())[0]).toMatchObject({estimate:null,count:19})
 db.exec("UPDATE question_attempts SET created_at=datetime('now','-91 days')")
 expect(await rows()).toEqual([])
})
it('only estimates BECE relative grades against a sufficiently varied practice cohort',async()=>{
 seed('learner',16)
 for(let i=0;i<50;i++){
  db.prepare("INSERT INTO users(id,role) VALUES(?,'student')").run('peer'+i)
  seed('peer'+i,i%10)
 }
 const report=await coachReport(DB,'learner',waecGradeForPercentage)
 expect(report.forecasts[0].grade).toBe('1')
 db.exec("UPDATE users SET is_demo=1 WHERE id='peer2'")
 expect((await forecasts(DB,'learner',waecGradeForPercentage))[0].grade).toBeNull()
})
it('validates snapshot bounds and discards unrecognised data',()=>{
 expect(cleanSnapshot({...snapshot,privateComment:'ignored'})).not.toHaveProperty('privateComment')
 expect(cleanSnapshot({...snapshot,checks:{0:[-1]}})).toBeNull()
 expect(cleanSnapshot({...snapshot,marks:{14:{done:true}}})).toBeNull()
 expect(cleanSnapshot({...snapshot,plan:{...snapshot.plan,subjects:[]}})).toBeNull()
})
