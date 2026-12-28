import {useState} from 'react';
import {Link} from 'react-router-dom';
import {grade,type Attempt} from '../../shared/readiness';
import {api} from '@/lib/api';

export const handoffEnabled=import.meta.env.VITE_P111_HANDOFF==='true'&&import.meta.env.VITE_P104_CLASSES==='true';
const key='brilla:class-return:1';
const lifetime=86400000;
type Saved={attempt:Attempt;code:string;expires:number;owner?:string};
export function pendingClass(id:string):Saved|null{
 try{
  const raw=sessionStorage.getItem(key);
  if(!raw)return null;
  const d=JSON.parse(raw);
  if(!Number.isSafeInteger(d?.expires)||d.expires<=Date.now()||d.expires>Date.now()+lifetime||
    typeof d.code!=='string'||!/^[A-F0-9]{12}$/.test(d.code)||!d.attempt?.dayKey||!grade(d.attempt)){
   sessionStorage.removeItem(key);return null;
  }
  if(d.owner&&d.owner!==id)return null;
  const {exam,subject,dayKey,answers}=d.attempt;
  const saved={attempt:{exam,subject,dayKey,answers},code:d.code,owner:id,expires:d.expires};
  sessionStorage.setItem(key,JSON.stringify(saved));
  return saved;
 }catch{return null}
}
export function forgetClass(saved:Saved){
 try{if(JSON.parse(sessionStorage.getItem(key)||'null')?.code===saved.code)sessionStorage.removeItem(key)}catch{/* unavailable */}
}
export function ContinueClass({code,attempt}:{code:string;attempt:Attempt}){
 const [failed,warn]=useState(false);
 function keep(e:React.MouseEvent){
  try{sessionStorage.setItem(key,JSON.stringify({code,attempt,expires:Date.now()+lifetime}))}
  catch{e.preventDefault();warn(true)}
 }
 const ref=new URLSearchParams(location.search).get('ref');
 const query=ref?'?ref='+encodeURIComponent(ref):'';
 return <div className="space-y-3">
  <p>Keep your answers in this tab for 24 hours.</p>
  {failed&&<p role="alert">This browser cannot keep your answers. Keep this page open to review them.</p>}
  <Link onClick={keep} className="inline-block rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white" to={'/register'+query}>Create free account</Link>
  <p>Use email or Google. Sharing with your teacher is optional.</p>
  <Link onClick={keep} className="block py-3 underline" to={'/login'+query}>Sign in to keep my result</Link>
 </div>;
}
export function ReturnClass({saved}:{saved:Saved}){
 const [note,say]=useState('');
 const [busy,lock]=useState(false);
 const [sent,done]=useState(false);
 async function share(){
  lock(true);
  try{
   if(saved.expires<=Date.now())throw Error();
   const r=await api.post<{previous?:number}>('/growth/sets',{action:'submit',code:saved.code,answers:saved.attempt.answers});
   if(!r.success||!r.data)throw Error();
   done(true);say(r.data.previous?'Your first result was already counted.':'Result shared.');
  }catch{say('Not confirmed. Check the code is still open. Your private plan is separate.')}
  finally{lock(false)}
 }
 return <div className="my-3 border-l-4 border-emerald-800 pl-3">
  <p>Saving your plan does not share it. Your teacher can see participation and group topic counts only.</p>
  {!sent&&<button className="min-h-12 font-semibold underline" disabled={busy} onClick={share}>Share result with teacher</button>}
  <p role="status">{note}</p>
 </div>;
}
