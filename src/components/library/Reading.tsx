import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '@/lib/api';
import {useAuthStore} from '@/stores/authStore';
import type {LibraryResource} from '@/types';
import {original,validId,liteEnabled,type Focus} from './readingPlan';
import {RevisionNotes} from './ReaderTools';

export function Reading({gaps}:{gaps:Focus[]}){
 const student=useAuthStore(s=>s.user?.role==='student'?s.user.id:undefined);
 const [pos,choose]=useState(0);
 const list=gaps.filter(g=>g.missed>0).slice(0,3);
 const focus=list[pos]??list[0];
 if(!focus)return null;
 return <aside className="my-4 space-y-3 rounded-xl border-l-4 border-emerald-700 bg-emerald-50 p-4 text-left text-slate-900 print:hidden">
 <h2 className="font-display text-lg font-bold">Revise before you retry</h2>
 {list.length>1&&<select aria-label="Skill to revise" className="min-h-12 w-full rounded-lg border bg-white px-2" value={list.indexOf(focus)} onChange={e=>choose(Number(e.target.value))}>
 {list.map((g,i)=><option key={i} value={i}>{g.subject} · {g.topic}</option>)}</select>}
 <p>{focus.subject} · {focus.topic} — {focus.missed} missed</p>
 {liteEnabled&&<RevisionNotes key={focus.topic} topic={focus.topic}/>}
 <ReadingLink key={[student,focus.topicId,focus.card,focus.topic].join(':')} focus={focus} student={student}/>
 </aside>;
}

function ReadingLink({focus,student}:{focus:Focus;student?:string}){
 const {topicId,subjectId,card}=focus;
 const [match,set]=useState<LibraryResource|null>();
 useEffect(()=>{
  if(!student||card||!validId(topicId))return;
  let active=true;
  const params=new URLSearchParams({topicId:topicId!,accessLevel:'free',type:'document',limit:'12'});
  if(validId(subjectId))params.set('subjectId',subjectId!);
  void api.get<{resources:LibraryResource[]}>('/library/resources?'+params).then(r=>{
   if(active)set(r.data?.resources?.find(x=>x.topicId===topicId&&(!subjectId||x.subjectId===subjectId)&&original.test(x.id)&&x.accessLevel==='free')??null);
  }).catch(()=>{if(active)set(null)});
  return ()=>{active=false};
 },[student,card,topicId,subjectId]);
 const id=card||match?.id;
 const style='inline-block py-3 font-semibold text-emerald-900 underline';
 if(!student)return <p>Sign in as a student for library reading. Your corrections are available here.</p>;
 if(!card&&validId(topicId)&&match===undefined)return <p role="status">Finding a free lesson…</p>;
 return id?<Link className={style} to={'/library/'+id}>Related reading: {match?.title||'Open free Original'}</Link>
 :<p>No matched Original yet. <Link className={style} to="/library">Browse the library</Link></p>;
}
