import {Reading} from '@/components/library/Reading';
import {readingEnabled,suggest} from '@/components/library/readingPlan';
import { worked } from './worked';
import {StudyReport,readinessReport} from './StudyReport';
import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import {Scorecard,challengePath} from './Challenge';
import {Invite} from './Invite';
import {challenges} from './pilot';
import {targetScore,warsDay} from '../../shared/wars';
import {ghToday} from '../../shared/calendar';
import {challengeDay,dailySet} from '../../shared/readiness';
import { exams, sample, grade } from '../../shared/readiness';
import {publicSubjects as subjectsFor} from './publicSubjects';
import { useAuthStore } from '@/stores/authStore';
import { track } from './Visit';

export const draftKey='brilla:readiness:v1';
const action='inline-block rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-dark';

export default function Readiness(){
  const params=new URLSearchParams(location.search);
  const route=useParams();
  const daily=!!route.exam;
  const [today]=useState(ghToday);
  const dayKey=daily?(params.get('day')??today):undefined;
  const initial=exams.find(e=>e===(daily?route.exam?.toUpperCase():params.get('exam')));
  const selected=initial && subjectsFor(initial).find(s=>daily?s.toLowerCase().replace(/ /g,'-')===route.subject:s===params.get('subject'));
  const valid=!daily||!!(initial&&['BECE','WASSCE','NSMQ'].includes(initial)&&selected&&challengeDay(dayKey)&&dayKey<=today);
  const quick=valid&&!!selected && (daily||params.get('quick')==='1');
  const size=quick?5:10;
  const [exam,setExam]=useState<string>(initial||'WASSCE');
  const [subject,setSubject]=useState<string>(selected||'Mathematics');
  const [answers,setAnswers]=useState<number[]>([]);
  const [choice,select]=useState<number>();
  const campaign=!!(challenges&&warsDay(today));
  const target=targetScore(params.get('beat'));
  const invited=params.get('utm_campaign')==='school_wars_2027'&&['whatsapp','scorecard'].includes(params.get('utm_source')||'');
  const [started,start]=useState(quick);
  useEffect(()=>{if(started){void track('start',false,subject,exam);if(daily)void track('daily_start',false,subject)}},[started,daily,subject,exam]);
  useEffect(()=>{
    if(valid&&campaign&&daily&&started){
      void track('wars_start',false,subject);
      if(invited)void track('wars_invited',false,subject);
    }
  },[campaign,daily,started,invited,subject,valid]);
  const [stored,save]=useState(false);
  const user=useAuthStore(s=>s.user);
  const subjects=subjectsFor(exam);
  if(!valid)return <main className="p-8">Challenge unavailable. <Link to="/exam-countdown" className="underline">Choose a challenge</Link></main>;
  const items=dayKey?dailySet(exam,subject,dayKey):sample(exam,subject,size);
  const item=items[answers.length];
  const result=answers.length===size?grade({exam,subject,answers,dayKey}):null;
  const ref=new URLSearchParams(location.search).get('ref');
  function next(){
    if(choice===undefined)return;
    const list=[...answers,choice];
    setAnswers(list);
    select(undefined);
    if(list.length===1)void track('first_answer',false,subject);
    if(list.length===size){
      void track('finish',false,subject,exam);
      if(daily)void track('daily_finish',false,subject);
      if(daily&&campaign){
        void track('wars_finish',false,subject);
        if(invited)void track('wars_rematch',false,subject);
      }
      void track('quiz_result',false,subject);
      try{
        localStorage.setItem(draftKey,JSON.stringify({exam,subject,answers:list,dayKey,expires:Date.now()+86400000,owner:user?.id}));
        save(true);
      }catch{save(false)}
    }
  }
  return <main className="min-h-screen bg-primary-50 px-4 py-10 text-neutral-900">
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/" className="font-display font-bold text-primary">BrillaPrep / Home</Link>
      <section className="space-y-6 rounded-2xl bg-white p-6 shadow-sm sm:p-10">
        {campaign&&!result&&<Link to={'/school-wars'+(ref&&/^[a-z0-9_-]{1,64}$/i.test(ref)?'?ref='+ref:'')} className="block rounded-xl bg-emerald-950 px-4 py-3 text-white">
          <strong className="text-amber-300">Brilla School Wars · Day {warsDay(today)}/30</strong>
          <span className="block">{daily?'View the school league':'Take a free five-question challenge'}</span></Link>}
        {daily&&target!==undefined&&!result&&<p className="font-semibold">Friendly target · {target}/5. {target===5?'Can you match it?':'Can you beat it?'}</p>}
        {daily&&!result&&<p className="border-l-4 border-amber-400 pl-3 font-bold">Daily challenge · {dayKey}</p>}
        {!started ? <>
          <h1 className="font-display text-3xl font-bold">What should you revise first?</h1>
          <p>Try 10 free foundation questions. See your score and topics to practise without signing up. This sample is not a predicted exam grade.</p>
          <label className="block">Exam<select className="mt-2 block w-full rounded-xl border p-3" value={exam} onChange={e=>{
            setExam(e.target.value);
            if(!subjectsFor(e.target.value).includes(subject))setSubject('Mathematics');
          }}>{exams.map(x=><option key={x}>{x}</option>)}</select></label>
          <label className="block">Subject<select className="mt-2 block w-full rounded-xl border p-3" value={subject} onChange={e=>setSubject(e.target.value)}>{subjects.map(x=><option key={x}>{x}</option>)}</select></label>
          <p aria-live="polite" className="border-l-4 border-primary pl-4 text-sm leading-6"><strong>Two questions each:</strong> {[...new Set(items.map(q=>q.topic))].join(', ')}.</p>
          <button className={action} onClick={()=>{start(true)}}>Start free check</button>
        </> : result ? <>
          {dayKey?<Scorecard target={target} active={campaign} key={user?.id} exam={exam} subject={subject} total={result.total} day={dayKey} student={user?.role==='student'?user.id:undefined} referral={ref}/>:<h1 aria-live="polite" className="text-3xl font-bold">{exam} · {subject} — {result.total}/{size}</h1>}
          {readinessReport?<StudyReport attempt={{exam,subject,answers,dayKey}}/>:<p>{result.total===size?'Full marks. Keep these skills sharp.':'Revise first: '+result.topics.filter(t=>t.score===result.topics[0].score).map(t=>t.name).join(', ')}</p>}
          {result.topics[4].score>result.topics[0].score && <p>Strongest: {result.topics.filter(t=>t.score===result.topics[4].score).map(t=>t.name).join(', ')}</p>}
          {dayKey&&stored&&<Link className={action} to={user?'/dashboard#revision':'/register'+(ref?'?ref='+encodeURIComponent(ref):'')}>{user?'Start my revision plan':'Register to save my plan'}</Link>}
          {!readinessReport&&result.topics.map(t=><div key={t.name} className="flex justify-between border-b pb-2"><span>{t.name}</span><strong>{t.score}/{size/5}</strong></div>)}
          <details open={quick}><summary className="cursor-pointer py-3">Review answers</summary>{items.map((q,i)=><p key={q.prompt} className="py-3">{q.prompt}<br/>Your choice: {q.options[answers[i]]} · Answer: {q.options[q.key]}{quick && !daily && <span className="block text-sm text-slate-700">{worked(exam,subject,i)}</span>}</p>)}</details>
          {readingEnabled&&<Reading gaps={suggest(exam,items.map(q=>({...q,subject})),answers)}/>}
          {stored ? <><p>Open your student dashboard on this browser within 24 hours to save your result and start Counselor Brie’s 14-day plan.</p>
          {!dayKey&&<Link className={action} to={user?'/dashboard':'/register'+(ref?'?ref='+encodeURIComponent(ref):'')}>{user?'Go to my dashboard':'Register to save my plan'}</Link>}
          {!user && <Link className="block text-primary underline" to="/login">Already registered? Sign in</Link>}</>:<p>Browser storage unavailable. Keep this page open to review your results.</p>}
        </> : <>
          <p className="font-semibold text-primary">{exam} / {subject} · {answers.length+1} of {size}</p>
          <progress className="w-full accent-primary" value={answers.length} max={size} aria-label="Answered"/>
          {dayKey&&!answers.length&&import.meta.env.VITE_P102_INVITES==='true'&&<Invite exam={exam} subject={subject} day={dayKey} url={location.origin+challengePath(exam,subject,dayKey,user?null:ref)+'&utm_source=whatsapp'}/>}
          <fieldset key={item.prompt}><legend aria-live="polite" className="mb-4 text-xl font-semibold">{item.prompt}</legend>
            {item.options.map((o,i)=><label key={o} className={'mb-3 flex cursor-pointer items-center gap-3 rounded-xl border p-4 '+(choice===i?'border-primary bg-primary-50':'')}>
              <input type="radio" name="answer" checked={choice===i} onChange={()=>select(i)}/>{o}</label>)}
          </fieldset>
          <button className={action+' disabled:opacity-50'} disabled={choice===undefined} onClick={()=>{next();document.querySelector('main')?.scrollIntoView?.()}}>{answers.length===size-1?'Show results':'Next question'}</button>
        </>}
      </section>
    </div>
  </main>;
}
