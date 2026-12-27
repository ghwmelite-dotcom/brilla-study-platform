import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
import type {Summary} from '../../shared/progress';
import {track} from './Visit';

export function Report({data:d}:{data:Summary}){
 const change=d.previous!==null&&d.accuracy!==null?d.accuracy-d.previous:null;
 return <article className="space-y-3 rounded-xl border-l-4 border-amber-400 bg-white p-5 text-slate-900">
  <h2 className="font-display text-xl font-bold">{d.exam.toUpperCase()} · {d.subject}</h2>
  <p>Seven days ending {d.through} · Ghana time</p>
  <p className="font-display text-3xl font-bold text-emerald-800">{d.correct} of {d.tried} correct</p>
  <p>{d.accuracy}% accuracy · {d.active} of 7 days studied</p>
  <p>{change===null?'No practice recorded in the previous seven days.':'Previous week: '+d.previous+'% on '+d.previousCount+' questions. Change: '+(change>0?'+':'')+change+' percentage points.'}</p>
  <p className="text-sm">Only the last answer to each question per day counts. Different sets can vary in difficulty. This is not a predicted exam grade.</p>
  <p><strong>Next step: </strong>{d.tried>d.correct?'Choose one missed question and explain the correction to someone at home.':'Try a timed set and explain how you solved the hardest question.'}</p>
 </article>;
}

export function ShareProgress({exam,subject}:{exam:string;subject:string}){
 const [snapshot,set]=useState<Summary>();
 const [link,save]=useState('');
 const [busy,lock]=useState(false);
 const [note,say]=useState('');
 async function manage(action:'preview'|'create'|'revoke'){
   lock(true);say('');
   try{
    const r=await api.post<{snapshot?:Summary;token?:string;revoked?:boolean}>('/growth/progress-link',{action,exam,subject,preview:snapshot});
    if(!r.success||!r.data)throw Error();
    if(r.data.revoked){save('');set(undefined);say('No active report link.')}
    else if(r.data.snapshot){set(r.data.snapshot);save('')}
    else if(r.data.token){
      save(location.origin+'/family-progress#'+r.data.token);
      void track('report_created');
    }else throw Error();
   }catch{say(action==='revoke'?'Could not confirm revocation. Try again.':'Check that you practised this subject this week, then preview again.')}
   finally{lock(false)}
 }
 return <details className="mt-4 border-t border-emerald-700">
   <summary className="cursor-pointer py-3 font-semibold">Share my progress with a parent</summary>
   <p>Anyone with your link can see this subject summary for 24 hours. No name, school or individual answers. Creating a link cancels your previous report for any subject.</p>
   <div className="flex flex-wrap gap-x-5">
    <button disabled={busy} className="py-3 underline" onClick={()=>manage('preview')}>Preview report</button>
    <button disabled={busy} className="py-3 underline" onClick={()=>manage('revoke')}>Revoke current report link</button>
   </div>
   {snapshot&&<Report data={snapshot}/>}
   {snapshot&&!link&&<button disabled={busy} className="mt-3 rounded-xl bg-amber-300 px-4 py-3 font-bold text-slate-950" onClick={()=>manage('create')}>Create 24-hour link</button>}
   {link&&<>
    <input aria-label="Private report link" className="mt-3 w-full rounded-lg p-3 text-slate-900" readOnly value={link} onFocus={e=>e.target.select()}/>
    <a className="inline-block py-3 underline" target="_blank" rel="noreferrer" href={'https://wa.me/?text='+encodeURIComponent('Here is my BrillaPrep practice summary. Please keep this 24-hour link private: '+link)}>Share report on WhatsApp</a>
   </>}
   <p role="status">{note}</p>
 </details>;
}

export default function FamilyProgress(){
 const [token]=useState(()=>location.hash.slice(1));
 const [data,set]=useState<Summary|null>();
 useEffect(()=>{
   history.replaceState(history.state,'','/family-progress');
   if(!/^[a-f0-9]{64}$/.test(token)){set(null);return}
   let active=true;
   void fetch((import.meta.env.VITE_API_URL||'/api')+'/growth/open-report',{
     method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
     headers:{'Content-Type':'application/json'},body:JSON.stringify({token})
   }).then(async r=>r.ok?(await r.json()).data:null).then(d=>{if(active)set(d??null)}).catch(()=>{if(active)set(null)});
   return ()=>{active=false};
 },[token]);
 return <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
  <div className="mx-auto max-w-xl space-y-5">
   <h1 className="font-display text-3xl font-bold">BrillaPrep practice report</h1>
   {data?<><Report data={data}/>
    <p>Ask the student to walk you through one question. They can keep studying for free. Premium adds more practice and coaching from Counselor Brie.</p>
    {import.meta.env.VITE_SPONSOR_CHECKOUT_ENABLED==='true'&&<p>To sponsor a plan, ask the student to use “Ask a parent to pay” on Pricing. Confirm the sender before paying by Mobile Money. Payment is separate and renewals are manual.</p>}
    <a className="inline-block py-3 font-semibold text-emerald-800 underline" href="/pricing" rel="noreferrer">Compare plans</a>
   </>:<p role="status">{data===null?'Report unavailable. Ask the student for a fresh link.':'Opening private report…'}</p>}
  </div>
 </main>;
}
