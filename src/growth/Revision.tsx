import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { grade,type Attempt } from '../../shared/readiness';
import { api } from '@/lib/api';
import { draftKey } from './Readiness';
import {ReturnClass,forgetClass,handoffEnabled,pendingClass} from './ClassHandoff';

import {StudyReport,readinessReport} from './StudyReport';
type Plan=Attempt & {version:string;completed:number};
export function draft(id:string):Attempt|null{
  try{
    const d=JSON.parse(localStorage.getItem(draftKey)||'null');
    return d?.expires>Date.now() && (!d.owner||d.owner===id) && grade(d) ? {exam:d.exam,subject:d.subject,answers:d.answers,...(d.dayKey?{dayKey:d.dayKey}:{})}:null;
  }catch{return null}
}

export function Revision({id}:{id:string}){
  const [saved,clear]=useState(()=>handoffEnabled?pendingClass(id):null);
  const [pending,offer]=useState(()=>saved?.attempt??draft(id));
  function discard(){
    if(saved){forgetClass(saved);clear(null)}
    else try{localStorage.removeItem(draftKey)}catch{/* unavailable */}
    offer(null);
  }
  const [plan,set]=useState<Plan|null>();
  const [busy,lock]=useState(false);
  const [error,warn]=useState('');
  useEffect(()=>{
    if(saved||location.hash==='#revision')document.getElementById('revision')?.scrollIntoView?.();
    if(!saved)return;
    const timer=setTimeout(()=>{forgetClass(saved);clear(null);offer(null)},Math.max(0,saved.expires-Date.now()));
    return ()=>clearTimeout(timer);
  },[saved]);
  useEffect(()=>{
    let alive=true;
    void api.get<Plan|null>('/growth/plan').then(r=>{
      if(!alive)return;
      if(r.success)set(r.data??null);
      else warn('Could not load your plan. Refresh to retry.');
    }).catch(()=>{if(alive)warn('Could not load your plan. Refresh to retry.')});
    return ()=>{alive=false};
  },[]);
  async function update(day?:number){
    lock(true);warn('');
    try{
      if(day===undefined && pending){
        const r=await api.post<Pick<Plan,'version'|'completed'>>('/growth/plan',{...pending,version:plan?.version});
        if(!r.data)throw Error();
        set({...pending,...r.data});offer(null);
        if(saved)forgetClass(saved);
        else try{localStorage.removeItem(draftKey)}catch{/* Private browsing */}
      }else if(day!==undefined && plan){
        const r=await api.post<{completed:number}>('/growth/plan',{version:plan.version,day,done:!(plan.completed & (1<<day))});
        if(!r.data)throw Error();
        set({...plan,...r.data});
      }
    }catch{warn('Could not save. Refresh to check progress and retry.')}
    finally{lock(false)}
  }
  const report=pending??plan;
  const result=plan&&grade(plan);
  if(!plan&&!pending&&!error)return <Link className="block py-3 font-semibold text-primary dark:text-primary-light" to="/readiness">Take a free readiness check for a 14-day revision plan →</Link>;
  return <section id="revision" className="scroll-mt-24 rounded-2xl bg-primary-50 p-6 text-neutral-900 space-y-4">
    <h2 className="font-display text-xl font-bold">Counselor Brie · 14-day revision</h2>
    {pending && <div><p>Is this your {pending.exam} {pending.subject} check ({grade(pending)?.total}/{pending.answers.length})?</p>
      <button disabled={busy||plan===undefined} className="mt-2 rounded-xl bg-primary px-5 py-3 text-white" onClick={()=>update()}>{plan?'Replace plan and reset progress':'Save to my account and start'}</button>
      <button className="p-3 underline" disabled={busy} onClick={discard}>Discard</button></div>}
    {saved&&<ReturnClass saved={saved}/>}
    {readinessReport&&report&&<StudyReport attempt={report}/>}
    {error && <p role="alert">{error}</p>}
    {plan && result && <>
      <p>{plan.exam} · {plan.subject} · {result.total}/{plan.answers.length}. {result.total===plan.answers.length?'Keep building speed.':'Start with '+result.topics[0].name+' ('+result.topics[0].score+'/'+(plan.answers.length/5)+').'} Tick each task after completing it.</p>
      <progress className="accent-primary w-full" aria-label="Tasks completed" max={14} value={plan.completed.toString(2).split('1').length-1}/>
      <details open><summary className="cursor-pointer py-3 font-semibold">{14-(plan.completed.toString(2).split('1').length-1)} days left</summary>
        {Array.from({length:14},(_,i)=>{
          const topic=result.topics[i%5].name;
          const task=i<5?topic+': review one worked example, then solve three questions.':i<10?topic+': attempt five questions without notes and correct your mistakes.':i<12?topic+': teach the method aloud and redo a missed question.':i===12?'Try a timed mixed set of 10 questions.':'Review your errors and repeat the readiness check.';
          return <label key={i} className="flex gap-3 py-3 items-center border-t border-primary-200 cursor-pointer"><input className="shrink-0 w-5 h-5 accent-primary" type="checkbox" disabled={busy} checked={!!(plan.completed&(1<<i))} onChange={()=>update(i)}/>Day {i+1} · {task}</label>;
        })}
      </details>
      <div className="flex gap-6 font-semibold text-primary"><Link to="/practice">Open practice</Link><Link to="/readiness">Retake check</Link></div>
    </>}
  </section>;
}
