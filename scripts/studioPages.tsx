import {createHash} from 'node:crypto'
import * as React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {videoTopics as topics, topicPath} from '../shared/revisionTopics'
import type {SearchPage} from '../shared/searchPages'

const feedURL='https://brillaprep-video-studio.ghwmelite.workers.dev/api/revision-feed'
export const library='/revision/videos/'
type Example={topic:string,prompt:string,choices:string[],answer:string,reason:string}
type Entry={exam:string,subject:string,video:string,format:'short'|'workshop',seconds:number,date:string,path:string,examples:Example[]}
export type StudioPage=SearchPage & {markup:string,videoLinks:string[]}
const tracks:Record<string,string[]>={
  BECE:['Maths','Science','English','Computing','Social Studies'],
  WASSCE:['Core Maths','English','Integrated Science','Social Studies','Physics','Chemistry','Biology','Agricultural Science'],
  NSMQ:['Maths','Physics','Chemistry','Biology'],
}
const practiceSubject=(s:string)=>({Maths:'Mathematics','Core Maths':'Mathematics',Science:'Integrated Science',English:'English Language'} as Record<string,string>)[s]??s
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const video=(entry:Entry)=>'https://www.youtube.com/'+(entry.format==='short'?'shorts/':'watch?v=')+entry.video
const text=(s:unknown,n:number):s is string=>typeof s==='string'&&!!s.trim()&&s.length<=n
const slug=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const valid=(e:Entry)=>{
  if(!e||typeof e!=='object'||!Object.hasOwn(tracks,e.exam)||!tracks[e.exam].includes(e.subject)||
    !/^[\w-]{11}$/.test(e.video)||!['short','workshop'].includes(e.format)||!Number.isInteger(e.seconds)||
    !/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!(Date.parse(e.date)<=Date.now())||
    !/^\/revision\/videos\/[a-z0-9-]{3,180}\/$/.test(e.path)||!Array.isArray(e.examples))return false
  const short=e.format==='short'
  if(e.seconds<(short?10:180)||e.seconds>(short?60:1200)||e.examples.length!==(short?1:8))return false
  return e.examples.every(q=>q&&text(q.topic,120)&&text(q.prompt,900)&&text(q.reason,2200)&&q.reason.length>=30&&
    text(q.answer,500)&&Array.isArray(q.choices)&&[0,2,4].includes(q.choices.length)&&q.choices.every(s=>text(s,100))&&
    (!q.choices.length||q.choices.includes(q.answer)))&&
    (!short||e.path===library+slug(e.exam+' '+e.subject+' '+e.examples[0].topic)+'/')
}

function Layout({heading,intro,children,home=false}:{heading:string,intro:string,children:React.ReactNode,home?:boolean}){
  return <main id="main-content" className="min-h-screen bg-slate-50 px-5 pb-12 pt-5 text-slate-900">
    <div className="mx-auto max-w-3xl">
      <nav className="mb-5 flex flex-wrap items-center gap-4 font-semibold text-emerald-800">
        <a href="/" className="inline-flex items-center gap-2 py-2 text-lg font-bold"><img src="/icons/icon-192x192.png" width="32" height="32" alt=""/>Brilla Prep</a>
        <a href="/revision/" className="py-3 underline">Revision Hub</a>
        {!home&&<a href={library} className="py-3 underline">Video lessons</a>}
      </nav>
      <header className="rounded-3xl bg-emerald-950 p-6 text-white sm:p-9">
        <p className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-300">Brilla Prep · Ghana</p>
        <h1 className="text-balance font-display text-3xl font-bold leading-tight sm:text-4xl">{heading}</h1>
        <p className="mt-4 text-lg leading-relaxed">{intro}</p>
      </header>
      {children}
      <a className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-sky-100 px-5 py-3 font-bold text-sky-900 hover:bg-sky-200" href="/telegram/">Try the daily BECE or WASSCE quiz on Telegram →</a>
      <nav className="mt-8 flex flex-wrap gap-5 border-t pt-5 font-bold text-emerald-800 underline">
        <a href="/bece-2027">BECE revision</a><a href="/wassce-2027">WASSCE revision</a>
        <a href="/nsmq">NSMQ practice</a><a href="/readiness">Free practice</a>
      </nav>
    </div>
  </main>
}

