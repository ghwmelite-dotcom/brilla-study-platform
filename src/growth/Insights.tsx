import {useState,useEffect} from 'react';
import {api} from '@/lib/api';

type Demand={name:string;exam?:string;learners:number};
type Report={
 cohort:{registrations:number;practiced:number;buyers:number;scouts:number;converted:number};
 channels:{channel:string;purchases:number;gross:number;sponsored:number}[];
 repeats:{cycle:string;eligible:number;returned:number}[];
 renewals:{cycle:string;eligible:number;renewed:number}[];
 schools:Demand[];subjects:Demand[];
};
function ratio(n:number,d:number){
 return d?n+' / '+d+' ('+(100*n/d).toFixed(1)+'%)':'No eligible students';
}
export function Insights({refresh}:{refresh:boolean}){
 const [data,set]=useState<Report|null>();
 useEffect(()=>{
  let live=true;
  if(!refresh)void api.get<Report>('/admin/growth/insights').then(r=>{if(live)set(r.data??null)}).catch(()=>{if(live)set(null)});
  return ()=>{live=false};
 },[refresh]);
 if(!data)return <p role="status">{data===null?'Cohort details unavailable. Try Refresh.':'Loading cohorts…'}</p>;
 const c=data.cohort;
 return <section className="space-y-3 border-t border-admin-border pt-4">
  <h3 className="text-lg font-bold">Student outcomes · 30 days</h3>
  <p>New signups → first practice: {ratio(c.practiced,c.registrations)} · Paid access: {ratio(c.buyers,c.registrations)}</p>
  <p>Referred by current student Scouts → paid access: {ratio(c.converted,c.scouts)}</p>
  <h4 className="font-bold">Settled student purchases by first touch</h4>
  <p>All signup dates · sponsored payments count towards the student's channel. Gross excludes tests and refunds.</p>
  {data.channels.map(r=><p key={r.channel}>{r.channel} · GHS {r.gross.toFixed(2)} · {r.purchases} purchases ({r.sponsored} sponsored)</p>)}
  {!data.channels.length&&<p>No qualifying purchases.</p>}
  <h4 className="font-bold">Same-plan renewal</h4>
  <p>Plans with recorded expiry 7–37 days ago. The next settlement must extend the same plan by the end of a seven-day grace window.</p>
  {data.renewals.map(r=><p key={r.cycle}>{r.cycle}: {ratio(r.renewed,r.eligible)}</p>)}
  {!data.renewals.length&&<p>No eligible expiries.</p>}
  <h4 className="font-bold">Repeat purchase within first cycle</h4>
  <p>First buyers whose 31-day or 366-day window ended this month (rolling 30 days). Includes upgrades; not proof of renewal.</p>
  {data.repeats.map(r=><p key={r.cycle}>{r.cycle}: {ratio(r.returned,r.eligible)}</p>)}
  {!data.repeats.length&&<p>No mature cohorts.</p>}
  <h4 className="font-bold">Practice demand · unique students</h4>
  <p>Top 10 per group, at least five learners per entry.</p>
  <div className="grid gap-3 sm:grid-cols-2">{(['schools','subjects'] as const).map(k=><div key={k}>
   <strong className="capitalize">{k}</strong>
   {data[k].map((r,i)=><p key={i}>{r.exam} {r.name} · {r.learners}</p>)}
   {!data[k].length&&<p>Not enough data</p>}
  </div>)}</div>
 </section>;
}
