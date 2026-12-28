import {grade,subjectsFor,dailySet} from '../../shared/readiness';

type Exercise={exam:string;subject:string;day:string};
const active = ` FROM revision_sets s JOIN users u ON u.id=s.teacher
 WHERE s.code=? AND s.expires>CURRENT_TIMESTAMP AND u.role='teacher' AND u.status='approved' AND u.is_active=1`;

export async function exercises(db:D1Database,teacher:string){
 const rows=await db.prepare(`SELECT s.code,s.exam,s.subject,c.name AS classroom,s.expires,
 s.expires>CURRENT_TIMESTAMP AS active,
 (SELECT count(*) FROM revision_returns r WHERE r.code=s.code) AS participants,
 (SELECT json_group_object(topic,n) FROM (
 SELECT j.value AS topic,count(*) AS n FROM revision_returns r,json_each(r.missed) j
 WHERE r.code=s.code GROUP BY j.value HAVING count(*)>=2 ORDER BY n DESC)) AS gaps
 FROM revision_sets s LEFT JOIN classes c ON c.id=s.class_id AND c.teacher_id=s.teacher
 WHERE s.teacher=? ORDER BY active DESC,s.created DESC,s.rowid DESC LIMIT 20`).bind(teacher).all<{participants:number;gaps:string}>();
 return rows.results.map(r=>({...r,gaps:r.participants>=5?JSON.parse(r.gaps):null}));
}

export async function classAction(db:D1Database,user:string|null,input:unknown){
 if(!input||typeof input!=='object')return null;
 const {code,action,answers}=input as Record<string,unknown>;
 if(action==='create'&&user){
  let {exam,subject,classId}=input as Record<string,unknown>;
  let day=new Date().toISOString().slice(0,10);
  if(code!==undefined){
   if(typeof code!=='string')return null;
   const previous=await db.prepare('SELECT exam,subject,day,class_id FROM revision_sets WHERE code=? AND teacher=?').bind(code,user).first<Exercise & {class_id:string|null}>();
   if(!previous)return null;
   exam=previous.exam;subject=previous.subject;classId=previous.class_id;
   // Complement the five paired items, not just a new date with overlapping questions.
   const used=new Set(dailySet(previous.exam,previous.subject,previous.day).map(q=>q.prompt));
   for(let i=1;i<=32;i++){
    day=new Date(Date.parse(previous.day)-i*86400000).toISOString().slice(0,10);
    if(dailySet(previous.exam,previous.subject,day).every(q=>!used.has(q.prompt)))break;
   }
  }
  if((exam!=='BECE'&&exam!=='WASSCE')||typeof subject!=='string'||!subjectsFor(exam).includes(subject))return null;
  if(classId!=null&&(typeof classId!=='string'||!await db.prepare('SELECT id FROM classes WHERE teacher_id=? AND id=? AND is_active=1').bind(user,classId).first()))return null;
  return db.prepare(`INSERT INTO revision_sets(code,teacher,class_id,exam,subject,day)
    SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM revision_sets WHERE teacher=? AND expires>CURRENT_TIMESTAMP)<20 RETURNING code`)
    .bind(crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase(),user,classId??null,exam,subject,day,user).first();
 }
 if(typeof code!=='string'||!/^[A-F0-9]{12}$/.test(code))return null;
 if(action==='close'&&user)return db.prepare('UPDATE revision_sets SET expires=CURRENT_TIMESTAMP WHERE teacher=? AND code=? RETURNING code').bind(user,code).first();
 const exercise=await db.prepare('SELECT s.exam,s.subject,s.day'+active).bind(code).first<Exercise>();
 if(!exercise||!user)return exercise;
 const result=grade({...exercise,dayKey:exercise.day,answers:answers as number[]});
 if(!result)return null;
 const misses=result.topics.filter(t=>!t.score).map(t=>t.name);
 const saved=await db.prepare('INSERT INTO revision_returns(code,student,missed) SELECT s.code,?,?'+active+
 ' ON CONFLICT(code,student) DO NOTHING RETURNING code').bind(user,JSON.stringify(misses),code).first();
 return saved?{saved:true}:await db.prepare('SELECT 1 AS previous FROM revision_returns WHERE code=? AND student=?').bind(code,user).first();
}
