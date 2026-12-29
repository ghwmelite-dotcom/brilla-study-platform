import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '@/lib/api';
import {useExamPreferencesStore} from '@/stores/examPreferencesStore';
import {displayDate,isSchoolExam,timing,type SchoolExam} from '../../shared/calendar';
import {measure,type TopicEvidence} from '../../shared/examReadiness';
import {useCalendar} from './useCalendar';
import {programme} from '../../shared/revisionProgramme';
import {challenges,missions} from '../growth/pilot';
import {Mission} from '../growth/Mission';
import {Preview} from '../growth/Preview';
import {track} from '../growth/Visit';
import {SchoolWeek} from '../growth/SchoolWeek';
import {ShareProgress} from '../growth/ProgressReport';

export function ExamDesk({exam,student,hidePreview=false}:{exam:string;student:string;hidePreview?:boolean}){
 const year=useExamPreferencesStore(s=>s.preferences.find(p=>p.slug===exam)?.targetYear);
 if(!isSchoolExam(exam)||year&&year!==2027)return null;
 return <Desk key={student+exam} exam={exam} hidePreview={hidePreview}/>;
}

function Desk({exam,hidePreview}:{exam:SchoolExam;hidePreview:boolean}){
 const {today,schedules,status}=useCalendar();
 const schedule=schedules.find(s=>s.exam===exam);
 const [data,set]=useState<TopicEvidence[]|null>();
 const [choice,choose]=useState('');
 const [retry,again]=useState(0);
 useEffect(()=>{
  let active=true;
  void api.get<TopicEvidence[]>('/exam-evidence?exam='+exam).then(r=>{
   if(active)set(Array.isArray(r.data)?r.data:null);
  }).catch(()=>{if(active)set(null)});
  return ()=>{active=false};
 },[exam,today,retry]);
 if(!schedule||!data)return data===null?<button className="min-h-12 underline" onClick={()=>again(retry+1)}>Reload exam readiness</button>:null;
 if(!data.length)return <Link to="/my-plan">Set a study goal</Link>;
 const subjects=new Map(data.map(r=>[r.subjectId,r.subject]));
 const goals=data.filter(r=>r.goal);
 const selected=data.filter(r=>r.subjectId===choice);
 const fallback=data.find(x=>x.attempted)??data.find(x=>/^(core mathematics|mathematics|english language)$/i.test(x.subject))??data[0];
 const rows=selected.length?selected:goals.length?goals:data.filter(r=>r.subjectId===fallback.subjectId);
 const t=timing(schedule,today,rows.map(r=>r.subjectId));
 const m=measure(rows);
 const plan=programme(schedule,today,rows);
 const focus=plan?.topic;
 const missed=focus&&rows.filter(r=>r.subjectId===focus.subjectId&&r.attempted>r.correct)
   .sort((a,b)=>(b.attempted-b.correct)-(a.attempted-a.correct))[0];
 return <section aria-label="Exam readiness" className="rounded-2xl border-l-4 border-amber-400 bg-emerald-950 p-5 text-white md:p-7">
 <div className="flex flex-wrap items-center justify-between gap-4">
 <div><h2 className="font-display text-2xl font-bold">{exam.toUpperCase()} 2027 · {t.label}</h2>
 <Link className="inline-block py-3 underline" to={'/'+exam+'-2027'}>{t.next?subjects.get(t.next.subjectId)+' · '+t.next.title:'School exam window'} · {displayDate(t.date)}{schedule.confirmed?'':' (provisional)'}</Link></div>
 <label className="min-w-0">Readiness for
 <select className="block min-h-12 w-full max-w-full rounded-lg bg-white px-3 text-slate-900" value={selected.length?choice:goals.length?'':rows[0].subjectId} onChange={e=>choose(e.target.value)}>
 {goals.length>0&&<option value="">My study goals</option>}
 {[...subjects].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>
 {status==='offline'&&<p>Calendar offline. Check dates with your school.</p>}
 <p className="my-3 text-lg">{m.score===null?'Readiness needs 10 distinct questions across 3 topics.':'Practice readiness: '+m.score+'% · Suggested target: 85%'}</p>
 <p>{m.accuracy===null?'No recent answers':m.accuracy+'% accuracy'} · {m.covered} of {rows.length} topics tried · {m.weak.length} to revisit</p>
 <details><summary className="cursor-pointer py-3">How is readiness measured?</summary>
 Accuracy multiplied by the fraction of available topics tried. Only the latest recorded practice answer per question in the last 90 days counts. Topics below 70% are flagged. This is not a predicted exam grade.</details>
 {plan&&<div className="mt-3 border-t border-emerald-700 pt-4">
 <h3 className="text-lg font-bold">Brie’s revision guide · {plan.phase.name}</h3>
 <p>{plan.phase.task}</p>
 {missions&&focus&&<Mission hidePreview={hidePreview} key={focus.subjectId+today} weak={missed&&missed.attempted-missed.correct>=2?missed.topic:undefined} exam={exam} row={focus} today={today} days={t.days} provisional={!schedule.confirmed}/>}
 {!hidePreview&&!missions&&missed&&missed.attempted-missed.correct>=2&&<Preview weak={missed.topic}/>}
 {missions&&missed&&<Link className="inline-block py-3 underline" onClick={()=>void track('mission')} to={'/exam/practice?'+new URLSearchParams({mode:'drill',subject:missed.subjectId,topic:missed.topicId,review:'1',count:String(Math.min(5,missed.attempted-missed.correct))})}>Correct missed questions · {missed.topic}</Link>}
 {plan.remaining?<><p className="my-2">{plan.remaining} of {plan.goal} distinct practice questions left today{t.next?' for the next paper':''}.</p>
 <div className="flex flex-wrap gap-3">
 {plan.href!==plan.drill&&<Link className="inline-flex min-h-12 items-center underline" to={plan.href}>{plan.href==='/mock-exams'?'Choose a mock':'Browse past papers'}</Link>}
 <Link className="inline-flex min-h-12 items-center rounded-xl bg-amber-300 px-4 py-3 font-bold text-slate-950" onClick={()=>{if(missions)void track('mission')}} to={plan.drill}>
 {plan.topic.subject} · {plan.topic.topic} · Try {plan.count}</Link></div></>:<p>Today’s practice target is complete.</p>}
 <details><summary className="cursor-pointer py-3">My revision schedule</summary>
 {plan.timeline.map(p=><div className="flex flex-wrap justify-between gap-2 border-t border-emerald-700 py-3" key={p.name}>
 <strong>{p.name}</strong><span>{p.min===0?'From '+displayDate(schedule.start):displayDate(p.from<today?today:p.from)+' – '+displayDate(p.until)}</span></div>)}
 <p>Daily suggestions adapt to your answers. Practice limits still apply.</p></details>
 </div>}
 {import.meta.env.VITE_P103_REPORTS==='true'&&focus&&<ShareProgress key={focus.subjectId} subject={focus.subjectId} exam={exam}/>}
 {challenges&&<SchoolWeek exam={exam}/>}
 </section>
}