function Worked({example:q,index,id}:{example:Example,index:number,id:string}){
  return <section id={id} aria-labelledby={id+'-prompt'} className="my-5 rounded-2xl border border-slate-200 bg-white p-5 leading-relaxed sm:p-7">
    <p className="mb-2 text-sm font-semibold text-emerald-800">Question {index} · {q.topic}</p>
    <h3 id={id+'-prompt'} className="text-xl font-bold">{q.prompt}</h3>
    {!!q.choices.length&&<ol className="my-4 space-y-2">{q.choices.map((s,i)=>
      <li key={i} className="rounded-lg bg-slate-50 px-4 py-3"><b className="mr-3 text-emerald-800">{'ABCD'[i]}</b>{s}</li>)}</ol>}
    <details className="mt-4 border-t border-slate-200">
      <summary className="cursor-pointer py-4 font-semibold text-emerald-800">Check the answer and working</summary>
      <p><strong>Answer</strong> · {q.answer}</p>
      <p className="mt-2">{q.reason}</p>
      <a className="mt-2 inline-block py-3 font-semibold text-emerald-800 underline" href={'#'+id}>Link to question {index}</a>
    </details>
  </section>
}

function lesson(entries:Entry[]):StudioPage {
  const first=entries[0]
  const {exam,subject,format,path}=first
  const workshop=format==='workshop'
  const name=exam+' '+subject
  const topic=first.examples[0].topic
  const heading=workshop?name+' workshop · '+first.date:name+' practice on '+topic
  const title=workshop?name+' | 8 worked questions | '+first.date+' | Brilla Prep':name+' | '+topic+' questions and answers | Brilla Prep'
  const skills=[...new Set(entries.flatMap(e=>e.examples.map(q=>q.topic)))]
  const list=skills.slice(0,3).join(', ')
  const description=workshop?'Solve eight '+name+' questions from the '+first.date+' workshop covering '+list+'. Check each solution alongside the Brilla Prep workshop.':
    'Practise '+topic+' for '+name+'. Try the question, check the explanation and watch the Brilla Prep video before starting a free subject quiz.'
  const params=new URLSearchParams({exam,subject:practiceSubject(subject)})
  const intro=workshop?'Try each question before watching the solution. Give yourself one point for each correct answer, then revisit the topics you missed.':
    'Choose your answer before opening the working. Watch the Short and see if you can explain the method in your own words.'
  const markup=renderToStaticMarkup(<Layout heading={heading} intro={intro}>
    {entries.map((e,i)=><article key={e.video} id={'video-'+e.video} className="mt-8">
      <h2 className="text-xl font-bold">{workshop?'Eight worked examples':e.examples[0].topic+' · '+e.date}</h2>
      <a href={video(e)} className="mt-4 inline-flex items-center rounded-xl bg-amber-300 px-5 py-3 font-bold text-emerald-950" target="_blank" rel="noopener noreferrer">
        {workshop?'Watch the workshop on YouTube':'Watch the Short on YouTube'} · {Math.floor(e.seconds/60)}:{String(e.seconds%60).padStart(2,'0')}
      </a>
      {e.examples.map((q,j)=><Worked key={j} example={q} id={'question-'+e.video+'-'+(j+1)} index={workshop?j+1:i+1}/>)}
    </article>)}
    <aside className="rounded-2xl bg-emerald-100 p-6">
      <h2 className="mb-2 text-xl font-bold">Keep practising {name}</h2>
      <p>Try a mixed set across the subject and see which topics need more work.</p>
      <a className="mt-4 inline-block rounded-xl bg-emerald-800 px-5 py-3 font-bold text-white" href={'/readiness?'+params}>Try 10 free questions</a>
    </aside>
  </Layout>)
  return {path,heading,title,description,markup,videoLinks:entries.map(video),skills}
}

