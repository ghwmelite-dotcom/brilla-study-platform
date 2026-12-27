import {useState} from 'react';
import './invite.css';
import {dailySet} from '../../shared/readiness';
import {track} from './Visit';

const messages={
 friend:'Can you solve this one?',
 class:'Class practice: compare your methods after the quiz.',
 school:'School challenge: try all five questions today.'
};
type Group=keyof typeof messages;
export function Invite({exam,subject,day,url}:{exam:string;subject:string;day:string;url:string}){
 const [group,set]=useState<Group>('friend');
 const [error,warn]=useState(false);
 const q=dailySet(exam,subject,day)[0];
 const options=q.options.map((s,i)=>'ABCD'[i]+'. '+s);
 const link=url+'&utm_campaign='+group;
 const text=[messages[group],exam+' · '+subject,q.prompt,...options,'Try five questions free: '+link].join('\n');
 function download(){
   const canvas=document.createElement('canvas');
   canvas.width=1080;canvas.height=1080;
   const c=canvas.getContext('2d');
   if(!c)return warn(true);
   c.fillStyle='#065f46';c.fillRect(0,0,1080,1080);
   c.font='bold 44px sans-serif';c.fillStyle='#facc15';
   c.fillText('BrillaPrep   /   '+exam+' '+subject,60,100,960);
   c.fillStyle='#ffffff';c.font='bold 50px sans-serif';
   let line='',y=230;
   for(const word of q.prompt.split(' ')){
     if(c.measureText(line+word).width>950){c.fillText(line,60,y);line='';y+=64}
     line+=word+' ';
   }
   c.fillText(line,60,y,950);
   c.font='44px sans-serif';
   options.forEach((option,i)=>c.fillText(option,60,510+95*i,950));
   c.fillStyle='#facc15';c.font='36px sans-serif';
   c.fillText('Try all five · '+day,60,945);
   c.fillText(link.split('&')[0],60,1010,950);
   const a=document.createElement('a');
   a.download='BrillaPrep-question-'+day+'.png';a.href=canvas.toDataURL();a.click();
 }
 return <details className="question-print mt-4 border-t border-current print:break-inside-avoid">
  <summary className="cursor-pointer py-3 font-semibold">Invite a friend, class or school</summary>
  <div className="rounded-xl bg-white p-4 text-slate-900">
   <p className="font-semibold">{exam} · {subject} · {day}</p>
   <p className="my-3 text-lg">{q.prompt}</p>
   {options.map(o=><p key={o}>{o}</p>)}
   <p className="hidden print:block">{url.split('&')[0]}</p>
   <div className="mt-4 flex flex-wrap items-center gap-x-5 print:hidden">
    <label>Invite a <select className="min-h-12 rounded-lg border px-3" value={group} onChange={e=>set(e.target.value as Group)}>
     {Object.keys(messages).map(k=><option key={k}>{k}</option>)}
    </select></label>
    <a className="py-3 font-bold text-emerald-800 underline" href={'https://wa.me/?text='+encodeURIComponent(text)} target="_blank" rel="noreferrer" onClick={()=>void track('question_share',false,subject)}>Share question on WhatsApp</a>
    <button className="py-3 underline" onClick={download}>Download question</button>
    <button className="py-3 underline" onClick={()=>window.print()}>Print question</button>
   </div>
   {link.includes('&ref=')&&<p className="text-sm print:hidden">The WhatsApp link includes a referral code.</p>}
   {error&&<p role="alert">Use Print question on this device.</p>}
  </div>
 </details>;
}
