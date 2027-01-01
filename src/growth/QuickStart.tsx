import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { exams } from '../../shared/readiness';
import {publicSubjects as subjectsFor} from './publicSubjects';

import {useCalendar} from '../calendar/useCalendar';
import {displayDate,timing} from '../../shared/calendar';
import {Link} from 'react-router-dom';
import { DailyChallenge } from './DailyChallenge';
import {challenges} from './pilot';

type ChallengeToggle = { onChallengeToggle?: (open: boolean) => void };

function Campaign({exam,referral,onChallengeToggle}:{exam:string;referral:string|null} & ChallengeToggle){
 const {today,schedules,status}=useCalendar();
 const s=schedules.find(row=>row.exam===exam.toLowerCase());
 const challenge=challenges && <DailyChallenge exam={exam} day={today} referral={referral} onPicking={onChallengeToggle}/>;
 if(!s)return exam==='NSMQ' && challenge ? <div className="mb-5">{challenge}</div> : null;
 const {label}=timing(s,today);
 const countdown=label.match(/^(\d+) (.+)$/);
 const wassce=s.exam==='wassce';
 return <div className="mb-5 text-white">
 <p className={`mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border bg-gradient-to-r from-slate-900 px-3 py-2 font-display font-bold shadow-lg sm:gap-x-4 sm:px-5 sm:py-2.5 ${
   wassce ? 'border-amber-300/40 to-amber-400/10 text-[#ffda68] shadow-amber-400/10'
          : 'border-rose-300/40 to-rose-400/10 text-[#ff8984] shadow-rose-400/10'
 }`}>
   <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm min-[360px]:text-base sm:gap-2 sm:text-xl">
     <CalendarDays aria-hidden="true" className="size-4 sm:size-6" />
     <span className="text-white">{exam} 2027</span>
   </span>{' '}
   <span aria-hidden="true" className="text-lg opacity-70 sm:text-2xl">·</span>{' '}
   <span className="text-balance text-sm font-semibold min-[360px]:text-base sm:text-lg">
     {countdown ? <span className="inline-flex items-center gap-1 whitespace-nowrap sm:gap-2">
       <strong className="text-2xl leading-none tabular-nums min-[360px]:text-3xl sm:text-4xl">{countdown[1]}</strong>{' '}
       {countdown[2]}
     </span> : label}
   </span>
 </p>
 <Link className="inline-block py-3 underline" to={'/'+s.exam+'-2027'+(referral?'?ref='+encodeURIComponent(referral):'')}>
 School exam window from {displayDate(s.start)}{!s.confirmed?' (provisional)':''} · View timetable</Link>
 {challenge}
 {status==='offline'&&<p>Live dates unavailable. Check the linked notice.</p>}
 </div>
}

export function QuickStart({initial='WASSCE',campaign=false,onChallengeToggle}:{initial?:string;campaign?:boolean} & ChallengeToggle){
 const [exam,set]=useState(initial);
 const ref=new URLSearchParams(location.search).get('ref');
 return <>{campaign&&<Campaign exam={exam} referral={ref} onChallengeToggle={onChallengeToggle}/>}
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
