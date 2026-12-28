import {useCallback,useEffect,useState} from 'react';
import {subjectsFor} from '../../shared/readiness';
import {api} from '@/lib/api';

type Row={code:string;exam:string;subject:string;participants:number;expires:string;classroom:string|null;active:number;gaps:Record<string,number>|null};
const control='min-h-12 max-w-full rounded-lg border bg-white px-3 text-neutral-900';
export function ClassRegister({classes}:{classes:{id:string;name:string}[]}){
 const [exam,setExam]=useState('BECE');
 const [subject,pick]=useState('Mathematics');
 const [classId,choose]=useState('');
 const [rows,set]=useState<Row[]>([]);
 const [message,say]=useState('');
 const [busy,wait]=useState(false);
 const refresh=useCallback(async()=>{
  const r=await api.get<Row[]>('/growth/sets');
  if(!r.data)throw Error();
  set(r.data);
 },[]);
 useEffect(()=>{void refresh().catch(()=>say('Could not load class practice.'))},[refresh]);
 async function change(action:string,code?:string){
  wait(true);
  try{
   const r=await api.post('/growth/sets',{action,code,exam,subject,classId:classId||null});
   if(!r.success)return say('Check the class or close an active set. Limit: 20 open sets.');
   say(action==='close'?'Code closed.':'New code ready. Share it below.');
   await refresh();
  }catch{say('Reload before trying again to check your latest codes.')}finally{wait(false)}
 }
 return <section className="mb-6 rounded-2xl border bg-white p-5 text-neutral-900">
  <h2 className="font-display text-xl font-bold">Free class practice</h2>
  <p>Five questions · seven days. Anyone with the code can practise. Class labels are private and do not enrol students.</p>
  <div className="my-4 flex flex-wrap gap-2">
   <select className={control} aria-label="Practice exam" value={exam} onChange={e=>{setExam(e.target.value);pick('Mathematics')}}><option>BECE</option><option>WASSCE</option></select>
   <select className={control} aria-label="Practice subject" value={subject} onChange={e=>pick(e.target.value)}>{subjectsFor(exam).map(s=><option key={s}>{s}</option>)}</select>
   <select className={control} aria-label="Private class label" value={classId} onChange={e=>choose(e.target.value)}><option value="">No class label</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
   <button className="min-h-12 rounded-lg bg-emerald-800 px-4 font-semibold text-white" disabled={busy} onClick={()=>change('create')}>Create practice code</button>
  </div>
  <p role="status">{message}</p>
  {rows.length>0&&<p className="text-sm">Latest 20 sets · gaps show after five returns when at least two students missed a topic. Follow-ups alternate between two versions.</p>}
  {rows.map(r=>{
   const link=location.origin+'/class-practice?utm_source=school#'+r.code;
   return <article key={r.code} className="border-t py-3">
    <strong>{r.classroom} {r.exam} · {r.subject} · {r.participants} returned</strong>
    <p><code className="tracking-wider">{r.code}</code> · {r.active?'Closes '+r.expires+' UTC':'Closed'}</p>
    {r.gaps&&<p>Review: {Object.entries(r.gaps).map(([k,n])=>k+' ('+n+')').join(', ')||'No shared gaps'}</p>}
    <div className="flex flex-wrap gap-3 font-semibold text-emerald-800 underline">
     {!!r.active&&<><a className="py-3" target="_blank" rel="noreferrer" href={'https://wa.me/?text='+encodeURIComponent(r.exam+' '+r.subject+' · Try five free questions: '+link)}>Share on WhatsApp</a>
     <button className="min-h-12" onClick={async()=>{try{await navigator.clipboard.writeText(link);say('Link copied.')}catch{say('Share code '+r.code+' instead.')}}}>Copy link</button>
     <button className="min-h-12" disabled={busy} onClick={()=>change('close',r.code)}>Close code</button></>}
     <button className="min-h-12" disabled={busy} onClick={()=>change('create',r.code)}>Create follow-up</button>
    </div>
   </article>;
  })}
 </section>;
}
