import { useState } from 'react'
import { ArrowRight, CalendarDays, Clock3, BookOpen, RefreshCcw } from 'lucide-react'
import './coachFeature.css'

const samples=[
 {track:'BECE',first:'English Language',topic:'Reading for meaning',again:'Computing',review:'Input and output devices',index:2},
 {track:'WASSCE',first:'Government',topic:'Checks and balances',again:'Social Studies',review:'Citizenship',index:9},
 {track:'NSMQ',first:'Chemistry',topic:'Chemical bonding',again:'Physics',review:'Waves and motion',index:3},
]
export function CoachFeature(){
 const [sample,setSample]=useState(samples[0])
 return <section className="bpCoach" aria-labelledby="coach-heading">
  <div className="coachSpread">
   <div className="coachIntro">
    <div className="coachKicker"><CalendarDays aria-hidden="true" size={21}/> Brilla Prep AI Study Coach</div>
    <h2 id="coach-heading">What should I <em>study today?</em></h2>
    <p>Choose your exam and the time you have. Your week adjusts to missed questions and unfinished sessions. Sign in to ask Brie for a worked example.</p>
    <a href={'/study-planner#'+sample.track+'-'+sample.index}>Build my {sample.track} plan <ArrowRight size={20} aria-hidden="true"/></a>
   </div>
   <div className="coachSheet">
    <div className="coachTabs" role="group" aria-label="Preview an exam plan">{samples.map(s=><button type="button" key={s.track} aria-pressed={sample===s} onClick={()=>setSample(s)}>{s.track}</button>)}</div>
    <div aria-live="polite">
     <div className="coachCaption">Sample day <span><Clock3 size={16} aria-hidden="true"/> 30 minutes</span></div>
     <div className="coachLine"><BookOpen aria-hidden="true"/><div><strong>{sample.first}</strong><small>{sample.topic}</small></div><b>18 min</b></div>
     <div className="coachLine"><RefreshCcw aria-hidden="true"/><div><strong>{sample.again}</strong><small>{sample.review}</small></div><b>12 min</b></div>
     <div className="coachTime" aria-hidden="true"><i/><i/></div>
     <p>Extra practice for {sample.first}, within your half hour.</p>
    </div>
   </div>
  </div>
 </section>
}
