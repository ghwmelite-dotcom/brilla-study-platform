import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
import {steps,type Step} from '../../shared/activation';

const labels:Record<Step,string>={arrived:'First visit',engaged:'Interacted',first_answer:'Answered',quiz_result:'Viewed score',
 signup_open:'Opened signup',signup_submit:'Submitted form',limit:'Practice limit',elective:'Locked subject',plan:'Plan upgrade',paper:'Premium paper',essay:'AI essay grading',pricing:'Clicked pricing link',daily_start:'Daily challenge started',daily_finish:'Daily challenge finished',share_intent:'Share opened',mission:'Opened mission',preview:'Opened premium preview',sponsor_interest:'Sponsor options',guide_start:'Started guide quiz',question_share:'Opened question invitation',report_created:'Created parent link'};
type Row={step:Step;entry:string;device:string;automated:number;subject:string|null;browsers:number;registered:number;practiced:number;buyers:number};
type Data={stages:Row[];retention:{d:number;eligible:number;returned:number}[]};
export function buyerRate(browsers:number,buyers:number){
 return browsers>=10 && buyers>=0 && buyers<=browsers ? (100*buyers/browsers).toFixed(1)+'%' : 'Not enough data';
}
export function ActivationReport({refresh}:{refresh:boolean}){
 const [data,set]=useState<Data|null>();
 const [group,by]=useState<'step'|'entry'|'device'|'subject'>('step');
 useEffect(()=>{
  let alive=true;
  if(!refresh)void api.get<Data>('/admin/growth/activation').then(r=>{if(alive)set(r.data??null)}).catch(()=>{if(alive)set(null)});
  return ()=>{alive=false};
 },[refresh]);
 if(!data)return <p>{data===null?'Interaction report unavailable.':'Loading interaction report…'}</p>;
 const rows=data.stages.filter(r=>!r.automated && (group==='step'||r.step===(group==='subject'?'first_answer':'arrived')));
 const keys=group==='step'?steps:[...new Set(rows.map(r=>r[group]))];
 const engaged=(entry:string)=>data.stages.filter(r=>!r.automated&&r.entry===entry&&r.step==='engaged').reduce((n,r)=>n+r.browsers,0);
 const bots=data.stages.filter(r=>r.automated&&r.step==='arrived').reduce((n,r)=>n+r.browsers,0);
 return <section className="space-y-3 border-t border-admin-border pt-4">
  <h3 className="font-semibold">First actions · 30 days</h3>
  <p className="text-sm">{bots} suspected automated arrivals excluded. Interaction is a signal, not proof of identity. Steps may be skipped. Buyers made their first settled purchase after the action; this does not establish cause.</p>
  <label>Group by <select className="min-h-12 rounded-lg bg-admin-bg px-3" value={group} onChange={e=>by(e.target.value as typeof group)}>
   <option value="step">Action</option><option value="entry">Entry page</option><option value="device">Screen size</option><option value="subject">First subject answered</option></select></label>
  {group==='entry'&&<p>Interacted browsers by entry: {keys.map(k=>k+': '+engaged(k??'other')).join(' · ')}</p>}
  <div className="overflow-auto"><table className="w-full text-left text-sm whitespace-nowrap">
   <caption className="text-left">Buyer rate = buyers per browser, shown for groups of at least 10 browsers. Groups can overlap.</caption>
   <thead><tr>{['Group','Browsers','Registered','Practised','Buyers','Buyer rate'].map(k=><th className="pr-4" key={k}>{k}</th>)}</tr></thead>
   <tbody>{keys.map(k=><tr key={k}><th className="py-2 pr-4">{group==='step'?labels[k as Step]:k}</th>
    {(['browsers','registered','practiced','buyers'] as const).map(m=><td key={m}>{rows.reduce((n,r)=>n+(r[group]===k?r[m]:0),0)}</td>)}
    <td>{buyerRate(rows.reduce((n,r)=>n+(r[group]===k?r.browsers:0),0),rows.reduce((n,r)=>n+(r[group]===k?r.buyers:0),0))}</td></tr>)}</tbody>
  </table></div>
  <p>Practice on exact UTC day after signup · last 60 days, completed days only</p>
  {data.retention.map(r=><span className="inline-block pr-4" key={r.d}>Day {r.d}: {r.eligible?r.returned+'/'+r.eligible+' ('+Math.round(100*r.returned/r.eligible)+'%)':'Not enough data'}</span>)}
 </section>;
}
