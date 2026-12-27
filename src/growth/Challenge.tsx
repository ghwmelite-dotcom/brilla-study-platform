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

export function Scorecard({exam,subject,total,day,student,referral}:{
  exam:string;subject:string;total:number;day:string;student?:string;referral:string|null
}){
  const [code,set]=useState('');
  const [error,warn]=useState(false);
  useEffect(()=>{
    let active=true;
    if(student)void api.get<{referralCode:string}>('/affiliates/dashboard?summary=1')
      .then(r=>{if(active)set(r.data?.referralCode||'')}).catch(()=>{});
    return ()=>{active=false};
  },[student]);
  const url=location.origin+challengePath(exam,subject,day,student?code:referral)+'&utm_source=whatsapp';
  const title=exam+' · '+subject;
  const message='I scored '+total+'/5 in the '+title+' challenge on BrillaPrep. Try the same five questions free! '+url;
  function card(){
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=720;
    const ctx=canvas.getContext('2d');
    if(!ctx)return warn(true);
    ctx.fillStyle='#065f46';ctx.fillRect(0,0,1080,720);
    ctx.fillStyle='#ffffff';ctx.font='bold 48px sans-serif';
    ctx.fillText('BrillaPrep    /    '+day,64,100);
    ctx.fillText(title,64,200,940);
    ctx.fillStyle='#facc15';ctx.font='bold 180px sans-serif';
    ctx.fillText(total+' / 5',60,425);
    ctx.fillStyle='#ffffff';ctx.font='42px sans-serif';
    ctx.fillText('Try the same five questions free',64,540);
    ctx.fillText('brillaprep.org'+challengePath(exam,subject,day),64,630,940);
    const a=document.createElement('a');
    a.download='BrillaPrep-'+day+'.png';
    a.href=canvas.toDataURL();a.click();
  }
  return <aside className="rounded-xl bg-emerald-900 p-5 text-white">
    <p className="font-bold">{title} · {day}</p>
    <h1 aria-live="polite" className="my-3 font-display text-4xl text-amber-300">{total} / 5</h1>
    <p>Share your score and challenge a friend. {code?'Includes your Student Scout link.':''}</p>
    <div className="flex flex-wrap gap-x-5">
      <a className="py-3 font-bold underline" target="_blank" rel="noreferrer" onClick={()=>void track('share_intent')} href={'https://wa.me/?text='+encodeURIComponent(message)}>Share on WhatsApp</a>
      <button className="py-3 underline" onClick={card}>Download scorecard</button>
    </div>
    {import.meta.env.VITE_P102_INVITES==='true'&&<Invite exam={exam} subject={subject} day={day} url={url}/>}
    {error&&<p role="alert">Card unavailable on this device.</p>}
  </aside>;
}
