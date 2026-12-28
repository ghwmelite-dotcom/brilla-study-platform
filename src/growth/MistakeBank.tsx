import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '@/lib/api';

import {Reading} from '@/components/library/Reading';
import {readingEnabled} from '@/components/library/readingPlan';
import {NextStudy,type Activity} from './NextStudy';
type Report={
 activity?:Activity;
 week:{answers:number;correct:number;days:number;today:number};
 topics:{subjectId:string;subject:string;topicId:string;topic:string;missed:number}[];
};

export function studyCalendar(time:string,now=new Date()){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return '';
 const stamp=now.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const start=new Date(now);
 const [hour,minute]=time.split(':').map(Number);
 start.setHours(hour,minute,0,0);
 if(start<=now)start.setDate(start.getDate()+1);
 const date=[start.getFullYear(),String(start.getMonth()+1).padStart(2,'0'),String(start.getDate()).padStart(2,'0')].join('');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BrillaPrep//Study//EN','BEGIN:VEVENT',
  'UID:revision-'+date+'@brillaprep.org','DTSTAMP:'+stamp,'DTSTART:'+date+'T'+time.replace(':','')+'00',
  'DURATION:PT10M','RRULE:FREQ=DAILY;COUNT=7','SUMMARY:BrillaPrep revision','URL:https://brillaprep.org/dashboard#mistakes',
  'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:Time to practise','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}

export function MistakeBank(){
 const [data,set]=useState<Report|null>();
 const [time,choose]=useState('18:00');
 const [retry,again]=useState(0);
 useEffect(()=>{
  let active=true;
  void api.get<Report>('/growth/revision').then(r=>{if(active)set(r.data??null)}).catch(()=>{if(active)set(null)});
  return ()=>{active=false};
 },[retry]);
 useEffect(()=>{
  if(data && location.hash==='#mistakes')document.getElementById('mistakes')?.scrollIntoView?.();
 },[data]);
 if(!data)return <div role="status">{data===null?<button className="min-h-12 underline" onClick={()=>again(retry+1)}>Retry weekly report</button>:'Checking your revision history…'}</div>;
 const {week:w,topics}=data;
 const calendar=studyCalendar(time);
 return <section id="mistakes" className="scroll-mt-24 space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900">
  {import.meta.env.VITE_P105_RETURN==='true'&&data.activity&&<NextStudy activity={data.activity} gap={topics[0]} correct={w.correct}/>}
  <h2 className="font-display text-xl font-bold">Your last seven days</h2>
  <p>{w.days} study days · {w.correct} of {w.answers} answers correct{w.answers>0?' ('+Math.round(100*w.correct/w.answers)+'%)':''}</p>
  <p className="border-l-4 border-emerald-700 pl-3">{w.today>=5?'Daily challenge complete.': 'Daily challenge: answer '+(5-w.today)+' more today.'} {topics.length?'Brie suggests starting with '+topics[0].topic+'.':'Keep your skills sharp.'} <Link className="font-semibold underline" to="/my-plan">My plan</Link></p>
  <h3 className="font-semibold">Mistake Bank</h3>
  {readingEnabled&&<Reading gaps={topics}/>}
  {topics.length?<><p className="text-sm">Your latest answer was incorrect. Answer correctly to clear it. Practice limits apply. Up to 30 topics from the past 180 days.</p>
   <ul className="divide-y">{topics.map(t=><li key={t.topicId}>
    <Link className="flex min-h-12 items-center justify-between gap-3 py-3 font-semibold text-emerald-800 underline" to={'/exam/practice?'+new URLSearchParams({mode:'drill',subject:t.subjectId,topic:t.topicId,review:'1',count:String(Math.min(5,t.missed))})}>
     <span>{t.subject} · {t.topic}</span><span className="shrink-0">Retry {Math.min(5,t.missed)}</span>
    </Link>
   </li>)}</ul></>:<p>No recent mistakes to revisit. <Link className="underline" to="/practice">Start practice</Link></p>}
  <details><summary className="cursor-pointer py-3 font-semibold">Set a study reminder</summary>
   <p>Import seven daily 10-minute sessions into your calendar. Times are local to your device. No emails.</p>
   <label>Study time <input type="time" className="my-2 min-h-12 rounded-lg border bg-white px-3" value={time} onChange={e=>choose(e.target.value)}/></label>
   {calendar && <a className="block py-3 font-semibold underline" download="BrillaPrep.ics" href={'data:text/calendar;charset=utf-8,'+encodeURIComponent(calendar)}>Download calendar reminders</a>}
  </details>
 </section>;
}
