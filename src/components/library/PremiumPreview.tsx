import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {LockKeyhole} from 'lucide-react';
import {api} from '@/lib/api';
import {original,readingEnabled} from './readingPlan';

export const insightsEnabled=readingEnabled && import.meta.env.VITE_P1212_LIBRARY==='true';
type Sample={id:string;title:string;idea:string;exercise:string;freeId:string|null};

export function trackLesson(id:string,action:'pricing'|'read'|'answer'|'brie'|'practice'){
  if(insightsEnabled && original.test(id))
    void api.post('/growth/library-event',{id,action}).catch(()=>undefined);
}

export function ReadMarker({id}:{id:string}){
  useEffect(()=>{trackLesson(id,'read')},[id]);
  return null;
}

export function PremiumPreview({id}:{id:string}){
  const [lesson,set]=useState<Sample|null>();
  useEffect(()=>{
    let active=true;
    void api.get<Sample>('/growth/library-preview/'+id).then(r=>{
      if(active)set(r.success&&r.data?.id===id?r.data:null);
    }).catch(()=>{if(active)set(null)});
    return ()=>{active=false};
  },[id]);
  if(!lesson)return <p role="status">{lesson===null?'Preview unavailable. Return to the library to choose another lesson.':'Opening preview…'}</p>;
  return <article aria-label="Premium lesson preview" className="mx-auto max-w-2xl bg-white border-l-4 border-emerald-700 px-5 py-6 sm:p-10 text-neutral-900 leading-relaxed break-words">
    <p className="text-sm font-semibold text-emerald-800">BrillaPrep Originals · Free preview</p>
    <h2 className="mt-2 mb-6 text-2xl font-bold">{lesson.title}</h2>
    <h3 className="font-semibold">Key idea</h3>
    <p>{lesson.idea}</p>
    <section className="my-6 border-y border-neutral-200 py-5">
      <h3 className="font-semibold text-emerald-800">Try it yourself</h3>
      <p>{lesson.exercise}</p>
    </section>
    <p className="flex gap-2"><LockKeyhole aria-hidden className="shrink-0" size={20}/>Premium includes the worked example and model answer.</p>
    <div className="mt-5 flex flex-wrap gap-3">
      <Link className="rounded-lg bg-emerald-800 px-5 py-3 text-white font-semibold" to="/pricing" onClick={()=>trackLesson(id,'pricing')}>Compare plans</Link>
      {lesson.freeId&&<Link className="py-3 text-emerald-800 underline" to={'/library/'+lesson.freeId}>Read a free lesson on this topic</Link>}
    </div>
  </article>;
}
