import { useState } from 'react';
import { exams } from '../../shared/readiness';
import {publicSubjects as subjectsFor} from './publicSubjects';

import {useCalendar} from '../calendar/useCalendar';
import {displayDate,timing} from '../../shared/calendar';
import {Link} from 'react-router-dom';
import {SubjectLinks} from './Challenge';
import {challenges} from './pilot';

function Campaign({exam,referral}:{exam:string;referral:string|null}){
 const {today,schedules,status}=useCalendar();
 const s=schedules.find(row=>row.exam===exam.toLowerCase());
 if(!s)return null;
 return <div className="mb-5 text-white">
 <p className="font-display text-2xl font-bold">{exam} 2027 · {timing(s,today).label}</p>
 <Link className="inline-block py-3 underline" to={'/'+s.exam+'-2027'+(referral?'?ref='+encodeURIComponent(referral):'')}>
 School exam window from {displayDate(s.start)}{!s.confirmed?' (provisional)':''} · View timetable</Link>
 {challenges&&<SubjectLinks exam={exam} referral={referral}/>}
 {status==='offline'&&<p>Live dates unavailable. Check the linked notice.</p>}
 </div>
}

export function QuickStart({initial='WASSCE',campaign=false}:{initial?:string;campaign?:boolean}){
 const [exam,set]=useState(initial);
 const ref=new URLSearchParams(location.search).get('ref');
 return <>{campaign&&<Campaign exam={exam} referral={ref}/>}
 <form action="/readiness" className="mx-auto grid max-w-3xl items-end gap-3 rounded-2xl bg-white p-4 text-left text-slate-900 sm:grid-cols-[1fr_1.5fr_auto]">
  <input type="hidden" name="quick" value="1"/>
  {ref && <input type="hidden" name="ref" value={ref}/>}
  <label className="min-w-0 font-semibold">Exam
   <select name="exam" value={exam} onChange={e=>set(e.target.value)} className="mt-1 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900">{exams.map(x=><option key={x}>{x}</option>)}</select>
  </label>
  <label className="min-w-0 font-semibold">Subject
   <select name="subject" key={exam} className="mt-1 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900">{subjectsFor(exam).map(x=><option key={x}>{x}</option>)}</select>
  </label>
  <button className="min-h-12 rounded-xl bg-emerald-800 px-5 font-bold text-white hover:bg-emerald-900">Start 5 free questions</button>
 </form></>;
}
