import * as React from 'react'
import { topics, topicPath, examPath, parentPath, practicePath, referral, shortUrl, type Topic } from '../../shared/revisionTopics'
import { lessons, type Check } from './topicLessons'

function Board({ id }: { id: Topic['id'] }) {
  const board = lessons[id].board
  if (board) return <div className="space-y-2 text-lg font-semibold tabular-nums">
    <p className="mb-4 text-base text-emerald-200">{board[0]}</p>
    <p>{board[1]}</p><p>{board[2]}</p>
    <p className="border-t border-emerald-600 pt-3 text-xl text-amber-300">{board[3]}</p>
  </div>
  if (id === 'comparison') return <div className="space-y-5 leading-relaxed">
    <p><strong className="block text-sm text-amber-300">Simile</strong>The soldier fought <b className="text-amber-300">like</b> a lion.</p>
    <p className="border-t border-emerald-700 pt-4"><strong className="block text-sm text-amber-300">Metaphor</strong>The soldier <b className="text-amber-300">was</b> a lion in battle.</p>
  </div>
  if (id === 'equations') return <div className="mx-auto w-fit font-mono text-2xl leading-relaxed">
    <p>x <b className="text-amber-300">+ y</b> = 10</p>
    <p>x <b className="text-amber-300">− y</b> = 2</p>
    <p className="mt-2 border-t border-emerald-500 pt-2">2x = 12</p>
    <p className="text-amber-300">x = 6</p>
  </div>
  if (id === 'sets') return <svg viewBox="0 0 320 194" role="img" aria-label="30 learners. Rice only 10, both 8, yam only 8, neither 4." className="w-full">
    <rect x="2" y="2" width="316" height="190" rx="10" fill="none" stroke="currentColor" opacity=".6"/>
    <g className="text-emerald-200" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity=".09">
      <circle cx="111" cy="97" r="66"/><circle cx="209" cy="97" r="66"/>
    </g>
    <g textAnchor="middle" fill="currentColor" fontSize="16">
      <text x="86" y="24">Rice</text><text x="235" y="24">Yam</text>
      <g fontWeight="bold" fontSize="21"><text x="93" y="104">10</text><text x="160" y="104" className="fill-amber-300">8</text><text x="226" y="104">8</text></g>
      <text x="160" y="183">Neither = 4</text>
    </g>
  </svg>
  return <svg viewBox="0 0 320 170" role="img" aria-label="Two bent water molecules. Solid lines are covalent O–H bonds. A dotted line connects the hydrogen of one to the oxygen of the other." className="w-full">
    <g stroke="currentColor" strokeWidth="3" fill="none">
      <path d="M45 105 L54 68 M68 65 H97 M240 55 L267 20 M240 75 L267 110"/>
      <path d="M126 65 H217" className="stroke-amber-300" strokeDasharray="3 6"/>
      <path d="M14 141 H44"/><path d="M150 141 H180" className="stroke-amber-300" strokeDasharray="3 6"/>
    </g>
    <g fill="currentColor" fontSize="22" fontWeight="bold" textAnchor="middle">
      <text x="55" y="72">O</text><text x="40" y="125">H</text><text x="111" y="72">H</text>
      <text x="232" y="72">O</text><text x="280" y="21">H</text><text x="280" y="121">H</text>
    </g>
    <g fill="currentColor" fontSize="15"><text x="51" y="146">Covalent</text><text x="185" y="146">Hydrogen bond</text></g>
  </svg>
}

function Question({ check, number, interactive }: { check: Check, number: number, interactive: boolean }) {
  const [choice, choose] = React.useState<number>()
  return <section className="border-t border-slate-200 py-6">
    <h3 className="font-bold">{number}. {check.question}</h3>
    {interactive ? <>
      <div className="mt-4 grid gap-2" role="group" aria-label={'Question ' + number}>
        {check.options.map((opt, i) => <button key={opt} type="button" aria-pressed={choice === i} onClick={() => choose(i)}
          className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-3 text-left hover:border-emerald-700 focus-visible:outline-emerald-700 aria-pressed:border-emerald-800 aria-pressed:bg-emerald-50">
          <b className="mr-3 text-emerald-800">{'ABC'[i]}</b>{opt}
        </button>)}
      </div>
      <div aria-live="polite">{choice !== undefined && <p className="mt-4 border-l-4 border-amber-400 pl-4">
        <strong>{choice === check.correct ? 'Correct. ' : 'The answer is ' + check.options[check.correct] + '. '}</strong>{check.reason}
      </p>}</div>
    </> : <>
      <ol className="my-3 list-inside list-[upper-alpha]">{check.options.map(opt => <li key={opt}>{opt}</li>)}</ol>
      <details><summary>Check your answer</summary><p>{check.options[check.correct]}. {check.reason}</p></details>
    </>}
  </section>
}

