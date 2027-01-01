import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react'
import { Handshake, RefreshCw, ArrowUpRight, Download, Check, Copy } from 'lucide-react'
import { api } from '@/lib/api'
import type { AffiliateProfile, AffiliateDashboard } from '@/types'
import { PartnerStudio } from './PartnerStudio'
import './partnerHub.css'
import {VideoInsights} from './VideoInsights'
import { PromoLibrary } from './PromoLibrary'

type Pilot={
 id:string; state:'applied'|'offered'|'signed'|'accepted'|'closed'; creator:string;channel:string;
 email?:string; fee_ghs:number|null; pay_days:number|null; start_day:string|null; terms:string|null;
 claimed:number; trial_start:string|null; trial_end:string|null;
 creator_signature:string|null; signed_at:string|null; company_signature:string|null; accepted_at:string|null; closed_at:string|null
}
type Report={verified:boolean;preference:string|null;pilots:Pilot[];activity:NonNullable<AffiliateDashboard['activity']>;today:string}
type Command=(body:Record<string,unknown>)=>Promise<boolean>
const labels={applied:'Application under review',offered:'Invitation',signed:'Awaiting countersignature',accepted:'Signed by both parties',closed:'Closed'}
const officer='Osborn M. D. K. Hodges'
const date=(s:string)=>new Date(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const day=86400000
function useHub<T,>(endpoint:string){
 const [data,set]=useState<T>()
 const [busy,lock]=useState(false)
 const [error,report]=useState('')
 const serial=useRef(0)
 const load=useCallback(async()=>{
  const request=++serial.current
  lock(true)
  report('')
  try{
   const result=await api.get<T>(endpoint)
   if(request!==serial.current)return
   set(result.data)
   if(!result.success||!result.data)report(result.error||'Could not load Partner Hub. Please refresh.')
  }catch{if(request===serial.current)report('Check your connection and refresh.')}
  finally{if(request===serial.current)lock(false)}
 },[endpoint])
 useEffect(()=>{void load();return ()=>{serial.current++}},[load])
 const send:Command=async body=>{
  if(busy)return false
  lock(true);report('')
  try{
   const res=await api.post(endpoint,body)
   if(!res.success){report(res.error||'Unable to save. Refresh and try again.');return false}
   await load()
   return true
  }catch{report('Check your connection. Refresh before retrying.');return false}
  finally{lock(false)}
 }
 return {data,busy,send,load,refresh:<button type="button" className="phLight" disabled={busy} onClick={load}><RefreshCw size={16}/>Refresh</button>,error:error&&<p role="alert">{error}</p>}
}

function Terms({p,admin,send}:{p:Pilot;admin:boolean;send:Command}){
 if(!p.terms)return null
 const signing=admin?p.state==='signed':p.state==='offered'
 const expected=admin?officer:p.creator
 const receipt=[p.terms,'Reference • '+p.id,'Creator • '+(p.creator_signature||'Unsigned')+' '+(p.signed_at||''),'Brilla Prep • '+(p.company_signature||'Unsigned')+' '+(p.accepted_at||''),p.closed_at?'Closed • '+p.closed_at:''].join('\n\n')
 return <details className="phTerms"><summary>Agreement and signatures</summary>
 <div className="whitespace-pre-line">{receipt}</div>
 <a className="phLink" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(receipt)} download={'Brilla-agreement-'+p.id+'.txt'}><Download size={17}/>Download agreement</a>
 {signing&&<form onSubmit={e=>{
  e.preventDefault()
  const signature=new FormData(e.currentTarget).get('signature')
  if(window.confirm('Sign this agreement electronically as '+expected+'? Your name and signing time will be recorded.'))
    void send({action:admin?'accept':'sign',id:p.id,consent:true,signature,start:p.start_day})
 }}>
 <label>Type your full name exactly as shown • {expected}<input required name="signature" autoComplete="off" maxLength={90}/></label>
 <label className="phCheck"><input type="checkbox" required/> I have read and accept these terms. I am authorised to sign electronically and have checked the creative and tracking link.</label>
 <button>{admin?'Countersign agreement':'Sign agreement'}</button>
 </form>}</details>
}

