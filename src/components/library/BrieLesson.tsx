import {Link} from 'react-router-dom';
import {useState} from 'react';
import {useCounselorStore} from '@/stores/counselorStore';
import {original} from './readingPlan';

export type Lesson={id:string;topic:string;title:string;subject:string};
export function safeLesson(raw:unknown):Lesson|null{
 if(!raw||typeof raw!=='object')return null;
 const r=raw as Record<string,unknown>;
 const valid=(s:unknown):s is string=>typeof s==='string'&&s.length<=120&&s.trim().length>0&&!/[\r\n<>]/.test(s);
 if(!valid(r.id)||!original.test(r.id)||!valid(r.title)||!valid(r.topic)||!valid(r.subject))return null;
 return {id:r.id,title:r.title,topic:r.topic,subject:r.subject};
}
export function BrieLesson({lesson}:{lesson:Lesson}){
 const {startConversation,openCounselor,isLoading}=useCounselorStore();
 const [busy,set]=useState(false);
 const [failed,warn]=useState(false);
 const prompt='I am revising '+lesson.subject+' — '+lesson.topic+' with the BrillaPrep Original “'+lesson.title+'”. Explain the topic with a new worked example, then ask me one question. Wait for my attempt. You have only the title and topic, not the lesson text.';
 return <section className="rounded-xl border-l-4 border-emerald-800 bg-emerald-50 p-4 text-slate-900">
 <h2 className="font-display text-xl font-bold">Study this lesson with Brie</h2>
 <p className="my-3">{prompt}</p>
 <p className="text-sm">Starts a new academic chat using the message above. Normal AI limits apply.</p>
 <div className="flex flex-wrap items-center gap-3 pt-3">
 <button disabled={busy||isLoading} className="min-h-12 rounded-xl bg-emerald-800 px-4 font-semibold text-white" onClick={async()=>{
  if(busy||isLoading)return;
  set(true);warn(false);
  try{
   await startConversation('academic',prompt);
   const state=useCounselorStore.getState();
   if(state.error||!state.currentConversation)warn(true);
   else openCounselor('academic');
  }catch{warn(true)}finally{set(false)}
 }}>{busy?'Starting…':'Send to Brie'}</button>
 <Link className="py-3 underline" to={'/library/'+lesson.id}>Return to reading</Link></div>
 {failed&&<p role="alert">Brie could not finish. Check your conversations before retrying.</p>}
 </section>;
}
