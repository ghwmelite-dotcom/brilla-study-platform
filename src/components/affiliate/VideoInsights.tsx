import {useCallback,useEffect,useRef,useState} from 'react'
import {BarChart3, Bell, BellOff} from 'lucide-react'
import {api} from '@/lib/api'
import {videoTitle,type VideoReport} from '../../../shared/partnerVideo'
import './videoInsights.css'

const pageSize=8
export function VideoInsights({admin=false}:{admin?:boolean}){
  const [report,set]=useState<VideoReport>()
  const [busy,lock]=useState(false)
  const [error,fail]=useState('')
  const [page,go]=useState(0)
  const serial=useRef(0)
  const load=useCallback(async()=>{
    const id=++serial.current
    lock(true)
    fail('')
    try{
      const r=await api.get<VideoReport>(admin?'/partner-hub/video-overview':'/partner-hub/videos')
      if(!r.success||!r.data)throw Error()
      if(id===serial.current){set(r.data);go(0)}
    }catch{if(id===serial.current)fail('Video results are unavailable. Try refreshing.')}
    finally{if(id===serial.current)lock(false)}
  },[admin])
  useEffect(()=>{void load();return ()=>{serial.current++}},[load])
  async function toggle(email=false){
    if(!report||busy)return
    lock(true)
    fail('')
    try{
      const change=email?{emailEnabled:!report.emailEnabled}:{enabled:!report.enabled}
      const r=await api.post<{enabled?:boolean;emailEnabled?:boolean}>('/partner-hub/videos',change)
      if(!r.success||!r.data)throw Error()
      set({...report,...r.data,...(!email?{emailEnabled:false}:{})})
    }catch{fail('Could not save your preference. Try again.')}
    finally{lock(false)}
  }
  const rows=report?.rows??[]
  const total=rows.reduce((n,row)=>n+row.paid,0)
  const first=page*pageSize
  return <div className="bpResults">
    {!admin&&report&&<div className="bpAlerts">
      <div><b>Monday video alerts</b><small>In-app · 6 am Accra time</small></div>
      <button type="button" className="phLight" aria-label="Monday video alerts" aria-pressed={report.enabled} disabled={busy} onClick={()=>toggle()}>
        {report.enabled?<Bell size={17}/>:<BellOff size={17}/>}{report.enabled?'On':'Off'}
      </button>
    </div>}
    {!admin&&report?.enabled&&(report.emailEligible||report.emailEnabled)&&<div className="bpAlerts">
      <div><b>Monday email</b><small>{report.emailEligible?'Send me a weekly link to my videos.':'Paused by referral email preferences.'}</small></div>
      <button type="button" className="phLight" aria-label="Monday email" aria-pressed={!!report.emailEnabled}
        disabled={busy} onClick={()=>toggle(true)}>{report.emailEnabled?'On':'Off'}</button>
    </div>}
    {!admin&&report?.enabled&&report.emailEligible===false&&!report.emailEnabled&&
      <p>To add a Monday email, enable referral emails in your account first, then refresh results.</p>}
    <details open={admin}>
      <summary><BarChart3 aria-hidden size={20}/> {admin?'All partners':'Your videos'} · {report?total+' paid '+(total===1?'signup':'signups'):'Video results'}</summary>
      <p>Ranked by first payments since tracking began. Successful, settled subscriptions count once. Refunds and renewals are excluded.</p>
      {report&&<>
        {rows.length?<table aria-label="Video performance"><thead><tr><th>Video</th><th>Visits</th><th>Signups</th><th>Paid</th></tr></thead>
          <tbody>{rows.slice(first,first+pageSize).map(row=><tr key={row.video}>
            <th scope="row">{videoTitle(row.video)}</th><td>{row.visits}</td><td>{row.signups}</td><td><b>{row.paid}</b></td>
          </tr>)}</tbody></table>:<p>Share a newly downloaded video with its matching caption. The first tracked visit will appear here.</p>}
        {rows.length>pageSize&&<div className="phActions">
          <button type="button" disabled={!page} onClick={()=>go(page-1)}>Previous</button>
          <span>{page+1} / {Math.ceil(rows.length/pageSize)}</span>
          <button type="button" disabled={first+pageSize>=rows.length} onClick={()=>go(page+1)}>Next</button></div>}
        <p>Each tracked link or QR visit can credit one signup within seven days. Payment can come later.</p>
        <p><b>{report.untagged}</b> other paid referrals across all time, including earlier links and code-only signups.</p>
      </>}
      <button className="phLight" type="button" disabled={busy} onClick={load}>Refresh results</button>
    </details>
    {error&&<span role="alert">{error}</span>}
  </div>
}
