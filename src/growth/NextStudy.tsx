import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '@/lib/api';
import {useExamStore} from '@/stores/examStore';
import {useAuthStore} from '@/stores/authStore';
import {track} from './Visit';

export type Activity={idle:number|null;paper:string|null};
type Access={status:string;daysRemaining:number};
type Gap={topic:string;subjectId:string;topicId:string;missed:number};
export function nextStudy(a:Activity,gap:Gap|undefined,correct:number,access?:Access,exam='bece'){
 const target=['wassce','bece','nsmq'].includes(exam)?exam.toUpperCase():exam.includes('igcse')?'IGCSE':'A-Level';
 const free='/readiness?quick=1&exam='+target+'&subject=Mathematics';
 if(a.idle===null)return {title:'Start with five questions in a subject you choose',link:'/practice?mode=drill&count=5&exam='+target,label:'Choose a subject'};
 if(a.paper)return {title:'Use your last paper to pick one skill to improve',link:'/past-papers/results/'+encodeURIComponent(a.paper),label:'Review my answers'};
 if(a.idle>=3){
  if(gap && gap.missed>0){
   const count=Math.min(5,gap.missed);
   return {title:'Welcome back. Start with '+gap.topic+' after '+a.idle+' days away.',
    label:'Review '+count+(count===1?' question':' questions'),
    link:'/exam/practice?'+new URLSearchParams({mode:'drill',subject:gap.subjectId,topic:gap.topicId,review:'1',count:String(count)}),free:'/my-plan'};
  }
  return {title:'Pick up your revision after '+a.idle+' days away',link:'/my-plan',label:'Resume my plan',free:'/practice?mode=drill&count=5'};
 }
 if(access?.status==='trial'&&access.daysRemaining>0&&access.daysRemaining<=3)
  return {title:correct+' correct answers this week · trial ends within '+access.daysRemaining+' day(s)',link:'/pricing',label:'Compare plans',free};
 if(access?.status==='expired')return {title:'Your paid plan has ended. Renew manually or keep practising for free.',link:'/pricing',label:'See renewal options',free};
 if(gap&&gap.missed>=2)return {title:'Missed '+gap.missed+' on '+gap.topic+'? Retry them or ask Brie about this topic.',label:'Try again',link:'/exam/practice?'+new URLSearchParams({mode:'drill',subject:gap.subjectId,topic:gap.topicId,review:'1',count:String(Math.min(5,gap.missed))}),brie:true};
 return null;
}

export function NextStudy({activity,gap,correct}:{activity:Activity;gap?:Gap;correct:number}){
 const student=useAuthStore(s=>s.user?.id);
 const key='study-snooze:'+student;
 const today=new Date().toISOString().slice(0,10);
 const [hidden,hide]=useState(()=>{try{return localStorage.getItem(key)===today}catch{return false}});
 const [plan,set]=useState<Access|null>();
 useEffect(()=>{
  if(hidden||activity.idle===null||activity.idle>=3||activity.paper)return;
  let live=true;
  void api.get<Access>('/subscriptions/status').then(r=>{if(live)set(r.data??null)}).catch(()=>{if(live)set(null)});
  return ()=>{live=false};
 },[student,activity,hidden]);
 const exam=useExamStore(s=>s.currentExamType);
 const tip=nextStudy(activity,gap,correct,plan??undefined,exam);
 if(hidden||!tip||(tip.brie&&plan===undefined))return null;
 return <aside className="rounded-xl border-l-4 border-emerald-800 bg-emerald-50 px-4 pt-3 text-emerald-950">
  <strong>{tip.title}</strong><div className="flex flex-wrap items-center gap-x-4 font-semibold underline">
   <Link className="py-3" to={tip.link} onClick={()=>{if(tip.link==='/pricing')void track('pricing')}}>{tip.label}</Link>
   {tip.free&&<Link className="py-3" to={tip.free}>{tip.free==='/my-plan'?'My study plan':tip.link==='/my-plan'?'Try a short drill':'Practise free'}</Link>}
   {tip.brie&&<Link className="py-3" to="/counselor" state={{revisionTopic:gap?.topic}}>Ask Brie</Link>}
   <button className="min-h-12" onClick={()=>{hide(true);try{localStorage.setItem(key,today)}catch{/* memory only */}}}>Not today</button>
  </div>
 </aside>;
}
