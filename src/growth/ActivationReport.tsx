import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
import {steps,type Step} from '../../shared/activation';

const labels:Record<Step,string>={arrived:'First visit',engaged:'Interacted',first_answer:'Answered',quiz_result:'Viewed score',
 signup_open:'Opened signup',signup_submit:'Submitted form',limit:'Practice limit',elective:'Locked subject',plan:'Plan upgrade',paper:'Premium paper',essay:'AI essay grading',pricing:'Clicked pricing link',daily_start:'Daily challenge started',daily_finish:'Daily challenge finished',share_intent:'Share opened',mission:'Opened mission',preview:'Opened premium preview',sponsor_interest:'Sponsor options',guide_start:'Started guide quiz',question_share:'Opened question invitation',report_created:'Created parent link',
 wars_start:'School Wars · started',wars_finish:'School Wars · finished',wars_share:'School Wars · WhatsApp opened',
 wars_invited:'School Wars · invitation opened',wars_rematch:'School Wars · invited quiz finished',wars_practice:'School Wars · opened school practice'};
type Row={step:Step;entry:string;device:string;automated:number;subject:string|null;browsers:number;registered:number;practiced:number;buyers:number};
type Data={stages:Row[];retention:{d:number;eligible:number;returned:number}[]};
const minimum = 10;
export function buyerRate(browsers:number,buyers:number){
 return Number.isSafeInteger(browsers) && Number.isSafeInteger(buyers) &&
   browsers>=minimum && buyers>=0 && buyers<=browsers ? (100*buyers/browsers).toFixed(1)+'%' : 'Not enough data';
}
type Totals = Pick<Row,'browsers'|'registered'|'practiced'|'buyers'>;
function totals(rows:Row[]):Totals {
 const sum:Totals = {browsers:0,registered:0,practiced:0,buyers:0};
 for(const row of rows){
   sum.browsers+=row.browsers;
   sum.registered+=row.registered;
   sum.practiced+=row.practiced;
   sum.buyers+=row.buyers;
 }
 return sum;
}

function RateLine({label,base,count}:{label:string;base:number;count:number}){
 const rate=buyerRate(base,count);
 const valid=rate!=='Not enough data';
 return <li className="space-y-1 py-2">
   <div className="flex flex-wrap justify-between gap-x-4">
     <span>{label}:</span>{' '}
     <span className="tabular-nums">{valid && count+' / '+base+' · '}<strong>{rate}</strong></span>
   </div>
   {valid&&<div aria-hidden="true" className="h-2 rounded bg-admin-bg">
     <div className="h-full rounded bg-cyan-500" style={{width:rate}}/>
   </div>}
 </li>;
}

function Outcomes({stages,retention}:Data){
 const first=(step:Step)=>totals(stages.filter(r=>!r.automated&&r.step===step));
 const engaged=first('engaged'),preview=first('preview'),pricing=first('pricing');
 return <div className="grid gap-5 text-sm lg:grid-cols-2">
   <div>
    <h4 className="font-semibold">After an interaction · 30 days</h4>
    <p>Each rate uses browsers that took the named action. Actions can overlap.</p>
    <ul>
      <RateLine label="First practice after interacting" base={engaged.browsers} count={engaged.practiced}/>
      <RateLine label="First purchase after preview" base={preview.browsers} count={preview.buyers}/>
      <RateLine label="First purchase after pricing click" base={pricing.browsers} count={pricing.buyers}/>
    </ul>
   </div>
   <div>
    <h4 className="font-semibold">Return to practice · signups in the last 60 days</h4>
    <p>Students who practised on the exact day after signup. Only completed UTC days count, so eligible totals can differ.</p>
    <ul>{retention.map(r=><RateLine key={r.d} label={'Day '+r.d} base={r.eligible} count={r.returned}/>)}</ul>
   </div>
 </div>;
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
 const bots=data.stages.filter(r=>r.automated&&r.step==='arrived').reduce((n,r)=>n+r.browsers,0);
 return <section className="space-y-3 border-t border-admin-border pt-4">
  <h3 className="font-semibold">First actions · 30 days</h3>
  <p className="text-sm">{bots} suspected automated arrivals excluded. Rates need at least {minimum} eligible browsers or students. Buyers made their first settled purchase after the action; this does not establish cause.</p>
  <p className="text-sm">School Wars · 1–30 January 2027. WhatsApp clicks measure intent. Invitations include scorecard scans and classroom links. An invited finish means a quiz completed from one of those links.</p>
  <Outcomes {...data}/>
  <label>Group by <select className="min-h-12 rounded-lg bg-admin-bg px-3" value={group} onChange={e=>by(e.target.value as typeof group)}>
   <option value="step">Action</option><option value="entry">Entry page</option><option value="device">Screen size</option><option value="subject">First subject answered</option></select></label>
  <div className="overflow-auto" tabIndex={0} role="region" aria-label="Interaction breakdown"><table className="w-full text-left text-sm whitespace-nowrap">
   <caption className="text-left whitespace-normal">One browser per first action, not unique people. Registration, first practice and purchase must follow that action. Rates use all browsers in the row. Groups below {minimum} are hidden.</caption>
   <thead><tr>{['Group','Browsers',...(group==='entry'?['Interacted']:[]),'Registered','First practice','Practice rate','Buyers','Buyer rate'].map(k=><th scope="col" className="pr-4" key={k}>{k}</th>)}</tr></thead>
   <tbody>{keys.map(k=>{
    const row=totals(rows.filter(r=>r[group]===k));
    const interactions=group==='entry'?totals(data.stages.filter(r=>!r.automated&&r.entry===k&&r.step==='engaged')).browsers:0;
    return <tr key={k??'unclassified'} className="tabular-nums"><th scope="row" className="py-2 pr-4">{group==='step'?labels[k as Step]:k??'Unclassified'}</th>
     {row.browsers<minimum?<td colSpan={group==='entry'?7:6}>Not enough data</td>:<>
      <td>{row.browsers}</td>{group==='entry'&&<td>{interactions>=minimum?interactions:'—'}</td>}
      <td>{row.registered}</td><td>{row.practiced}</td><td>{buyerRate(row.browsers,row.practiced)}</td>
      <td>{row.buyers}</td><td>{buyerRate(row.browsers,row.buyers)}</td>
     </>}
    </tr>;
   })}</tbody>
  </table></div>
 </section>;
}
