import {cleanSnapshot,emptyRevision,sessionSummary,type Revision,type Forecast,type CoachReport} from '../../shared/studentCoach'

type Stored={snapshot:string|null;version:string;updatedAt:string}
export async function readWeek(db:D1Database,student:string):Promise<Revision>{
 const row=await db.prepare("SELECT snapshot,version,updated_at AS updatedAt FROM student_coach WHERE student=?").bind(student).first<Stored>()
 if(!row)return emptyRevision
 const snapshot=row.snapshot===null?null:cleanSnapshot(JSON.parse(row.snapshot))
 if(row.snapshot!==null&&!snapshot)throw Error('Invalid saved week')
 return {...row,snapshot}
}
export async function putWeek(db:D1Database,student:string,input:Record<string,unknown>){
 if(input.account!==student)return {status:403 as const}
 const snapshot=input.snapshot===null?null:cleanSnapshot(input.snapshot)
 const version=input.version
 if((input.snapshot!==null&&!snapshot)||(version!==null&&(typeof version!=='string'||version.length!==36)))return {status:400 as const}
 const next=crypto.randomUUID(),json=snapshot===null?null:JSON.stringify(snapshot)
 const now=new Date().toISOString()
 const stmt=version===null
  ? db.prepare('INSERT INTO student_coach(student,snapshot,version,updated_at) VALUES(?,?,?,?) ON CONFLICT(student) DO NOTHING').bind(student,json,next,now)
  : db.prepare('UPDATE student_coach SET snapshot=?,version=?,updated_at=? WHERE student=? AND version=?').bind(json,next,now,student,version)
 if(!(await stmt.run()).meta.changes){
  const data=await readWeek(db,student)
  // A device can miss a successful reply. Identical state is safe to acknowledge.
  if(JSON.stringify(data.snapshot)===JSON.stringify(snapshot))return {status:200 as const,data}
  return {status:409 as const,data}
 }
 return {status:200 as const,data:{snapshot,version:next,updatedAt:now}}
}

type Row={exam:string;subject:string;subjectId:string;count:number;correct:number;days:number;topics:number;latest:string;age:number}
type Peer={subjectId:string;score:number;frequency:number}
// Practice only. Count the first scored attempt on each distinct stem in the window.
// The peer query is reached only for subjects with enough evidence and returns aggregates.
const attempts=`
 SELECT a.user_id learner,s.id subjectId,s.name subject,e.slug exam,v.topic_id topic,
 date(a.created_at) day,a.is_correct ok,
 row_number() OVER (PARTITION BY a.user_id,s.id,lower(trim(v.question_text)) ORDER BY datetime(a.created_at),a.rowid) n
 FROM question_attempts a
 JOIN practice_question_versions v ON v.attempt_id=a.id AND v.question_id=a.question_id
 JOIN subjects s ON s.id=v.subject_id AND s.is_active=1
 JOIN exam_types e ON e.id=s.exam_type_id AND e.is_active=1 AND e.slug IN ('bece','wassce','nsmq')
 JOIN users u ON u.id=a.user_id AND u.role='student' AND u.is_active=1 AND u.status='approved' AND coalesce(u.is_demo,0)=0
 WHERE coalesce(a.is_demo_data,0)=0 AND a.is_correct IN (0,1)
 AND coalesce(v.exam_type_id,e.id)=e.id AND trim(v.question_text)<>''
 AND a.created_at>=date('now','-89 days') AND datetime(a.created_at)<=datetime('now')`
const grouped=`
 SELECT subjectId,subject,exam,learner,count(*) count,sum(ok) correct,count(DISTINCT day) days,
 count(DISTINCT topic) topics,max(day) latest, julianday(date('now'))-julianday(max(day)) age
 FROM firsts WHERE n=1 GROUP BY learner,subjectId`
const eligible=(r:Row)=>r.count>=20&&r.days>=3&&r.topics>=3&&r.age<=30
const rate=(correct:number,total:number)=>(correct+1)/(total+2)
function bounds(count:number,correct:number){
 // Wilson score bounds for practice accuracy, not an exam prediction interval.
 const p=correct/count,z=1.645,x=z*z/count
 const radius=z*Math.sqrt((p*(1-p)+x/4)/count)
 return [(p+x/2-radius)/(1+x),(p+x/2+radius)/(1+x)]
}
function stanine(score:number,peers:Peer[]){
 const total=peers.reduce((n,r)=>n+r.frequency,0)
 const below=peers.reduce((n,r)=>n+(r.score<score?r.frequency:r.score===score?r.frequency/2:0),0)
 return String(9-[4,11,23,40,60,77,89,96].filter(limit=>below*100>=total*limit).length)
}
export function project(r:Row,peers:Peer[],wassce:(pct:number)=>string):Forecast{
 const {exam,subject,count,days,topics,latest,correct}=r
 const row:Forecast={exam:exam.toUpperCase(),subject,count,days,topics,latest,estimate:null,grade:null,range:null,reason:''}
 if(!eligible(r)){
  row.reason=r.age>30?'Refresh your practice in this subject.':'Aim for 20 different questions across 3 topics and 3 days.'
  return row
 }
 const point=rate(correct,count)
 row.estimate=Math.round(point*1000)/10
 if(exam==='nsmq'){row.reason='Competition practice only. NSMQ has no school grade.';return row}
 if(exam==='bece'&&(peers.length<5||peers.reduce((n,r)=>n+r.frequency,0)<50)){
  row.reason='BECE comparison needs at least 50 other active learners and varied scores.'
  return row
 }
 const grade=(value:number)=>exam==='bece'?stanine(value,peers):wassce(value*100)
 const [low,high]=bounds(count,correct).map(grade)
 row.grade=grade(point)
 row.range=high===low?high:high+'–'+low
 row.reason=exam==='bece'?'Relative to Brilla learners in this subject only.':'Brilla practice grading scale.'
 return row
}
export async function forecasts(db:D1Database,student:string,grade:(pct:number)=>string){
 const {results}=await db.prepare('WITH firsts AS ('+attempts+' AND a.user_id=? ) '+grouped+' ORDER BY exam,subject').bind(student).all<Row>()
 const ids=results.filter(r=>r.exam==='bece'&&eligible(r)).map(r=>r.subjectId)
 let peers:Peer[]=[]
 if(ids.length){
  const sql='WITH firsts AS ('+attempts+` AND a.user_id<>? AND e.slug='bece' AND s.id IN (SELECT value FROM json_each(?))), scores AS (`+grouped+`)
    SELECT subjectId, (correct+1.0)/(count+2) score, count(*) frequency FROM scores
    WHERE count>=20 AND topics>=3 AND days>=3 AND age<=30 GROUP BY subjectId,score`
  peers=(await db.prepare(sql).bind(student,JSON.stringify(ids)).all<Peer>()).results
 }
 return results.map(r=>project(r,peers.filter(p=>p.subjectId===r.subjectId),grade))
}
export async function coachReport(db:D1Database,student:string,grade:(pct:number)=>string):Promise<CoachReport>{
 const [saved,rows]=await Promise.all([readWeek(db,student),forecasts(db,student,grade)])
 return {week:sessionSummary(saved.snapshot),forecasts:rows}
}
