import {useState} from 'react';
import {api} from '@/lib/api';
import {useCalendar} from './useCalendar';
import {validateSchedule,type Schedule,type Calendar} from '../../shared/calendar';

function Edit({schedule,subjects}:{schedule:Schedule;subjects:Calendar['subjects']}){
 const [draft,set]=useState(schedule);
 const [notice,show]=useState('');
 const [busy,lock]=useState(false);
 const change=(values:Partial<Schedule>)=>{set({...draft,...values});show('')};
 const patch=(index:number,values:Partial<Schedule['papers'][number]>)=>change({papers:draft.papers.map((p,i)=>i===index?{...p,...values}:p)});
 const input='block min-h-12 w-full rounded-lg border border-slate-400 bg-white px-3 text-slate-900';
 async function save(){
  const data=validateSchedule(draft,new Set(subjects.map(s=>s.id)));
  if(!data)return show('Check the source, date range and paper titles. Duplicate papers are not allowed.');
  if(!window.confirm('Publish this '+draft.exam.toUpperCase()+' schedule for all students?'))return;
  lock(true);
  try{
   const r=await api.put<Schedule>('/admin/exam-calendar',data);
   if(!r.data)return show(r.error||'Unable to publish. Reload and retry.');
   set(r.data);show('Published revision '+r.data.revision);
  }catch{show('Unable to confirm. Reload before retrying.')}
  finally{lock(false)}
 }
 return <form onSubmit={e=>{e.preventDefault();void save()}} className="my-5 rounded-xl bg-white p-5 text-slate-900">
 <fieldset disabled={busy} className="min-w-0 space-y-4">
 <legend className="text-xl font-bold">{draft.exam.toUpperCase()} 2027 · revision {draft.revision}</legend>
 <div className="grid gap-4 sm:grid-cols-2">
 <label>Starts<input className={input} required type="date" min="2027-01-01" max="2027-12-31" value={draft.start} onChange={e=>change({start:e.target.value})}/></label>
 <label>Ends<input className={input} required={draft.confirmed} type="date" min={draft.start} max="2027-12-31" value={draft.end} onChange={e=>change({end:e.target.value})}/></label></div>
 <label className="block">Source URL<input required className={input} type="url" value={draft.source} onChange={e=>change({source:e.target.value})}/></label>
 <label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={draft.confirmed} onChange={e=>change({confirmed:e.target.checked})}/>I verified the dates and papers against WAEC Ghana or GES.</label>
 <p>Confirmed schedules need both dates and a WAEC Ghana or GES link. Remove papers before returning to provisional status.</p>
 {draft.papers.map((p,i)=><div key={i} className="grid gap-2 md:grid-cols-4">
 <label>Subject<select className={input} required value={p.subjectId} onChange={e=>patch(i,{subjectId:e.target.value})}><option value="">Select</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <label>Paper title<input className={input} required maxLength={100} value={p.title} onChange={e=>patch(i,{title:e.target.value})}/></label>
 <label>Paper date<input className={input} required min={draft.start} max={draft.end} type="date" value={p.date} onChange={e=>patch(i,{date:e.target.value})}/></label>
 <button type="button" className="min-h-12 underline" onClick={()=>change({papers:draft.papers.filter((_,j)=>i!==j)})}>Remove paper {i+1}</button></div>)}
 <div className="flex flex-wrap gap-3">{draft.confirmed&&<button className="min-h-12 underline" type="button" onClick={()=>change({papers:[...draft.papers,{subjectId:'',title:'',date:draft.start}]})}>Add paper</button>}
 <button className="min-h-12 rounded-lg bg-emerald-800 px-4 text-white">Publish schedule</button></div>
 <p role="status">{notice}</p>
 </fieldset></form>
}
export default function Editor(){
 const {schedules,subjects,status}=useCalendar();
 return <main><h1 className="text-2xl font-bold">Ghana school exam calendar</h1>
 {status==='offline'&&<p role="alert">Calendar unavailable. Reload before publishing.</p>}
 {subjects.length?schedules.map(s=><Edit key={s.exam} schedule={s} subjects={subjects.filter(t=>t.exam===s.exam)}/>):<p>Waiting for subject list…</p>}</main>
}
