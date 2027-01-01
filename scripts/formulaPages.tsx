import * as React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Atom, Bookmark, BookOpen, Calculator, ChevronDown, Download, FlaskConical, Leaf, Layers, Search, Sigma, ArrowUpRight, X, Timer, Zap} from 'lucide-react'
import {subjects,keys,formulas,working,example,type Formula,type Subject} from '../shared/formulaBank'
import {rounds,type Track} from '../shared/formulaRound'
import {visibleTopics,topicPath} from '../shared/revisionTopics'
import {visibleGuides,type SearchPage} from '../shared/searchPages'
import {practicalPages} from '../shared/practicals'

const icons={physics:Atom,mathematics:Sigma,biology:Leaf,chemistry:FlaskConical}
const bank=(s?:Subject)=>'/formulas/'+(s?s+'/':'')
const svg={size:19,'aria-hidden':true} as const
const sheet=(s:Subject)=><a key={s} className="fb-sheet" download href={'/sheets/'+s+'.pdf'}><Download {...svg}/>{subjects[s]} PDF</a>
function Layout({title,intro,children,hub=false}:{title:string,intro:string,children:React.ReactNode,hub?:boolean}){
 return <main id="main-content" className="fb">
  <div className="fb-sky">
   <nav className="fb-inner fb-top" aria-label="Study resources">
    <a className="fb-brand" href="/"><img src="/icons/icon-192x192.png" alt="" width="34" height="34"/>Brilla Prep</a>
    <a href={hub?bank():'/revision/'}>{hub?'Formula Bank':'Revision Hub'} <ArrowUpRight {...svg}/></a>
   </nav>
   <header className="fb-inner fb-hero">
    <div><p className="fb-overline">BECE <span>•</span> WASSCE <span>•</span> NSMQ</p>
     <h1>{title}</h1><p>{intro}</p></div>
    <svg viewBox="0 0 324 166" className="fb-art" fill="none" aria-hidden="true">
     <g stroke="#9ccbcf" opacity=".4"><path d="M21 142H310m-8-5 8 5-8 5M43 156V10l-5 7m5-7 5 7"/><path d="M43 34H163V142M93 66v76m140-76v76" strokeDasharray="4 5"/></g>
     <path d="M43 142Q163 -74 283 142" stroke="#68edc4" strokeWidth="3.5" strokeLinecap="round"/>
     <path d="M163 34 233 71 283 142" stroke="#ffe293" strokeDasharray="4 4"/>
     <g fill="#ffdc69" stroke="#123246" strokeWidth="3">{[[43,142],[163,34],[233,71],[283,142]].map(([x,y])=><circle key={x} cx={x} cy={y} r="6"/>)}</g>
     <g fill="#cefff1" fontFamily="Georgia,serif" fontSize="20" fontStyle="italic"><text x="51" y="22">y</text><text x="301" y="164">x</text><text x="103" y="104">y = ax² + bx + c</text></g>
    </svg>
   </header>
  </div>
  <div className="fb-inner fb-body">
   <label className="fb-search" data-js="" hidden><Search size={22} aria-hidden="true"/><input type="search" aria-label={hub?'Search revision resources':'Search formulas'} placeholder={hub?'Search lessons or exams':'Search by topic or symbol'}/></label>
   {children}
   <footer><a href="/study-planner">Plan my week</a><a href="/telegram/">Telegram practice</a><a href="/revision/videos/">Video lessons</a><a href="/editorial-standards">Corrections</a></footer>
  </div>
 </main>
}
function Status(){
 return <><p className="fb-status" role="status" aria-live="polite"></p><button data-clear="" hidden>Clear filters</button></>
}
function Card({f}:{f:Formula}){
 const Icon=icons[f.subject]
 const lesson=visibleTopics(false).find(t=>t.id===f.lesson)
 const link=bank(f.subject)+'#'+f.id
 const message=encodeURIComponent(f.name+' · Brilla Prep https://brillaprep.org'+link)
 return <article className={'fb-card '+f.subject} data-item={f.id} id={f.id} data-search={[f.name,f.expression,subjects[f.subject],f.hint,...f.fields.map(x=>x[0])].join(' ')}>
   <div className="fb-row"><a className="fb-tag" href={bank(f.subject)}><Icon {...svg}/>{subjects[f.subject]}</a>
    <button data-js="" hidden data-save="" aria-pressed="false" aria-label={'Save '+f.name}><Bookmark {...svg}/></button>
   </div>
   <h2>{f.name}</h2>
   <p className="fb-equation">{f.expression}</p>
   <details>
    <summary>Explore formula <ChevronDown {...svg}/></summary>
    <div className="fb-detail">
     <p>{f.hint}</p>
     <h3>Worked example</h3>
     <ul>{f.fields.map(([label,value])=><li key={label}>{label} = {value}</li>)}</ul>
     <p className="fb-result">{working(f,f.fields.map(row=>row[1]))} ≈ {example(f)}</p>
     <div data-tools=""></div>
     <div className="fb-links">
      {lesson&&<a href={topicPath(lesson)}>Lesson · {lesson.name}</a>}
      {['WASSCE','NSMQ',...f.bece?['BECE']:[]].map(exam=><a key={exam} href={'/readiness?'+new URLSearchParams({exam,subject:exam==='BECE'&&f.subject!=='mathematics'?'Integrated Science':subjects[f.subject],quick:'1'})}>{exam} subject quiz</a>)}
     </div>
     <div className="fb-links"><a href={link}>Direct link</a><a href={'https://wa.me/?text='+message} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a><a href={'https://t.me/share/url?url='+encodeURIComponent('https://brillaprep.org'+link)+'&text='+encodeURIComponent(f.name+' · Brilla Prep')} target="_blank" rel="noopener noreferrer">Telegram ↗</a></div>
    </div>
   </details>
 </article>
}
function Challenge({track}:{track:Track}){
 return <>
  <aside className="fr-banner" id="formula-challenge" data-js="" hidden>
   <div className="fr-clock"><Timer size={32} aria-hidden="true"/></div>
   <div><small>DAILY CHALLENGE</small><h2>Formula Sprint</h2>
    <p data-record="">5 calculations · 90 seconds or untimed</p></div>
   <button data-launch=""><Zap {...svg}/>Play today’s round</button>
  </aside>
  <dialog className="fr" aria-labelledby="fr-title" data-round="">
   <div className="fb-row"><b className="fr-brand"><Timer {...svg}/> Formula Sprint</b>
    <button data-exit="" aria-label="Close challenge"><X {...svg}/></button></div>
   <h2 id="fr-title" tabIndex={-1}>Pick your challenge</h2>
   <div data-setup="">
    <p>Choose the right answer for five calculations. Review every solution at the end.</p>
    <label>Practice track<select data-track="" defaultValue={track}>{(Object.keys(rounds) as Track[]).map(t=><option key={t} value={t}>{rounds[t]}</option>)}</select></label>
    <fieldset><legend>Play at your pace</legend>
     <label><input type="radio" name="clock" value="timed" defaultChecked/>90 seconds</label>
     <label><input type="radio" name="clock" value="practice"/>Untimed</label>
    </fieldset>
    <p data-best=""></p>
    <button className="fb-primary" data-start="">Start round →</button>
   </div>
   <div data-play="" hidden>
    <div className="fb-row"><b data-progress=""/><b role="timer" data-time=""/></div>
    <progress max={5} value={0} aria-label="Questions answered"/>
    <p className="fr-given" data-given=""/>
    <div data-choices=""/>
    <div className="fb-row"><button data-skip="">Skip</button><button className="fb-primary" data-submit="" disabled>Next →</button></div>
   </div>
   <div data-review="" hidden>
    <p data-report="" role="status"/>
    <div className="fb-row fr-actions"><button className="fb-primary" data-retry="">Retry missed</button><button data-again="">Choose a round</button></div>
    <div data-solutions=""/>
    <div className="fb-links"><a data-quiz="" href="/readiness">Free subject quiz</a><a href="/pricing">Explore Premium practice</a></div>
   </div>
  </dialog>
 </>
}
function bankPage(subject?:Subject):SearchPage{
 const rows=keys.map(s=>formulas.filter(f=>f.subject===s))
 const entries=subject?formulas.filter(f=>f.subject===subject):
  Array.from({length:Math.max(...rows.map(row=>row.length))},(_,i)=>rows.flatMap(row=>row.slice(i,i+1))).flat()
 const title=subject?subjects[subject]+' formulas':'Formula Bank'
 const intro=subject?'Explore '+entries.length+' '+subjects[subject].toLowerCase()+' formulas with worked examples, calculators and a free printable sheet.':'Explore '+entries.length+' formulas, try your own numbers or race the clock in a daily challenge.'
 const path=bank(subject)
 return {path,heading:title,title:title+' for Ghanaian students | Brilla Prep',description:intro+' Revise for WASSCE and NSMQ in Ghana.',
  lessons:entries.map(f=>({name:f.name,path:bank(f.subject)+'#'+f.id})),
  markup:renderToStaticMarkup(<Layout title={title} intro={intro}>
   <nav aria-label="Formula subjects" className="fb-filters">
    <a href={bank()} aria-current={!subject?'page':undefined}>All subjects</a>
    {keys.map(s=><a key={s} aria-current={s===subject?'page':undefined} href={bank(s)}>{subjects[s]}</a>)}
    <button hidden data-js="" data-saved="" aria-pressed="false"><Bookmark {...svg}/> Saved</button>
   </nav>
   <Challenge track={subject??'mixed'}/>
   <div className="fb-row fb-heading">
    <div><h2>{subject?'Practise '+subjects[subject].toLowerCase():'Explore formulas'}</h2><Status/></div>
    <button className="fb-primary" data-js="" hidden data-deck=""><Layers {...svg}/>Flashcards</button>
   </div>
   <div className="fb-downloads">{subject?sheet(subject):keys.map(sheet)}</div>
   <div className="fb-grid">{entries.map(f=><Card key={f.id} f={f}/>)}</div>
   <dialog aria-label="Formula flashcards"><div className="fb-row"><b data-step=""/><button data-close="" aria-label="Close flashcards"><X {...svg}/></button></div>
    <div aria-live="polite"><h2 data-prompt=""/><p className="fb-equation" data-answer=""/><p data-tip=""/></div>
    <div className="fb-row"><button data-prev="">Back</button><button className="fb-primary" data-next="">Reveal formula</button></div>
   </dialog>
  </Layout>)}
}

