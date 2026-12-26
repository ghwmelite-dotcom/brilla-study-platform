import { useState } from 'react';
import { Link } from 'react-router-dom';
import { exams, subjectsFor, questions, grade } from '../../shared/readiness';
import { useAuthStore } from '@/stores/authStore';
import { track } from './Visit';

export const draftKey='brilla:readiness:v1';
const action='inline-block rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-dark';

export default function Readiness(){
  const [exam,setExam]=useState<string>('WASSCE');
  const [subject,setSubject]=useState<string>('Mathematics');
  const [answers,setAnswers]=useState<number[]>([]);
  const [choice,select]=useState<number>();
  const [started,start]=useState(false);
  const [stored,save]=useState(false);
  const user=useAuthStore(s=>s.user);
  const subjects=subjectsFor(exam);
  const items=questions(exam,subject);
  const item=items[answers.length];
  const result=grade({exam,subject,answers});
  const ref=new URLSearchParams(location.search).get('ref');
  function next(){
    if(choice===undefined)return;
    const list=[...answers,choice];
    setAnswers(list);
    select(undefined);
    if(list.length===10){
      void track('finish');
      try{
        localStorage.setItem(draftKey,JSON.stringify({exam,subject,answers:list,expires:Date.now()+86400000,owner:user?.id}));
        save(true);
      }catch{save(false)}
    }
  }
  return <main className="min-h-screen bg-primary-50 px-4 py-10 text-neutral-900">
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/" className="font-display font-bold text-primary">BrillaPrep / Home</Link>
      <section className="space-y-6 rounded-2xl bg-white p-6 shadow-sm sm:p-10">
        {!started ? <>
          <h1 className="font-display text-3xl font-bold">What should you revise first?</h1>
          <p>Try 10 free foundation questions. See your score and topics to practise without signing up. This sample is not a predicted exam grade.</p>
          <label className="block">Exam<select className="mt-2 block w-full rounded-xl border p-3" value={exam} onChange={e=>{
            setExam(e.target.value);
            if(!subjectsFor(e.target.value).includes(subject))setSubject('Mathematics');
          }}>{exams.map(x=><option key={x}>{x}</option>)}</select></label>
          <label className="block">Subject<select className="mt-2 block w-full rounded-xl border p-3" value={subject} onChange={e=>setSubject(e.target.value)}>{subjects.map(x=><option key={x}>{x}</option>)}</select></label>
          <p aria-live="polite" className="border-l-4 border-primary pl-4 text-sm leading-6"><strong>Two questions each:</strong> {[...new Set(items.map(q=>q.topic))].join(', ')}.</p>
          <button className={action} onClick={()=>{start(true);void track('start')}}>Start free check</button>
        </> : result ? <>
          <h1 aria-live="polite" className="text-3xl font-bold">{exam} · {subject} — {result.total}/10</h1>
          <p>{result.total===10?'Full marks. Keep these skills sharp.':'Revise first: '+result.topics.filter(t=>t.score===result.topics[0].score).map(t=>t.name).join(', ')}</p>
          {result.total>0 && <p>Strongest: {result.topics.filter(t=>t.score===result.topics[4].score).map(t=>t.name).join(', ')}</p>}
          {result.topics.map(t=><div key={t.name} className="flex justify-between border-b pb-2"><span>{t.name}</span><strong>{t.score}/2</strong></div>)}
          <details><summary className="cursor-pointer py-3">Review answers</summary>{questions(exam,subject).map((q,i)=><p key={q.prompt} className="py-3">{q.prompt}<br/>Your choice: {q.options[answers[i]]} · Answer: {q.options[q.key]}</p>)}</details>
          {stored ? <><p>Open your student dashboard on this browser within 24 hours to save your result and start Counselor Brie’s 14-day plan.</p>
          <Link className={action} to={user?'/dashboard':'/register'+(ref?'?ref='+encodeURIComponent(ref):'')}>{user?'Go to my dashboard':'Register to save my plan'}</Link>
          {!user && <Link className="block text-primary underline" to="/login">Already registered? Sign in</Link>}</>:<p>Browser storage unavailable. Keep this page open to review your results.</p>}
        </> : <>
          <p className="font-semibold text-primary">{exam} / {subject} · {answers.length+1} of 10</p>
          <progress className="w-full accent-primary" value={answers.length} max={10} aria-label="Answered"/>
          <fieldset key={item.prompt}><legend aria-live="polite" className="mb-4 text-xl font-semibold">{item.prompt}</legend>
            {item.options.map((o,i)=><label key={o} className={'mb-3 flex cursor-pointer items-center gap-3 rounded-xl border p-4 '+(choice===i?'border-primary bg-primary-50':'')}>
              <input type="radio" name="answer" checked={choice===i} onChange={()=>select(i)}/>{o}</label>)}
          </fieldset>
          <button className={action+' disabled:opacity-50'} disabled={choice===undefined} onClick={()=>{next();document.querySelector('main')?.scrollIntoView?.()}}>{answers.length===9?'Show results':'Next question'}</button>
        </>}
      </section>
    </div>
  </main>;
}
