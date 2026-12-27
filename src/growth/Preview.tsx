import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '@/lib/api';
import {useAuthStore} from '@/stores/authStore';
import {track} from './Visit';
import {previews} from './pilot';

export type Access={status:string;daysRemaining:number};
type Evidence={days?:number;answers?:number;weak?:string;paper?:{missed:number;total:number;seconds:number}};
export function offer(access:Access,e:Evidence){
  if(e.days!==undefined&&access.status==='trial'&&access.daysRemaining>0&&access.daysRemaining<=3)
    return 'Your trial has '+access.daysRemaining+' day'+(access.daysRemaining===1?'':'s')+' left. You’ve practised on '+(e.days??0)+' days this week and answered '+(e.answers??0)+' questions.';
  if(!['free','expired'].includes(access.status))return null;
  if(e.weak)return 'Try one worked example on '+e.weak+', explain the rule aloud and retry the missed questions. Premium adds on-demand coaching from Brie.';
  if((e.days??0)>=3)return 'You studied on '+e.days+' days this week. Premium includes unlimited question practice and more exam papers.';
  if(e.paper)return 'Want to practise another paper? Premium opens more papers and feedback options.';
  return null;
}

export function Preview(e:Evidence){
  const user=useAuthStore(s=>s.user);
  if(!previews||user?.role!=='student')return null;
  return <Options key={user.id} {...e}/>;
}
function Options(e:Evidence){
  const [access,set]=useState<Access>();
  const [hidden,hide]=useState(false);
  useEffect(()=>{
    let active=true;
    void api.get<Access>('/subscriptions/status').then(r=>{
      if(active&&r.success&&r.data)set(r.data);
    }).catch(()=>{});
    return ()=>{active=false};
  },[]);
  const message=access&&offer(access,e);
  if(hidden||!message)return null;
  return <aside className="my-4 border-l-4 border-amber-400 bg-emerald-50 px-4 py-2 text-emerald-950">
    <details onToggle={event=>{if(event.currentTarget.open)void track('preview')}}>
      <summary className="cursor-pointer py-3 font-semibold">{access?.status==='trial'?'Your trial and study progress':e.weak?'A coaching suggestion for '+e.weak:'See what Premium adds'}</summary>
      <p>{message}</p>
      <p className="mt-2 text-sm">Individual plans renew manually. You can keep studying for free.</p>
      <div className="flex flex-wrap gap-x-5 font-semibold">
        <Link className="py-3 underline" to="/pricing" onClick={()=>void track('pricing')}>Compare plans</Link>
        {import.meta.env.VITE_SPONSOR_CHECKOUT_ENABLED==='true'&&<Link className="py-3 underline" to="/pricing#sponsor-options" onClick={()=>void track('sponsor_interest')}>Ask a parent or sponsor</Link>}
        <button className="py-3 underline" onClick={()=>hide(true)}>Continue free</button>
      </div>
    </details>
  </aside>;
}
