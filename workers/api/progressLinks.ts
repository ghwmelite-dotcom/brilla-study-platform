import {progress} from '../../shared/progress';
import {isSchoolExam} from '../../shared/calendar';
import {weekSQL} from './studyWeek';
import type {Daily} from '../../shared/mission';

function hex(bytes:Uint8Array){
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
async function digest(token:string){
 return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
}

export async function manageProgress(db:D1Database,student:string,input:unknown){
 if(!input||typeof input!=='object')return null;
 const {action,exam,subject,preview}=input as Record<string,unknown>;
 if(action==='revoke'){
   await db.prepare('DELETE FROM progress_links WHERE student=?').bind(student).run();
   return {revoked:true};
 }
 if(typeof exam!=='string'||!isSchoolExam(exam)||typeof subject!=='string'||!subject||subject.length>128)return null;
 const examId='exam_'+exam;
 const row=await db.prepare('SELECT name FROM subjects WHERE id=? AND exam_type_id=? AND is_active=1')
   .bind(subject,examId).first<{name:string}>();
 if(!row)return null;
 const history=await db.prepare(weekSQL).bind(student,subject,examId).all<Daily>();
 const snapshot={exam,subject:row.name,...progress(history.results,new Date().toISOString().slice(0,10))};
 if(!snapshot.tried)return null;
 if(action==='preview')return {snapshot};
 if(action!=='create'||JSON.stringify(preview)!==JSON.stringify(snapshot))return null;
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));
 await db.prepare(`INSERT INTO progress_links(student,digest,snapshot,expires)
   VALUES(?,?,?,datetime('now','+24 hours')) ON CONFLICT(student) DO UPDATE SET
   digest=excluded.digest,snapshot=excluded.snapshot,expires=excluded.expires`)
   .bind(student,await digest(token),JSON.stringify(snapshot)).run();
 return {token};
}

export async function openProgress(db:D1Database,token:unknown){
 if(typeof token!=='string'||!(/^[a-f0-9]{64}$/).test(token))return null;
 const row=await db.prepare(`SELECT p.snapshot FROM progress_links p JOIN users u ON u.id=p.student
   WHERE p.digest=? AND p.expires>CURRENT_TIMESTAMP AND u.is_active=1 AND u.status='approved' AND u.role='student'`)
   .bind(await digest(token)).first<{snapshot:string}>();
 return row?JSON.parse(row.snapshot):null;
}
