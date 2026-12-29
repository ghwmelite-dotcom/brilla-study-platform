import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '@/lib/api';
import {type Daily,studyWeek,milestone} from '../../shared/mission';
import {type TopicEvidence} from '../../shared/examReadiness';
import {track} from './Visit';
import {Preview} from './Preview';

type Props={row:TopicEvidence; today:string; days:number; weak?:string; exam:string; provisional:boolean;hidePreview?:boolean};
export function Mission({row,today,days,weak,exam,provisional,hidePreview=false}:Props){
  const [history,set]=useState<Daily[]|null>();
  const [retry,again]=useState(0);
  useEffect(()=>{
    let alive=true;
    const query=new URLSearchParams({exam,subject:row.subjectId});
    void api.get<Daily[]>('/growth/study-week?'+query).then(r=>{
      if(alive)set(Array.isArray(r.data)?r.data:null);
    }).catch(()=>{if(alive)set(null)});
    return ()=>{alive=false};
  },[exam,row.subjectId,today,retry]);
  if(history===null)return <button className="min-h-12 underline" onClick={()=>again(retry+1)}>Retry weekly report</button>;
  if(!history)return <p role="status">Checking practice days…</p>;
  const report=studyWeek(history,today);
  const note=milestone(days);
  const left=Math.max(0,5-report.days[6].tried);
  const hour=new Date().getUTCHours();
  const greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  const text='I practised '+row.subject+' on '+report.active+' of the last 7 days with BrillaPrep. Join me: '+location.origin+'/'+exam+'-2027?utm_source=whatsapp';
  return <div className="mt-4 rounded-xl bg-white p-4 text-slate-900">
    {note&&<p className="mb-2 border-l-4 border-amber-400 pl-3">{days} days {provisional?'(provisional)':''} · {note}</p>}
    <h3 className="font-display text-lg font-bold">{greeting}. Your {row.subject} mission</h3>
    <p>{left?'Try '+left+' more distinct questions today.':'Five questions done. Review your corrections.'} Aim for 80% or better on five or more questions each day.</p>
    <ol className="my-3 grid grid-cols-7 gap-1 text-center text-sm">
      {report.days.map(d=><li className="min-w-0" key={d.day}>
        <time dateTime={d.day}>{new Date(d.day).toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'})}</time>
        <span className={'mt-1 block break-words rounded py-2 '+(d.tried>=5&&d.correct/d.tried>=0.8?'bg-emerald-800 text-white':'bg-slate-100')}>{d.tried?d.correct+'/'+d.tried:'–'}</span>
      </li>)}
    </ol>
    <p>Last 7 days · {report.correct}/{report.tried} correct · {report.mastered}/7 daily goals met</p>
    {!hidePreview&&<Preview days={report.active} answers={report.tried} weak={weak}/>}
    {report.record&&<p className="font-semibold">Personal best for correct answers in one day over the last 90 days!</p>}
    {report.active>0&&<a target="_blank" rel="noreferrer" className="inline-block py-3 font-semibold text-emerald-800 underline" href={'https://wa.me/?text='+encodeURIComponent(text)} onClick={()=>void track('share_intent')}>Share my study days</a>}
    <Link className="block py-3 text-emerald-800 underline" to="#mistakes" onClick={()=>document.getElementById('mistakes')?.scrollIntoView()}>Review mistakes or set a reminder</Link>
  </div>;
}