function Campaign({p,send,data}:{p:Pilot;send:Command;data:Report}){
 const start=p.start_day?Date.parse(p.start_day):0
 const elapsed=(Date.parse(data.today)-start)/day
 const current=p.state==='accepted'&&elapsed>=0&&elapsed<14
 const trialDays=p.trial_end?Math.max(0,Math.ceil((Date.parse(p.trial_end)-Date.now())/day)):0
 const sum=(key:'clicks'|'signups'|'payments'|'pesewas')=>data.activity.reduce((n,d)=>n+d[key],0)
 return <div className="phCampaign">
 <span className="phOver">{current?'Day '+(elapsed+1)+' of 14':labels[p.state]}</span>
 <h3>{p.claimed?p.creator:'Welcome, '+p.creator}</h3>
 <p>{p.channel}</p>
 {p.fee_ghs&&<p><strong>GH₵{p.fee_ghs}</strong> after verified delivery within {p.pay_days} calendar days · 20% starting commission on eligible first payments. Higher earned tiers apply.</p>}
 {p.trial_end&&<p>Complimentary access • {trialDays?trialDays+' days remaining':'Ended'} · {new Date(p.trial_end).toLocaleString('en-GB',{timeZone:'UTC'})} Accra</p>}
 {p.state==='applied'&&<p>We’ll review your application. Check here for an offer before committing to any placements.</p>}
 {p.state==='offered'&&!p.claimed&&<>
 <p className="phNote">Claiming links this invitation to your verified account. You can review the offer before starting Premium or signing anything.</p>
 <button onClick={()=>send({action:'claim',id:p.id})}>Claim invitation for review</button></>}
 {p.state==='offered'&&!!p.claimed&&!start&&<>
 {!p.trial_start&&<><p>Explore the learner experience free for 14 days. No payment, renewal or obligation to promote.</p>
 <button onClick={()=>{if(confirm('Start your 14 days of free learner premium now?'))void send({action:'start',id:p.id})}}>Start complimentary access</button></>}
 <p>Agree your launch date with Brilla Prep. The agreement appears here once the date is set.</p></>}
 {trialDays>0&&<a className="phLink" href="/dashboard">Explore premium practice <ArrowUpRight size={16}/></a>}
 {!!start&&<p>Pilot window • {date(p.start_day!)} – {date(new Date(start+13*day).toISOString())} · Accra</p>}
 {p.state==='accepted'&&<>
 <p>{elapsed<0?'Scheduled. Wait until day 1 to publish.':elapsed>=14?'Pilot complete. Reconcile your results with Brilla Prep.':elapsed<6?'Publish the approved quiz and keep your proof of delivery.':elapsed<13?'Share your day 7 reminder with the same disclosure.':'Review results with Brilla Prep today.'}</p>
 {data.activity.length>0&&<div className="phNote">All activity on your code during the pilot through {date(data.activity[data.activity.length-1].day)}<br/><b>{sum('clicks')} clicks · {sum('signups')} registrations · {sum('payments')} first payments · GH₵{(sum('pesewas')/100).toFixed(2)} approved or paid</b></div>}</>}
 <Terms p={p} admin={false} send={send}/>
 </div>
}

export function PartnerHub({profile}:{profile:AffiliateProfile}){
 const {data,error,busy,refresh,send,load}=useHub<Report>('/partner-hub/me')
 const [selected,choose]=useState<string | undefined>(() => {
   const params = new URLSearchParams(window.location.search)
   if (params.get('studio') === 'weekly') return 'Marketing studio'
   if (params.get('tab') === 'campaigns') return 'Campaigns'
   if (params.get('tab') === 'earnings') return 'Overview'
 })
 // Email links often open a second tab. Recheck the signed-in user's own status on return.
 useEffect(() => {
   if (data?.verified !== false || busy) return
   const check = () => { if (!document.hidden) void load() }
   window.addEventListener('focus', check)
   document.addEventListener('visibilitychange', check)
   return () => {
     window.removeEventListener('focus', check)
     document.removeEventListener('visibilitychange', check)
   }
 }, [data?.verified,busy,load])
 const [copied,copy]=useState(false)
 const live=data?.pilots.find(p=>p.state!=='closed')
 const [copyError,setError]=useState(false)
 const section = selected ?? (live?.state === 'offered' || live?.state === 'signed' ? 'Campaigns' : 'Overview')
 const campaigns=section==='Campaigns'
 return <section className="ph" aria-label="Partner Hub">
  <div className="phHead">
   <div><span className="phOver"><Handshake size={18}/> Brilla Prep • Ghana</span><h1>Partner Hub</h1>
   <p>{live?labels[live.state]+' • '+live.creator:'Earn on eligible first subscription payments.'}</p></div>
   <div className="phTicket"><span>Your referral code</span><b>{profile.referralCode}</b>
   <button onClick={async()=>{try{await navigator.clipboard.writeText(profile.referralLink);copy(true);setError(false);setTimeout(()=>copy(false),2500)}catch{setError(true)}}}>
    {copied?<Check size={17}/>:<Copy size={17}/>}{copied?'Copied':'Copy referral link'}</button>
    {copyError&&<input aria-label="Referral link" readOnly value={profile.referralLink} onFocus={e=>e.target.select()}/>}</div>
  </div>
  <nav aria-label="Partner tools">{['Overview','Campaigns','Marketing studio','Support'].map(t=><button key={t} aria-pressed={section===t} onClick={()=>choose(t)}>{t}</button>)}{refresh}</nav>
  {error}
  <fieldset disabled={busy} className="phInner">
   {data&&!data.verified&&<p className="phNote">Verify your email to unlock invitations and agreements. Open the link in your Brilla Prep email and confirm your address. Return here using the same account. If you need to, select Refresh. <a href="mailto:brillaprepgh@gmail.com">Need help?</a></p>}
   {section==='Overview'&&data?.verified&&(live||data.preference==='official')&&<button className="phLight" onClick={()=>choose('Campaigns')}>{live?'Review campaign • '+live.creator:'Check invitations or apply'} <ArrowUpRight size={16}/></button>}
   {campaigns&&data?.verified&&<>
    {live?<Campaign data={data} p={live} send={send}/>:<form onSubmit={e=>{e.preventDefault();void send({action:'apply',...Object.fromEntries(new FormData(e.currentTarget))})}}>
     <h3>Apply for an official partnership</h3>
     <p>Already invited? Sign in with your verified invitation email. No invitation is linked here yet.</p>
     <label>Full name for your agreement<input name="creator" required maxLength={90}/></label>
     <label>Channel or community and public handle<input name="channel" required maxLength={160} placeholder="YouTube • @yourchannel"/></label>
     <button>Submit for review</button>
    </form>}
    {data.pilots.filter(p=>p.state==='closed').map(p=><details key={p.id}><summary>Past campaign • {p.channel}</summary><Campaign data={data} p={p} send={send}/></details>)}
   </>}
   {section==='Marketing studio'&&data?.verified&&<>
    <VideoInsights/>
    <PromoLibrary profile={profile} paid={live?.state==='accepted'}/>
    <details className="bpExtras"><summary>Make a poster or a silent 10-second clip</summary><PartnerStudio profile={profile} paid={live?.state==='accepted'}/></details>
   </>}
   {section==='Support'&&<div><h3>Partner support</h3><p>For invitations, account verification or payout questions, contact Brilla Prep. Share only your referral code. Never send passwords, PINs or learner details.</p><a className="phLink" href="mailto:brillaprepgh@gmail.com?subject=Partner%20Hub">Email Brilla Prep <ArrowUpRight size={17}/></a></div>}
  </fieldset>
 </section>
}

