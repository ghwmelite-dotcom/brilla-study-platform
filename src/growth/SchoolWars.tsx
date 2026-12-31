import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {Trophy,ArrowRight,Users} from 'lucide-react'
import {ghToday} from '../../shared/calendar'
import {warsDay,warsStart,warsEnd,warsWeeks,warsExams} from '../../shared/wars'
import {useAuthStore} from '@/stores/authStore'
import {api} from '@/lib/api'
import {publicSubjects} from './publicSubjects'
import {challengePath} from './Challenge'
import {track} from './Visit'

type Standing={position:number;school:string;points:number}
type Round={start:string;end:string;closed:boolean;rows:Standing[]}
const primary='inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-amber-300 px-5 py-3 font-bold text-emerald-950 hover:bg-amber-200'
const panel='space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7'

function Standings({start}:{start:string}){
  const [data,set]=useState<Round|null>()
  const [retry,again]=useState(0)
  useEffect(()=>{
    let current=true
    set(undefined)
    void api.get<Round>('/growth/school-wars?start='+start).then(r=>{
      if(current)set(r.data?.start===start&&Array.isArray(r.data.rows)?r.data:null)
    }).catch(()=>{if(current)set(null)})
    return ()=>{current=false}
  },[start,retry])
  if(data===null)return <button className="min-h-12 underline" onClick={()=>again(retry+1)}>Standings unavailable. Try again</button>
  if(!data)return <p role="status">Checking this round…</p>
  if(!data.rows.length)return <p>No schools {data.closed?'qualified for this round.':'have qualified yet. Invite classmates to practise.'}</p>
  const leaders=data.rows.filter(r=>r.position===1)
  return <div className="space-y-3">
    <p className="rounded-xl bg-emerald-50 p-4 font-bold text-emerald-900">{data.closed?'Round winners':'In the lead'} · {leaders.map(r=>r.school).join(' / ')}</p>
    <table className="w-full text-left"><caption className="sr-only">School standings from {data.start} to {data.end}</caption>
      <thead><tr><th>Rank</th><th>School</th><th className="text-right">Points</th></tr></thead>
      <tbody>{data.rows.map((r,i)=><tr key={i} className="border-t border-slate-200">
        <td className="py-3 pr-3">{r.position}</td><th className="break-words py-3 pr-2" scope="row">{r.school}</th>
        <td className="text-right font-bold tabular-nums">{r.points}</td></tr>)}</tbody>
    </table>
  </div>
}

export default function SchoolWars(){
  const student=useAuthStore(s=>s.user?.role==='student'?s.user.id:undefined)
  const today=ghToday(),day=warsDay(today),weeks=warsWeeks(today)
  const [start,select]=useState(weeks[0]?.start)
  const [exam,choose]=useState<string>('BECE')
  const [subject,pick]=useState('Mathematics')
  const ref=new URLSearchParams(location.search).get('ref')
  const friend=challengePath(exam,subject,today,ref)
  const message='Our class is playing Brilla School Wars. Try five '+exam+' '+subject+' questions with me. School points come from signed-in practice. '+location.origin+friend+'&utm_source=whatsapp&utm_campaign=school_wars_2027'
  return <main id="main-content" className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900">
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/" className="inline-flex min-h-12 items-center gap-2 text-xl font-bold text-emerald-900"><img src="/icons/icon-192x192.png" width="32" height="32" alt=""/>Brilla Prep</Link>
      <header className="space-y-4 rounded-3xl bg-emerald-950 p-6 text-white sm:p-9">
        <div className="flex items-center gap-3 font-bold text-amber-300"><Trophy aria-hidden="true"/>1–30 January 2027 · Ghana</div>
        <h1 className="font-display text-4xl font-bold">Brilla School Wars</h1>
        <p className="text-lg text-emerald-50">{day?'Challenge a friend, then practise for your school.':today<warsStart?'The first round opens on 1 January.':'The January competition has ended. View the rounds below.'}</p>
        {!!day&&<><p className="font-semibold">Day {day} of 30</p><progress aria-label="Campaign day" value={day} max={30} className="w-full accent-amber-300"/></>}
      </header>
      {day?<section className={panel}>
        <h2 className="flex items-center gap-3 text-2xl font-bold"><Users aria-hidden="true"/>Play a friend</h2>
        <p>Five free questions. No sign-up. Get a scorecard you can share on WhatsApp.</p>
        <div className="flex flex-wrap gap-2">{warsExams.map(e=><button key={e} aria-pressed={exam===e}
          className="min-h-12 rounded-xl border border-emerald-800 px-4 font-bold text-emerald-900 aria-pressed:bg-emerald-900 aria-pressed:text-white"
          onClick={()=>{choose(e);pick('Mathematics')}}>{e}</button>)}</div>
        <label className="block font-semibold">Subject<select className="mt-2 block min-h-12 w-full rounded-xl border border-slate-400 bg-white px-3" value={subject} onChange={e=>pick(e.target.value)}>
          {publicSubjects(exam).map(s=><option key={s}>{s}</option>)}</select></label>
        <div className="flex flex-wrap gap-3"><Link className={primary} to={friend}>Play five questions <ArrowRight aria-hidden="true" size={20}/></Link>
          <a className="inline-block py-3 font-bold text-emerald-800 underline" href={'https://wa.me/?text='+encodeURIComponent(message)} target="_blank" rel="noreferrer" onClick={()=>void track('wars_share',false,subject)}>Invite classmates</a></div>
      </section>:<Link className={primary} to="/readiness">Try free practice</Link>}
      <section className={panel}>
        <h2 className="text-2xl font-bold">School standings</h2>
        <p>Students linked to a school earn one point per day by completing at least five questions in finished, signed-in practice sessions. Friend quizzes do not score school points.</p>
        <p>Five different students qualify a school each round. The top ten ranks include ties. Rounds run Monday to Sunday, limited to the campaign dates.</p>
        {student?<>
          {!!day&&<Link className={primary} to="/practice?mode=drill&count=5" onClick={()=>void track('wars_practice')}>Practise for my school</Link>}
          {!!weeks.length&&<><label className="block font-semibold">Round<select className="mt-2 block min-h-12 w-full rounded-xl border bg-white px-2" value={start} onChange={e=>select(e.target.value)}>
            {weeks.map(w=><option value={w.start} key={w.start}>{Number(w.start.slice(-2))}–{Number(w.end.slice(-2))} January · {w.closed?'Closed':'Live'}</option>)}</select></label>
            <Standings key={student+start} start={start}/></>}
        </>:<Link className="inline-block py-3 font-bold text-emerald-800 underline" to="/login">Sign in as a student to see standings{today<=warsEnd?' and practise':''}</Link>}
      </section>
    </div>
  </main>
}