// The build renders the same lesson, with native answer reveals for browsers without JavaScript.
export function TopicArticle({ topic, search = '', interactive = false, onPractice }: {
  topic: Topic, search?: string, interactive?: boolean, onPractice?: () => void
}) {
  const lesson = lessons[topic.id]
  const connections: Partial<Record<Topic['id'], [Topic['id'], string]>> = {
    water: ['acids', 'What changes when the hydrogen ion concentration in water rises?'],
    acids: ['enzymes', 'Switch from acidity to temperature. Why might an enzyme stay inactive after cooling?'],
    speed: ['energy', 'How much kinetic energy does a falling object gain?'],
    squares: ['remainders', 'Can you use a nearby multiple to find the remainder without long division?'],
  }
  const connection = connections[topic.id]
  const next = connection && topics.find(t => t.id === connection[0])
  const ref = referral(search)
  return <main id="main-content" className="min-h-screen bg-slate-50 text-slate-900">
    <article className="mx-auto max-w-5xl px-5 pb-12 pt-5 sm:px-8">
      <nav className="flex flex-wrap items-center gap-x-2 text-sm sm:gap-x-3 font-semibold text-emerald-800" aria-label="Breadcrumb">
        <a className="inline-flex min-h-12 items-center gap-2 text-base sm:text-lg font-bold" href={'/' + ref}><img src="/icons/icon-512x512.png" width="30" height="30" alt="" className="rounded-full"/>Brilla Prep</a>
        {topic.exam !== 'NSMQ' && <span className="hidden items-center gap-3 sm:flex"><span aria-hidden="true">/</span><a className="py-3 underline" href={examPath(topic) + ref}>{topic.exam} 2027</a></span>}
        <span className="shrink-0" aria-hidden="true">/</span><a href={parentPath(topic) + ref} className="py-3 underline">{topic.exam === 'NSMQ' ? 'NSMQ speed round' : topic.label}</a>
      </nav>
      <header className="mt-4 grid gap-6 rounded-3xl bg-emerald-950 p-6 text-white md:grid-cols-[1.45fr_1fr] md:items-center md:gap-10 md:p-10">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-emerald-200">{topic.label}</p>
          <h1 className="mb-4 mt-3 text-balance font-display text-3xl font-bold leading-tight md:text-4xl">{topic.heading}</h1>
          <p className="leading-relaxed">{lesson.intro}</p>
        </div>
        <div className="rounded-2xl bg-emerald-900 p-4"><Board id={topic.id}/></div>
      </header>
      <div className="mx-auto max-w-2xl text-base leading-relaxed sm:text-lg">
        <section className="my-7 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-7">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-emerald-800">{topic.video ? 'From our YouTube Short' : 'Worked example'}</h2>
          <p className="mb-4 text-xl font-bold">{topic.prompt}</p>
          {topic.video && <a className="inline-flex min-h-12 items-center gap-3 rounded-xl bg-amber-300 px-4 py-3 text-base font-bold text-emerald-950 hover:bg-amber-200"
            href={shortUrl(topic)} target="_blank" rel="noopener noreferrer" aria-label={'Watch ' + topic.name + ' on YouTube, ' + topic.seconds + ' seconds, opens in a new tab'}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><path d="M4 2v14l12-7z"/></svg>
            Watch on YouTube · {topic.seconds}s
          </a>}
        </section>
        <h2 className="text-2xl font-bold">{lesson.method}</h2>
        <ol className="my-5 space-y-5">{lesson.steps.map(([title, copy], i) =>
          <li key={title} className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 font-bold text-emerald-900">{i+1}</span>
            <div><h3 className="font-bold">{title}</h3><p className="mt-1">{copy}</p></div>
          </li>)}</ol>
        {topic.exam==='NSMQ' && <a className="my-2 inline-flex min-h-12 items-center font-bold text-emerald-800 underline" href="/nsmq">Try the four-question NSMQ speed round</a>}
        <aside className="my-6 border-l-4 border-amber-400 bg-amber-50 p-5"><h2 className="mb-1 font-bold">Watch out</h2>{lesson.trap}</aside>
        <h2 className="mt-9 text-2xl font-bold">{topic.exam === 'NSMQ' ? 'Try three speed questions' : 'Test yourself'}</h2>
        <p className="mb-4 mt-2">{topic.exam === 'NSMQ' && 'Give yourself 10 seconds per question. '}These are original Brilla Prep practice questions.</p>
        {lesson.checks.map((check, i) => <Question key={check.question} check={check} number={i+1} interactive={interactive}/>)}
        <details className="border-y border-slate-200 py-2"><summary className="cursor-pointer py-3 font-bold text-emerald-800">{lesson.extension[0]}</summary><p className="pb-4">{lesson.extension[1]}</p></details>
        <div className="mt-8 rounded-2xl bg-emerald-100 p-6">
          <h2 className="mb-2 text-xl font-bold">Ready for more {topic.label}?</h2>
          <p>Try a mixed set across the subject and review your score. No sign-up needed.</p>
          <a href={practicePath(topic, search)} onClick={onPractice} className="mt-4 inline-block rounded-xl bg-emerald-800 px-5 py-3 font-bold text-white hover:bg-emerald-900">Try {topic.exam === 'NSMQ' ? '10' : '5'} free questions</a>
          {topic.exam !== 'NSMQ' && <a href="/telegram/" className="mt-2 block py-3 font-bold text-sky-900 underline">Try the daily quiz on Telegram</a>}
        </div>
        <a href={(['Physics','Chemistry','Biology','Mathematics'].includes(topic.subject)?'/formulas/'+topic.subject.toLowerCase()+'/':'/revision/')+ref} className="inline-flex min-h-12 items-center font-bold text-emerald-800 underline">More revision resources</a>
        {connection && next && <aside className="mt-6">
          <h2 className="text-xl font-bold">Try a related NSMQ question</h2>
          <p className="mt-2">{connection[1]}</p>
          <a href={topicPath(next) + ref} className="inline-flex min-h-12 items-center font-bold text-emerald-800 underline">{next.name}</a>
        </aside>}
        <p className="mt-6 text-sm text-slate-700">{topic.video ? 'Further reading (PDF)' : 'Next lesson'} <a className="font-semibold text-emerald-800 underline" href={lesson.reading[1]}>{lesson.reading[0]}</a></p>
      </div>
    </article>
  </main>
}