// A malformed release aborts the build. Pages keeps the previous deployment intact.
export function createStudioPages(input:unknown){
  const feed=input as {version:string,schema:number,articles:Entry[]}
  if(feed?.schema!==1||!Array.isArray(feed.articles)||feed.version!==digest(feed.articles))throw Error('Invalid Studio release')
  const ids=new Set<string>(topics.map(t=>t.video))
  const groups=new Map<string,Entry[]>()
  for(const entry of feed.articles){
    if(!valid(entry)||ids.has(entry.video))throw Error('Unsafe or repeated Studio record')
    ids.add(entry.video)
    const group=groups.get(entry.path)??[]
    if(group.length&&(entry.format!=='short'||group[0].format!=='short'||entry.exam!==group[0].exam||entry.subject!==group[0].subject))throw Error('Conflicting topic paths')
    group.push(entry)
    groups.set(entry.path,group)
  }
  const batches=[...groups.values()]
  const pages=batches.map(lesson)
  const heading='Video revision lessons'
  const description='Practise BECE, WASSCE and NSMQ questions with Brilla Prep videos, worked answers and free subject quizzes for students in Ghana.'
  const exams:Record<string,string>={
    BECE:'Basic Education Certificate Examination',
    WASSCE:'West African Senior School Certificate Examination',
    NSMQ:'National Science and Maths Quiz',
  }
  const cards=[
    ...pages.map((p,i)=>({exam:batches[i][0].exam,path:p.path,name:p.heading,
      preview:batches[i][0].format==='workshop'?'Eight questions covering '+p.skills!.join(', '):batches[i][0].examples[0].prompt})).reverse(),
    ...topics.map(t=>({exam:t.exam,path:topicPath(t),name:t.label+' · '+t.name,preview:t.prompt})),
  ]
  const markup=renderToStaticMarkup(<Layout heading={heading} intro={description} home>
    {Object.keys(tracks).map(exam=><section key={exam} id={exam.toLowerCase()} className="mt-8">
      <h2 className="text-2xl font-bold">{exam}</h2>
      <p className="mb-4 text-slate-700">{exams[exam]}</p>
      <ul className="space-y-3">{cards.filter(c=>c.exam===exam).map(c=>
        <li key={c.path}><a href={c.path} className="block break-words rounded-xl border border-emerald-200 bg-white p-5 hover:bg-emerald-50">
          <span className="font-bold text-emerald-800 underline">{c.name}</span>
          <span className="mt-2 block leading-relaxed text-slate-700">{c.preview}</span>
        </a></li>
      )}</ul>
    </section>)}
  </Layout>)
  const lessons=Object.keys(tracks).flatMap(exam=>cards.filter(c=>c.exam===exam).map(({path,name})=>({path,name})))
  pages.unshift({path:library,heading,title:'BECE, WASSCE & NSMQ Video Lessons | Brilla Prep',description,markup,videoLinks:[],lessons})
  return {pages,version:feed.version}
}

export async function studioPages(){
  if(process.env.CF_PAGES!=='1'&&!process.env.CF_PAGES_BRANCH&&process.env.BRILLA_STUDIO_LIVE!=='1'){
    return createStudioPages({schema:1,version:digest([]),articles:[]})
  }
  for(let attempt=0;attempt<3;attempt++){
    try{
      const response=await fetch(feedURL,{redirect:'error',signal:AbortSignal.timeout(12000)})
      if(!response.ok)throw Error('Studio unavailable')
      return createStudioPages(await response.json())
    }catch(err){
      if(attempt===2)throw err
      await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)))
    }
  }
  throw Error('Missing Studio release')
}
