import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {publicSubjects as subjectsFor} from './publicSubjects';
import {ghToday} from '../../shared/calendar';
import {api} from '@/lib/api';
import {track} from './Visit';
import {Invite} from './Invite';

export function challengePath(exam:string,subject:string,day:string,ref?:string|null){
  const query=new URLSearchParams({day});
  if(ref && /^[a-zA-Z0-9_-]{1,64}$/.test(ref))query.set('ref',ref);
  return '/challenge/'+exam.toLowerCase()+'/'+subject.toLowerCase().replace(/ /g,'-')+'?'+query;
}

export function SubjectLinks({exam,referral}:{exam:string;referral?:string|null}){
  return <details>
    <summary className="cursor-pointer py-3 font-bold">Today's five-question challenge</summary>
    <div className="flex flex-wrap gap-x-5">
      {subjectsFor(exam).map(subject=><Link key={subject} className="py-3 underline" to={challengePath(exam,subject,ghToday(),referral)}>{subject}</Link>)}
    </div>
  </details>;
}

export function Scorecard({exam,subject,total,day,student,referral,target,active}:{
  exam:string;subject:string;total:number;day:string;student?:string;referral:string|null
  target?:number;active:boolean
}){
  const [code,set]=useState('');
  const [input,name]=useState('');
  const [error,warn]=useState(false);
  const nickname=input.replace(/[^\p{L}\p{M} '-]/gu,'').trim().slice(0,20);
  useEffect(()=>{
    let current=true;
    if(student)void api.get<{referralCode:string}>('/affiliates/dashboard?summary=1')
      .then(r=>{if(current)set(r.data?.referralCode||'')}).catch(()=>{});
    return ()=>{current=false};
  },[student]);
  const base=location.origin+challengePath(exam,subject,day,student?code:referral);
  const invite=base+'&utm_source=whatsapp';
  const url=invite+'&beat='+total+'&utm_campaign='+(active?'school_wars_2027':'daily_quiz');
  const title=exam+' · '+subject;
  const line=total===5?'Can you match me?':'Can you beat me?';
  const message=[(nickname?nickname+' scored ':'I scored ')+total+'/5 on Brilla Prep · '+title+'.',line+' Try the same five questions free.',url].join('\n');
  async function card(){
    try{
      const {scoreImage}=await import('./scoreImage');
      const canvas=document.createElement('canvas');
      scoreImage(canvas,{day,exam,subject,total,nickname,url:url.replace('utm_source=whatsapp','utm_source=scorecard'),campaign:active});
      const a=document.createElement('a');
      a.download='BrillaPrep-'+exam+'-'+day+'.png';
      a.href=canvas.toDataURL('image/png');
      a.click();
      warn(false);
    }catch{warn(true)}
  }
  return <aside className="space-y-4 rounded-2xl bg-emerald-950 p-5 text-white sm:p-7">
    <p className="font-semibold text-emerald-100">{title} · {day}</p>
    <h1 aria-live="polite" className="text-5xl font-bold text-amber-300">{total} / 5</h1>
    {target!==undefined&&<p>{total===target?'You matched the target.':total>target?'You beat the target!':'Target to beat'} · {target}/5</p>}
    <p>Challenge a friend to the same five questions. {base.includes('ref=')?'Your invitation includes a referral link.':''}</p>
    <label className="block">Nickname on your invitation and card (optional)
      <input maxLength={20} autoComplete="off" value={input} onChange={e=>name(e.target.value)} placeholder="Use a nickname only" className="mt-2 w-full rounded-xl bg-white p-3 text-slate-900"/>
    </label>
    <p className="break-words text-sm text-emerald-100">{nickname||'My challenge score'} · {total}/5 · {line}</p>
    <div className="flex flex-wrap gap-3">
      <a className="rounded-xl bg-amber-300 px-4 py-3 font-bold text-emerald-950" target="_blank" rel="noreferrer"
        onClick={()=>{void track('share_intent');if(active)void track('wars_share',false,subject)}}
        href={'https://wa.me/?text='+encodeURIComponent(message)}>Share on WhatsApp</a>
      <button className="rounded-xl border border-emerald-200 px-4 py-3 font-bold" onClick={card}>Download Status card</button>
    </div>
    <p className="text-sm">The portrait card includes a QR code to this quiz.</p>
    {active&&<Link to="/school-wars" className="block py-3 font-semibold underline">Earn school points in signed-in practice</Link>}
    {import.meta.env.VITE_P102_INVITES==='true'&&<Invite exam={exam} subject={subject} day={day} url={invite}/>}
    {error&&<p role="alert">Card unavailable on this device. You can still share the quiz link.</p>}
  </aside>;
}
