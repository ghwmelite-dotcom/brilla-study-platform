import { useEffect,useState } from 'react';
import { api } from '@/lib/api';
import {LibraryInsights} from './LibraryInsights';
import { ActivationReport } from './ActivationReport';
import {Insights} from './Insights';

const stages={visits:'First visits',starts:'Started check',finishes:'Finished check',saved:'Registered after check',practiced:'Completed practice',trials:'Started trial',paid:'Paid',renewed:'Paid again'};
type Row={channel:string}&Record<keyof typeof stages|'eligible'|'retained'|'registrations'|'activated'|'buyers',number>;
type Report={channels:Row[];totals:Record<string,number>};
const rate=(n:number,d:number)=>d?Math.round(100*n/d)+'%':'—';

export function GrowthReport({refresh}:{refresh:boolean}) {
  const [data,set]=useState<Report|null>();
  useEffect(()=>{
    let alive=true;
    if(!refresh) void api.get<Report>('/admin/growth').then(r=>{if(alive)set(r.data??null)}).catch(()=>{if(alive)set(null)});
    return ()=>{alive=false};
  },[refresh]);
  if(!data)return <p role="status">{data===null?'Growth report unavailable. Try Refresh.':'Loading growth report…'}</p>;
  const {channels,totals:t}=data;
  const sum=(key:Exclude<keyof Row,'channel'>)=>channels.reduce((n,row)=>n+row[key],0);
  const keys=Object.keys(stages) as (keyof typeof stages)[];
  return <section className="rounded-2xl border border-admin-border bg-admin-bg-secondary p-5 space-y-4 text-admin-text">
    {import.meta.env.VITE_P17_ENABLED==='true'&&<MinuteReport key={String(refresh)}/>}
    <h2 className="font-display text-xl font-bold">Student growth · last 30 days</h2>
    <p>All students: {t.registrations} registrations ({t.referred} referred) · {t.activated} first practices · {t.daily} / {t.monthly} practicing in 24h / 30d</p>
    <p>{t.trials} trials started · {t.converted} converted ({rate(t.converted,t.trials)}) · {t.expired} expired · {t.buyers} buyers ({t.repeat} repeat) · GHS {t.revenue.toFixed(2)} settled</p>
    <h3 className="font-semibold">Assessment path · {rate(sum('registrations'),sum('visits'))} registered across all paths</h3>
    {keys.map((key,i)=>{
      const n=sum(key),prev=sum(keys[i-1]??key);
      return <div key={key} className="grid sm:grid-cols-[13rem_1fr_10rem] gap-2 items-center text-sm">
        <span>{stages[key]}</span><div className="rounded bg-admin-bg h-2"><div className="h-full rounded bg-cyan-400" style={{width:rate(n,sum('visits'))}}/></div>
        <span>{n} {i>0 && '· '+rate(n,prev)+' · '+(prev-n)+' lost'}</span>
      </div>
    })}
    <div className="overflow-x-auto"><table className="w-full text-left whitespace-nowrap text-sm">
      <thead><tr>{['First touch','Browsers','Registered','Practiced','Paid','Returned day 7+'].map(h=><th key={h} className="pr-5 py-2">{h}</th>)}</tr></thead>
      <tbody>{channels.map(r=><tr key={r.channel}><td>{r.channel}</td><td>{r.visits}</td><td>{r.registrations}</td><td>{r.activated}</td><td>{r.buyers}</td><td>{rate(r.retained,r.eligible)}</td></tr>)}</tbody>
    </table></div>
    <p className="text-sm text-admin-text-secondary">First visits count browsers, not people. The path requires each step in order; channel totals include skipped steps. Return rate excludes accounts under seven days old.</p>
    <ActivationReport refresh={refresh}/>
    {import.meta.env.VITE_P1212_LIBRARY==='true'&&<LibraryInsights refresh={refresh}/>}
    {import.meta.env.VITE_P106_INSIGHTS==='true'&&<Insights refresh={refresh}/>}
  </section>;
}
function MinuteReport(){
  type Row={source:string;students:number;attempts:number;correct:number;referred:number;converted:number};
  const [rows,set]=useState<Row[]|null>();
  useEffect(()=>{let current=true;void api.get<Row[]>('/admin/growth/minute').then(r=>{if(current)set(r.data??null)});return()=>{current=false}},[]);
  return <section>
    <h3 className="font-semibold">Study Minute · last 30 days</h3>
    <TestReminder />
    <p>Students may use multiple channels. First paid conversions follow practice and may overlap.</p>
    {!rows?(rows===null?'Report unavailable':'Loading…'):rows.length===0?'No linked activity yet.':rows.map(r=><p key={r.source}>
      <strong>{r.source}</strong> · {r.students} learners · {r.referred} referred · {r.correct}/{r.attempts} correct · {r.converted} first paid ({rate(r.converted,r.students)})
    </p>)}
  </section>
}

function TestReminder() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function send() {
    if (busy || !window.confirm('Send one private Telegram reminder to the configured test student now?')) return;
    setBusy(true);
    setStatus('Sending…');
    try {
      const result = await api.post<{accepted:boolean}>('/admin/growth/minute/test-reminder', {confirm:true});
      setStatus(result.success && result.data?.accepted
        ? 'Telegram accepted the test. Check the private chat.'
        : result.error || 'Delivery unconfirmed. Check the private chat.');
    } catch {
      setStatus('Delivery unconfirmed. Check the private chat before retrying.');
    } finally {
      setBusy(false);
    }
  }
  return <div className="my-4 rounded-xl border border-admin-border p-4">
    <p className="text-sm">Private Telegram test · configured test student only. No XP or schedule changes. One per hour.</p>
    <button type="button" disabled={busy} onClick={send}
      className="mt-3 min-h-12 rounded-lg border border-admin-border px-4 font-semibold hover:bg-admin-bg-primary disabled:opacity-60">
      Send test reminder
    </button>
    <p role="status" className="text-sm">{status}</p>
  </div>;
}
