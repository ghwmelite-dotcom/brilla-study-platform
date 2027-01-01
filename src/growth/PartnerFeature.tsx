import { useEffect, useState } from 'react'
import { ArrowRight, Handshake, Minus, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AFFILIATE_CONFIG, PRICING_CONFIG, commissionRange, estimateCommission, formatRefRange } from '@/config/landing'
import './partnerFeature.css'

const cash = new Intl.NumberFormat('en-GH', {minimumFractionDigits:2,maximumFractionDigits:2})
const ghs = (value:number) => 'GH₵'+cash.format(value)
const student = PRICING_CONFIG.plans.student
const limit = 100

export function PartnerFeature({join}:{join:()=>void}){
 useEffect(()=>{if(window.location.hash==='#partners')document.getElementById('partners')?.scrollIntoView()},[])
 const [annual,setAnnual]=useState(false)
 const [count,setCount]=useState(10)
 const [teacher,setTeacher]=useState(false)
 const amount=annual?student.yearlyPrice:student.monthlyPrice
 const result=estimateCommission(count,amount,teacher)
 const change=(n:number)=>setCount(Math.min(limit,Math.max(1,n)))
 return <section id="partners" aria-labelledby="partner-title" className="partnerStory">
  <div className="partnerLayout">
   <div className="partnerCopy">
    <div className="partnerLabel"><Handshake aria-hidden="true"/> Brilla Prep Partners</div>
    <h2 id="partner-title">Earn <em>{commissionRange}</em><br/>on paid<br/>referrals.</h2>
    <p>Students, parents, tutors and creators earn commission only when someone they invite makes their first qualifying subscription payment. Clicks and free sign-ups earn nothing.</p>
    <div className="partnerLinks">
     <Link to="/partners">Preview partner dashboard <ArrowRight size={18} aria-hidden="true"/></Link>
     <button type="button" onClick={join}>Join as a partner or affiliate</button>
    </div>
    <p className="partnerHelp">Already registered? <Link to="/affiliate">Open Partner Hub</Link></p>
   </div>
   <div className="partnerCalc" role="group" aria-label="Commission calculator">
    <div className="partnerPrint" aria-hidden="true"/>
    <div className="partnerCalcTitle"><h3>Commission calculator</h3><span>Example</span></div>
    <div className="partnerBilling" role="group" aria-label="Student subscription">
     {[false,true].map(v=><button key={String(v)} type="button" aria-pressed={annual===v} onClick={()=>setAnnual(v)}>{v?'Yearly':'Monthly'} <b>GH₵{v?student.yearlyPrice:student.monthlyPrice}</b></button>)}
    </div>
    <div className="partnerCount">
     <label htmlFor="partnerCount">Paid referrals</label>
     <button type="button" aria-label="One fewer paid referral" disabled={count===1} onClick={()=>change(count-1)}><Minus aria-hidden="true" size={18}/></button>
     <output htmlFor="partnerCount">{count}</output>
     <button type="button" aria-label="One more paid referral" disabled={count===limit} onClick={()=>change(count+1)}><Plus aria-hidden="true" size={18}/></button>
    </div>
    <input id="partnerCount" type="range" value={count} onChange={e=>change(e.currentTarget.valueAsNumber)} min={1} max={limit}/>
    <label className="partnerTeacher"><input type="checkbox" checked={teacher} onChange={e=>setTeacher(e.target.checked)}/> Teacher account · 1.5× tier credits</label>
    <div className="partnerReceipt" aria-live="polite" aria-atomic="true">
     <span>Estimated total from {count} first {count===1?'payment':'payments'}</span>
     <strong>{ghs(result.total)}</strong>
     <p>Next referral at {result.tier.rank} · {result.tier.rate}% <b>{ghs(result.next)}</b></p>
    </div>
    <p className="partnerTerms">Starts at Scout. Each payment uses the tier held at that time. Free sign-ups and renewals earn no commission. Actual earnings vary.</p>
   </div>
   <div className="partnerLadder" aria-label="Commission tiers">
    {AFFILIATE_CONFIG.tiers.map((tier,i)=><div key={tier.rank} data-active={tier.rank===result.tier.rank}>
     <span>{tier.rank}</span><b>{tier.rate}%</b>
     <small>{formatRefRange(tier.minRefs,tier.maxRefs)} tier credits</small>
     {i===AFFILIATE_CONFIG.tiers.length-1&&<svg viewBox="0 0 42 42" fill="none" aria-hidden="true"><path d="m21 1 5 15 15 5-15 5-5 15-5-15-15-5 15-5Z" fill="currentColor"/></svg>}
    </div>)}
   </div>
  </div>
 </section>
}
