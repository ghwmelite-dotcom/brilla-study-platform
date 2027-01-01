import {ScienceFollowUps} from './ScienceFollowUps'
import {TopicLinks} from './TopicLinks'
import {Link} from 'react-router-dom'
import {speedRound,plantRiddles} from '../../shared/searchPages'

export default function SpeedRound(){
  const ref=new URLSearchParams(location.search).get('ref')
  return <main id="main-content" className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900">
    <article className="mx-auto max-w-3xl space-y-6">
      <Link to="/" className="font-bold text-emerald-800 underline">Brilla Prep</Link>
      <header className="rounded-2xl bg-emerald-950 p-6 text-white">
        <p className="font-semibold text-amber-300">National Science and Maths Quiz</p>
        <h1 className="my-3 font-display text-4xl font-bold">NSMQ speed round</h1>
        <p>Give yourself 10 seconds per question. Say your answer aloud, including the units, then check the working. Score one point per correct answer.</p>
      </header>
      <a href="#speed-1" className="inline-flex min-h-12 items-center font-semibold text-emerald-800 underline">Start the four-question round</a>
      {speedRound.map(([subject,question,answer],i)=>{
        const params=new URLSearchParams({exam:'NSMQ',subject})
        if(ref&&/^[\w-]{1,64}$/.test(ref))params.set('ref',ref)
        return <section id={'speed-'+(i+1)} key={subject} className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-bold text-emerald-800">{i+1} / 4 · {subject}</h2>
          <p className="my-4 text-xl font-semibold">{question}</p>
          <details className="border-t border-slate-200">
            <summary className="cursor-pointer py-3 font-bold text-emerald-800">Show answer and reasoning</summary>
            <p>{answer}</p>
          </details>
          <Link className="mt-3 inline-block rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white" to={'/readiness?'+params}>Try 10 free {subject} questions</Link>
        </section>
      })}
      <ScienceFollowUps/>
      <section id="science-riddles" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <h2 className="text-2xl font-bold">Science riddles on plant transport</h2>
        <p className="mt-2">Bonus round · Name each tissue and explain which clue gave it away.</p>
        {plantRiddles.map(([question,answer],i)=><div key={question} className="mt-5 border-t border-emerald-200 pt-4">
          <h3 className="font-bold text-emerald-800">Riddle {i+1}</h3>
          <p className="mt-2">{question}</p>
          <details><summary className="cursor-pointer py-3 font-bold text-emerald-800">Reveal answer {i+1}</summary><p>{answer}</p></details>
        </div>)}
      </section>
      <TopicLinks exam="NSMQ"/>
      <p>These are original Brilla Prep exercises for independent NSMQ training.</p>
      <nav className="flex flex-wrap gap-5 font-semibold text-emerald-800 underline">
        <a href="/formulas/">Formula Bank</a><a href="/revision/">Revision Hub</a>
        <a href="/schools">Coach a team</a><a href="/study-planner">Plan my week</a>
        <Link to="/bece-2027">BECE revision</Link><Link to="/wassce-2027">WASSCE revision</Link>
      </nav>
    </article>
  </main>
}