export function PartnerDesk(){
 const {data,error,busy,send,refresh}=useHub<Pilot[]>('/partner-hub/admin')
 function offer(p?:Pilot){
  return <form onSubmit={async(e:FormEvent<HTMLFormElement>)=>{
   e.preventDefault()
   const form=e.currentTarget
   const fields=Object.fromEntries(new FormData(form))
   if(confirm('Issue this private offer for GH₵'+fields.fee+' plus the standard tier commission to '+fields.email+'? No email will be sent.')){
    if(await send({...fields,action:'offer',id:p?.id,fee:Number(fields.fee),days:Number(fields.days)}))form.reset()
   }
  }}>
  <label>Recipient email<input name="email" type="email" required maxLength={254} readOnly={!!p} defaultValue={p?.email}/></label>
  <label>Full signing name<input name="creator" required maxLength={90} readOnly={!!p} defaultValue={p?.creator}/></label>
  <label>Channel or community<input name="channel" required maxLength={160} readOnly={!!p} defaultValue={p?.channel}/></label>
  <label>Fixed fee in GH₵<input type="number" name="fee" required min={1} max={100000}/></label>
  <label>Calendar days to pay after verification<input type="number" name="days" required min={1} max={90}/></label>
  <p>14-day learner evaluation • 14-day campaign • one post and one reminder • standard tier commission. Share the registration link privately after issue.</p>
  <button>Issue private offer</button></form>
 }
 return <section className="ph phDesk"><VideoInsights admin/><details><summary>Partner applications and offers {data?'('+data.filter(p=>p.state!=='closed').length+' open)':''}</summary>
 {refresh}{error}
 <fieldset disabled={busy}><details><summary>Invite a creator</summary>{offer()}</details>
 <p>Invitation link • <a href="/register?affiliate=official">https://brillaprep.org/register?affiliate=official</a></p>
 {data?.map(p=><details key={p.id}><summary>{p.creator} · {labels[p.state]} · {p.email}</summary>
 <p>{p.channel} · {p.fee_ghs?'GH₵'+p.fee_ghs+' within '+p.pay_days+' days':'Awaiting offer'} · {p.trial_end?'Evaluation ends '+p.trial_end:'No evaluation started'}</p>
 {p.state==='applied'&&offer(p)}
 {p.state==='offered'&&(!p.start_day||p.start_day<=new Date().toISOString().slice(0,10))&&<form onSubmit={e=>{
   e.preventDefault()
   void send({action:'date',id:p.id,start:new FormData(e.currentTarget).get('start')})
 }}><label>Agreed launch after invitation claim and evaluation<input type="date" required name="start"/></label><button>Prepare agreement</button></form>}
 <Terms p={p} admin send={send}/>
 {p.state!=='closed'&&<button className="phLight" onClick={()=>{if(confirm('Close this record? Preserve existing agreements and reconcile any outstanding commitments separately.'))void send({action:'close',id:p.id,state:p.state})}}>Close record</button>}
 </details>)}</fieldset>
 </details></section>
}
