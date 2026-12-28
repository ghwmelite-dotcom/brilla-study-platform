import {useState,useEffect} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {ContinueClass,handoffEnabled} from './ClassHandoff';
import {useAuthStore} from '@/stores/authStore';
import {api} from '@/lib/api';
import {StudyReport,readinessReport} from './StudyReport';
import {dailySet,grade} from '../../shared/readiness';

type SetInfo={exam:string;subject:string;day:string};
const button='inline-block min-h-12 rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white';
export default function ClassPractice(){
 const {hash}=useLocation();
 return <Practice key={hash} initial={hash.slice(1)}/>;
}
function Practice({initial}:{initial:string}){
 const role=useAuthStore(s=>s.user?.role);
 const [code,edit]=useState(initial.toUpperCase());
 const [info,set]=useState<SetInfo>();
 const [answers,select]=useState<number[]>([]);
 const [message,say]=useState('');
 const [busy,wait]=useState(false);
 const [sent,done]=useState(false);
 useEffect(()=>{
  if(!/^[A-F0-9]{12}$/.test(initial.toUpperCase()))return;
  let live=true;
  wait(true);
  void api.post<SetInfo>('/growth/exercise',{code:initial.toUpperCase()}).then(r=>{
   if(live&&r.data)set(r.data);
   else if(live)say('Code unavailable. Check with your teacher.');
  }).catch(()=>{if(live)say('Could not connect. Try again.')}).finally(()=>{if(live)wait(false)});
  return ()=>{live=false};
 },[initial]);
 async function submit(){
  wait(true);
  try{
   const r=await api.post<{previous?:number}>('/growth/sets',{action:'submit',answers,code});
   if(!r.success)throw Error();
   done(true);say(r.data?.previous?'Your first result was already counted.':'Result shared.');
  }catch{say('Not confirmed. Retry or check whether the code has closed.')}finally{wait(false)}
 }
 const items=info?dailySet(info.exam,info.subject,info.day):[];
 const result=info&&grade({...info,dayKey:info.day,answers});
 const item=items[answers.length];
 return <main className="mx-auto my-8 max-w-2xl space-y-4 rounded-2xl border bg-white p-5 text-neutral-900">
  <h1 className="font-display text-2xl font-bold">Class practice</h1>
  <p role="status">{busy?'Please wait…':message}</p>
  {!info?<form className="flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();location.hash=code;location.reload()}}>
   <input aria-label="Teacher code" className="min-h-12 min-w-0 rounded-lg border px-3" required pattern="[0-9A-F]{12}" maxLength={12} placeholder="12-character code" value={code} onChange={e=>edit(e.target.value.trim().toUpperCase())}/>
   <button className={button} disabled={busy}>Open practice</button>
  </form>:<>{(!result||!readinessReport)&&<p>{info.exam} · {info.subject}</p>}
  {item&&<fieldset key={answers.length} className="space-y-3">
   <legend>{answers.length+1} / 5 · {item.prompt}</legend>
   {item.options.map((o,i)=><button key={i} className="block min-h-12 w-full rounded-lg border px-3 text-left hover:bg-emerald-50" onClick={()=>select([...answers,i])}>{o}</button>)}
  </fieldset>}
  {result&&<>{readinessReport&&info?<StudyReport attempt={{exam:info.exam,subject:info.subject,answers,dayKey:info.day}}/>:<h2 className="text-xl font-bold">{result.total} / 5 correct</h2>}
   {!role&&handoffEnabled&&info&&<ContinueClass code={code} attempt={{exam:info.exam,subject:info.subject,dayKey:info.day,answers}}/>}
   <details open={!handoffEnabled}><summary className="cursor-pointer py-3 font-semibold">Review answers</summary>
    {items.map((q,i)=><p className="py-2" key={i}>{answers[i]===q.key?'Correct':'Review'} · {q.prompt} <strong>{q.options[q.key]}</strong></p>)}
   </details>
   {role==='student'&&!sent&&<><p>Optional: share your first result. Brilla records it against your account. Your teacher sees group counts only.</p>
    <button className={button} disabled={busy} onClick={submit}>Share result with teacher</button></>}
   {!role&&!handoffEnabled&&<><p>Keep your code. After signing up, reopen the exercise and try again to share a result.</p><Link className={button} to="/register">Create free account</Link></>}
  </>}</>}
  <Link className="block py-3 underline" to={role?'/dashboard':'/'}>Back to BrillaPrep</Link>
 </main>;
}
