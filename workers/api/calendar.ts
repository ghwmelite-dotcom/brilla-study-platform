import {baseline,validateSchedule,type Calendar,type Schedule} from '../../shared/calendar';

export async function readCalendar(db:D1Database):Promise<Calendar>{
 const subjects=await db.prepare(`SELECT id,name,substr(exam_type_id,6) exam FROM subjects
 WHERE is_active=1 AND exam_type_id IN ('exam_bece','exam_wassce') ORDER BY name`).all<Calendar['subjects'][number]>();
 const rows=await db.prepare(`SELECT schedule FROM exam_calendar_versions v
 WHERE revision=(SELECT max(revision) FROM exam_calendar_versions WHERE exam=v.exam)`).all<{schedule:string}>();
 const versions=rows.results.map(r=>JSON.parse(r.schedule) as Schedule);
 return {subjects:subjects.results,schedules:baseline.map(s=>versions.find(v=>v.exam===s.exam)??s)};
}
export async function publish(db:D1Database,raw:unknown,editor:string){
 const calendar=await readCalendar(db);
 const input=validateSchedule(raw,new Set(calendar.subjects.filter(s=>s.exam===(raw as Schedule|null)?.exam).map(s=>s.id)));
 if(!input)return 'invalid';
 const revision=input.revision+1;
 const updated={...input,revision};
 const r=await db.prepare(`INSERT OR IGNORE INTO exam_calendar_versions(exam,revision,schedule,editor)
 SELECT ?,?,?,? WHERE (SELECT coalesce(max(revision),0) FROM exam_calendar_versions WHERE exam=?)=?`)
 .bind(input.exam,revision,JSON.stringify(updated),editor,input.exam,input.revision).run();
 return r.meta.changes===1?updated:'conflict';
}
