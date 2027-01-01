import {useEffect,useState} from 'react'
import {CalendarDays,ChevronDown} from 'lucide-react'
import {api} from '@/lib/api'
import {forecastLabel,forecastNote,type CoachReport} from '../../shared/studentCoach'

type Props={account:string;student?:string}
type Result=CoachReport&Props
export function AccountCoach(props:Props){
 return <ReportPanel key={JSON.stringify([props.account,props.student])} {...props}/>
}
function ReportPanel({account,student}:Props){
 const [open,setOpen]=useState(false)
 const [report,setReport]=useState<Result|null>()
 useEffect(()=>{
  if(!open)return
  let active=true
  const close=()=>{if(document.hidden){setOpen(false);setReport(undefined)}}
  const reset=(event:StorageEvent)=>{if(!event.key||event.key==='brilla_token'){setOpen(false);setReport(undefined)}}
  const url=student?'/parents/students/'+encodeURIComponent(student)+'/coach-report':'/growth/coach-report'
  const load=async()=>{
   try{
    const {success,data}=await api.get<Result>(url)
    if(active)setReport(success&&data?.account===account&&data?.student===student?data:null)
   }catch{if(active)setReport(null)}
  }
  void load()
  const timeout=setTimeout(()=>{setOpen(false);setReport(undefined)},180000)
  document.addEventListener('visibilitychange',close)
  window.addEventListener('storage',reset)
  return ()=>{active=false;clearTimeout(timeout);document.removeEventListener('visibilitychange',close);window.removeEventListener('storage',reset)}
 },[account,student,open])
 return <section aria-label="Study Coach report" className="rounded-2xl border border-emerald-200 bg-white p-4 text-emerald-950">
  <button type="button" className="flex min-h-12 w-full items-center gap-3 text-left font-semibold" aria-expanded={open} onClick={()=>{setReport(undefined);setOpen(!open)}}>
   <CalendarDays aria-hidden="true" className="shrink-0"/>Study Coach · Week and grade estimates
   <ChevronDown aria-hidden="true" className={'ml-auto shrink-0 '+(open?'rotate-180':'')}/>
  </button>
  {open&&<div aria-live="polite" className="space-y-3 pt-3 text-sm leading-6">
   {report===undefined?<p>Checking recent practice…</p>:!report?<p>Report unavailable. Check account access and reopen to retry.</p>:<>
    {report.week?<p className="rounded-xl bg-emerald-50 p-3"><strong>{report.week.exam} · Week of {report.week.start}</strong><br/>{report.week.done} of {report.week.total} sessions marked done</p>:<p>No saved account week yet.</p>}
    <p>{forecastNote}</p>
    {!report.forecasts.length&&<p>Start with 20 different questions in one subject across three topics and three days.</p>}
    {report.forecasts.map((f,i)=><div key={i} className="border-t border-emerald-100 pt-3">
     <strong>{f.exam} · {f.subject}</strong>
     <p>{forecastLabel(f)}</p>
     <p className="text-slate-600">{f.count} questions · {f.days} days · {f.topics} topics · last practice {f.latest}</p>
    </div>)}
    {!student&&<a className="inline-flex min-h-12 items-center font-semibold underline" href="/study-planner">Open my synced week</a>}
   </>}
  </div>}
 </section>
}