export function formulaPages(agriculture:boolean,videos:SearchPage[]): SearchPage[]{
 const title='Revision Hub'
 const intro='Find a worked answer, practise a topic or try a science practical.'
 const groups=[
  {type:'Study tools',items:[{name:'Formula Bank',path:bank(),label:'Calculators and printable sheets'},{name:'Formula Sprint',path:bank()+'#formula-challenge',label:'5 daily calculations · 90 seconds'},{name:'Study planner',path:'/study-planner',label:'Plan your week'},{name:'NSMQ speed round',path:'/nsmq',label:'Science and maths'},{name:'Video lessons',path:'/revision/videos/',label:'BECE · WASSCE · NSMQ'},{name:'Exam timetable',path:'/exam-timetable',label:'BECE · WASSCE'},{name:'Readiness check',path:'/readiness',label:'Free subject practice'}]},
  {type:'Formula sheets',items:keys.map(s=>({name:subjects[s]+' formulas',label:'Flashcards · PDF',path:bank(s)}))},
  {type:'Science practicals',items:practicalPages.map(p=>({name:p.heading,label:'Virtual Lab',path:p.path}))},
  {type:'Subject guides',items:visibleGuides(agriculture).map(g=>({name:g.title,label:'Practice questions',path:g.path}))},
  {type:'Worked lessons',items:visibleTopics(agriculture).map(t=>({name:t.name,label:t.label,path:topicPath(t)}))},
  {type:'Video practice',items:videos.map(v=>({name:v.heading,label:'Watch and practise',path:v.path}))}
 ].filter(group=>group.items.length)
 const hub:SearchPage={path:'/revision/',title:'Revision Hub | BECE, WASSCE and NSMQ resources | Brilla Prep',description:intro+' Explore Brilla Prep study resources for Ghana.',heading:title,
  lessons:groups.flatMap(group=>group.items),
  markup:renderToStaticMarkup(<Layout title={title} intro={intro} hub>
   <nav className="fb-filters" aria-label="Filter resources" data-js="" hidden>{['All resources',...groups.map(g=>g.type)].map((name,i)=><button key={name} data-filter={i} aria-pressed={!i}>{name}</button>)}</nav>
   <Status/>
   {groups.map((group,i)=><section key={group.type} data-group={i+1}><h2>{group.type}</h2>
   <div className="fb-grid">{group.items.map(item=><a className="fb-resource" key={item.path} data-item={item.path} data-search={[item.name,item.label,group.type].join(' ')} href={item.path}>
    <small>{item.path===bank()?<Calculator {...svg}/>:<BookOpen {...svg}/>}{item.label}</small>
    <strong>{item.name} <ArrowUpRight {...svg}/></strong></a>)}</div></section>)}
  </Layout>)}
 return [hub,bankPage(),...keys.map(s=>bankPage(s))]
}
