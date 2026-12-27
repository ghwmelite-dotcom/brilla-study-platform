import { useState } from 'react';
import { exams, subjectsFor } from '../../shared/readiness';

export function QuickStart(){
 const [exam,set]=useState('WASSCE');
 const ref=new URLSearchParams(location.search).get('ref');
 return <form action="/readiness" className="mx-auto grid max-w-3xl items-end gap-3 rounded-2xl bg-white p-4 text-left text-slate-900 sm:grid-cols-[1fr_1.5fr_auto]">
  <input type="hidden" name="quick" value="1"/>
  {ref && <input type="hidden" name="ref" value={ref}/>}
  <label className="min-w-0 font-semibold">Exam
   <select name="exam" value={exam} onChange={e=>set(e.target.value)} className="mt-1 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900">{exams.map(x=><option key={x}>{x}</option>)}</select>
  </label>
  <label className="min-w-0 font-semibold">Subject
   <select name="subject" key={exam} className="mt-1 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900">{subjectsFor(exam).map(x=><option key={x}>{x}</option>)}</select>
  </label>
  <button className="min-h-12 rounded-xl bg-emerald-800 px-5 font-bold text-white hover:bg-emerald-900">Start 5 free questions</button>
 </form>;
}
