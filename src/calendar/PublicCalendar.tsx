import {TopicLinks} from '../growth/TopicLinks'
import {Link,useLocation} from 'react-router-dom';
import {displayDate,timing,type Schedule} from '../../shared/calendar';
import {QuickStart} from '../growth/QuickStart';
import {visibleGuides,studyPlans} from '../../shared/searchPages';
import {SubjectLinks} from '../growth/Challenge';
import {challenges} from '../growth/pilot';
import {useCalendar} from './useCalendar';

const guides=visibleGuides(import.meta.env.VITE_P101_GUIDES==='true');

export function Countdown({schedule,today}:{schedule:Schedule;today:string}){
 const t=timing(schedule,today);
 return <div className="mb-4">
 <p className="font-display text-2xl font-bold">{schedule.exam.toUpperCase()} 2027 · {t.label}</p>
 <p>School candidates · {displayDate(schedule.start)}{schedule.end?' – '+displayDate(schedule.end):' start'} · <a className="underline" target="_blank" rel="noreferrer" href={schedule.source}>{schedule.confirmed?'Confirmed dates':'Provisional dates'}</a></p>
 </div>
}

export default function PublicCalendar(){
 const {pathname,search}=useLocation();
 const {subjects,schedules,today,status}=useCalendar();
 const selected=schedules.find(s=>pathname==='/'+s.exam+'-2027');
 const title=selected?selected.exam.toUpperCase()+' 2027 preparation':pathname==='/exam-countdown'?'Ghana exam countdown':'Ghana exam timetable';
 const links=['/bece-2027','/wassce-2027','/exam-countdown','/exam-timetable'];
 return <main id="main-content" className="min-h-screen bg-slate-50 text-slate-900">
 <div className="mx-auto max-w-4xl px-4 py-8">
 <Link className="font-display text-xl font-bold text-emerald-800" to={'/'+search}>BrillaPrep</Link>
 <h1 className="my-5 font-display text-3xl font-bold md:text-5xl">{title}</h1>
 <nav className="mb-6 flex flex-wrap gap-x-5">{links.map((url,i)=><Link aria-current={url===pathname?'page':undefined} key={url} className="py-3 underline aria-[current=page]:font-bold" to={url+search}>{['BECE','WASSCE','Countdown','Timetable'][i]}</Link>)}</nav>
 {status==='offline'&&<p role="status">Live updates unavailable. Check the linked notices before planning.</p>}
 {(selected?[selected]:schedules).map(s=><section key={s.exam} className="mb-6 border-l-4 border-amber-400 bg-white p-5">
 <Countdown schedule={s} today={today}/>
 <Link className="mt-2 inline-flex min-h-12 items-center font-semibold text-emerald-800 underline" to={'/readiness?'+new URLSearchParams({exam:s.exam.toUpperCase(),subject:'Mathematics',quick:'1',...(new URLSearchParams(search).get('ref')?{ref:new URLSearchParams(search).get('ref')!}:{})})}>Try five {s.exam.toUpperCase()} maths questions</Link>
 <h2 className="mt-4 text-lg font-bold">{s.exam.toUpperCase()} practice questions and worked answers</h2>
 <nav aria-label={s.exam+' practice guides'} className="flex flex-wrap gap-x-5">{guides.filter(g=>g.exam.toLowerCase()===s.exam).map(g=><a className="py-3 underline" key={g.slug} href={g.path+search}>{g.subject} practice</a>)}</nav>
 <TopicLinks exam={s.exam.toUpperCase()}/>
 {selected&&<div className="my-4 rounded-xl bg-emerald-50 p-5">
   <h2 className="text-lg font-bold text-emerald-950">How to revise for {s.exam.toUpperCase()}</h2>
   <ol className="mt-3 list-decimal space-y-3 pl-5">{studyPlans[s.exam].map(line=><li key={line}>{line}</li>)}</ol>
 </div>}
 {challenges&&<SubjectLinks exam={s.exam.toUpperCase()} referral={new URLSearchParams(search).get('ref')}/>}
 {s.papers.length?s.papers.map(p=><div className="flex flex-wrap justify-between gap-2 border-t py-3" key={p.subjectId+p.title}>
 <strong className="min-w-0 break-words">{subjects.find(x=>x.id===p.subjectId)?.name} · {p.title}</strong><span>{displayDate(p.date)} · {p.date<today?'Past':timing({...s,papers:[p]},today,[p.subjectId]).label}</span></div>):
 <p>No individual paper dates listed yet. The window start may not be your first paper. Check with your school.</p>}
 <a className="inline-flex min-h-12 items-center font-semibold text-emerald-800 underline" href={'https://wa.me/?text='+encodeURIComponent('Prepare for '+s.exam.toUpperCase()+' 2027 with five free questions: https://brillaprep.org/'+s.exam+'-2027'+(new URLSearchParams(search).get('ref')?'?ref='+encodeURIComponent(new URLSearchParams(search).get('ref')!):''))}>Share on WhatsApp</a>
 </section>)}
 <section className="rounded-2xl bg-emerald-900 p-5 text-white"><h2 className="mb-3 text-xl font-bold">Try five free questions and review your answers</h2>
 <QuickStart key={pathname} initial={selected?.exam.toUpperCase()} /></section>
 </div></main>
}
