import * as React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import type {SearchPage} from '../shared/searchPages'

const support='support@brillaprep.org'
const mail=<a href={'mailto:'+support}>{support}</a>
const pages:readonly (readonly [string,string,string,string,React.ReactNode])[]=[
 ['/about','About Brilla Prep','Exam practice made for Ghana','Learn how Brilla Prep helps Ghanaian JHS and SHS learners prepare for BECE, WASSCE and the National Science and Maths Quiz.',
 <><h2>Start with a question</h2><p>Choose a subject and <a href="/readiness">try ten free questions</a>. Use your result to pick a topic. Work through an example, then try a fresh question without your notes.</p>
 <h2>Choose a study route</h2>
 <ul><li><a href="/bece-2027">BECE revision</a> for JHS students building confidence with short exercises.</li><li><a href="/wassce-2027">WASSCE revision</a> for SHS students practising core subjects and electives.</li><li><a href="/nsmq">NSMQ training</a> for contestants and coaches comparing speed and reasoning.</li></ul>
 <h2>Who creates the practice?</h2><p>Brilla Prep is an independent Ghanaian study platform. The Brilla Prep team prepares revision resources, including AI-assisted explanations and narrated videos. Our practice scores describe the questions attempted. They cannot predict an official result.</p>
 <p>Read <a href="/editorial-standards">how we check lessons</a> or <a href="/schools">run a school practice session</a>.</p></>],
 ['/editorial-standards','Editorial standards and corrections','How to check a Brilla Prep lesson','See the standards for original practice questions, answer checks, AI narration, source updates and corrections on Brilla Prep.',
 <><h2>Question and answer checks</h2><p>Our standard for new topic guides is to state the task, work through the method, explain a likely error and offer a different question to try. Before publication, a reviewer should solve the question independently and compare the result, units and assumptions with the explanation.</p>
 <h2>Reviewers and AI</h2><p>Brilla Prep takes responsibility for editorial decisions. AI can assist with drafting, speech and animation. An AI voice is not evidence of academic review. Only treat a resource as independently reviewed when the page identifies the reviewer and the scope of the check.</p>
 <h2>Dates and exam materials</h2><p>Original practice questions are written for revision. Do not treat them as official papers or predictions. Check the <a href="/exam-timetable">exam timetable</a> for source links and provisional dates. Your school can confirm which paper applies to you.</p>
 <h2>Found a mistake?</h2><p>Email {mail} with the page link, the disputed step and your reasoning. Our correction process is to reproduce the issue, check the source and revise or withdraw affected material. Please omit candidate numbers and other personal details.</p></>],
 ['/schools','Teacher resources and school partnerships','Run a 20-minute school practice session','Use a free classroom routine for BECE, WASSCE or NSMQ revision, and find out how to discuss a school partnership with Brilla Prep.',
 <><h2>One phone, a board and a class</h2><p>Print this page or copy the three prompts below onto the board. Choose one question from the <a href="/revision/videos/">worked lesson library</a>. Keep the answer covered.</p>
 <ol><li><b>Minutes 0–4</b> · Everyone writes an answer and the first step in silence.</li><li><b>Minutes 4–10</b> · In pairs, compare methods. Circle the first difference.</li><li><b>Minutes 10–15</b> · Reveal the explanation. Ask a volunteer to explain the most tempting mistake.</li><li><b>Minutes 15–20</b> · Change one value or example. Collect the new answers and choose tomorrow’s topic.</li></ol>
 <h2>Copy these prompts</h2><p>What did the question ask? Which step changed my mind? Can I solve a new example without help?</p>
 <h2>Work with Brilla Prep</h2><p>Teachers, clubs and science coordinators can email {mail} with a subject, year group, group size and learning goal. Leave out student names and scores. You can also <a href="/study-planner">plan the next seven days</a>.</p></>],
 ['/contact','Contact Brilla Prep Ghana','Get help from Brilla Prep','Contact the Brilla Prep team about a study question, a lesson correction, account support or a school partnership in Ghana.',
 <><h2>Email the support team</h2><p>{mail}</p><h2>What to include</h2><ul><li>For a lesson correction, share the page link, question and step that needs checking.</li><li>For an access issue, name the page and describe the error. Include the device and browser if relevant.</li><li>For a school enquiry, describe the subject and year group. See our <a href="/schools">teacher resources</a>.</li></ul>
 <p>Keep passwords, PINs, payment codes and candidate details private. If you attach a screenshot, hide personal information first.</p>
 <p>Read the <a href="/editorial-standards">correction process</a> or compare <a href="/pricing">study plans</a>.</p></>],
 ['/study-planner','Free BECE, WASSCE and NSMQ study planner','AI Study Coach','Build a week around your exam. Check your weak spots, make up missed work and ask Brie for a worked example.',
 <>
  <div id="planner">
   <aside>
    <form id="weekForm">
     <h2>Plan your week</h2>
     <fieldset><legend>Exam</legend><div id="tracks"></div></fieldset>
     <fieldset><legend>Subjects <span id="selectionCount"></span></legend><div id="choices"></div></fieldset>
     <label id="moreSubjects">More subjects · self-study<select id="suggested"/></label><details id="extra"><summary>Add your own subject</summary>
      <label>Subject or topic<input id="custom" maxLength={48} placeholder="e.g. Economics"/></label>
      <button id="addSubject" type="button">Add subject</button>
      <p>Custom subjects use your own notes and questions.</p>
     </details>
     <label>Give extra time to<select id="focusSubject"/></label>
     <div className="timing"><label>Start date<input type="date" required id="start" min="2020-01-01" max="2099-12-24"/></label>
     <label>Daily study time<select id="minutes">{[10,15,20,30,45,60,90,120,150,180].map(n=><option key={n} value={n}>{n} min</option>)}</select></label></div>
     <label>Exam date <span className="optional">(optional)</span><input type="date" id="examDate" min="2020-01-02" max="2099-12-31"/></label>
     <p id="planNote" role="status"></p>
     <button className="build" id="createWeek">Build my week</button>
    </form>
    <div id="accountCoach" className="coachBox">
     <strong>Sync across devices</strong><p id="syncText" role="status">Checking for a student account…</p>
     <div id="syncActions"></div>
    </div>
    <p id="local"></p>
    <button type="button" id="forget">Clear this device’s plan</button>
   </aside>
   <section id="weekView" aria-label="Your study timetable">
    <div className="planTop"><div><span id="range"></span><h2 id="planTitle" tabIndex={-1}>Seven days of practice</h2></div><button type="button" id="printWeek">Print week</button></div>
    <div id="progressLine"><progress id="progress" max="14" value="0" aria-label="Sessions completed"/><span id="progressLabel"></span></div>
    <div id="weekResult" aria-label="Choose a day"></div>
    <div id="coachNote"></div>
    <details className="coachBox" id="checkPanel"><summary>Check your starting point</summary>
     <p>Try three questions in a subject. Your first answers help set study time for upcoming sessions.</p>
     <label>Diagnostic subject<select id="checkSubject"></select></label><div id="checkQuiz"></div>
    </details>
    <div id="sessions"></div>
    <p role="status" id="update"></p>
    <div className="planEnd"><button type="button" id="nextDay">Next day</button><button type="button" id="newWeek">Plan next week</button></div>
    <details className="coachBox" id="grades"><summary>Subject grade estimates</summary><div id="gradeList"></div></details>
    <details className="coachBox" id="forecast"><summary>Readiness &amp; achievements</summary><div id="evidence"></div>
     <a href="/my-plan">Open my account study plan</a></details>
    <details className="coachBox"><summary>Study reminders &amp; Telegram</summary>
     <label>Study time in Ghana<input type="time" id="alertTime" defaultValue="17:00"/></label>
     <p>Import this week into your calendar for reminders five minutes before each session. Import once and replace old events if you change your plan.</p>
     <button type="button" id="downloadWeek">Download calendar</button>
     <p>Review your selected day’s subjects and times in Telegram before sending. Scores stay private.</p>
     <button type="button" id="telegram">Share this day on Telegram</button>
    </details>
    <details className="coachBox"><summary>Parent view</summary>
     <p>Linked parents with active access can see account session totals and practice estimates. They cannot open the saved planner or its individual answers here.</p>
     <div id="family"></div>
     <a href="/parent">Open parent dashboard</a>
    </details>
    <div id="printList"></div>
   </section>
  </div>
  <noscript><p>Enable JavaScript for the timetable, or <a href="/readiness">choose a free subject quiz</a>.</p></noscript>
 </>]
] as const

export function trustPages(videos:Pick<SearchPage,'path'|'heading'>[]=[]):SearchPage[]{
 const picks=['bece','wassce','nsmq'].flatMap(exam=>videos.filter(v=>v.path.startsWith('/revision/videos/'+exam+'-')).slice(-1))
 return pages.map(([path,name,heading,description,body])=>({
  path,heading,description,title:name+' | Brilla Prep',
  markup:renderToStaticMarkup(<main id="main-content" className="bpInfo" lang="en-GH">
   <nav><a href="/"><img width="36" height="36" alt="" src="/icons/icon-192x192.png"/>Brilla Prep</a><a href="/revision/videos/">Video lessons</a></nav>
   <header><div><small>{path==='/study-planner'?'Brilla Prep   /   Study planner':'BRILLA PREP   /   GHANA'}</small><h1>{heading}</h1><p>{description}</p></div>
   {path==='/study-planner'&&<svg viewBox="0 0 305 164" fill="none" aria-hidden="true">
    <g transform="rotate(-8 155 80)" strokeLinejoin="round">
     <path d="M34 46Q92 22 153 48Q215 22 274 46V140Q212 119 153 144Q93 119 34 140Z" fill="var(--mint)" stroke="var(--mint)" strokeWidth="10"/>
     <path d="M34 34Q92 10 153 36Q215 10 274 34V128Q212 107 153 132Q93 107 34 128Z" fill="var(--paper)"/>
     <path d="M153 36V132" stroke="var(--line)" strokeWidth="5"/>
     <path d="M57 49Q90 40 130 50M57 65Q90 56 130 66M57 81Q90 72 130 82M57 97Q80 90 98 93" stroke="var(--teal)" strokeWidth="4" strokeLinecap="round"/>
     <path d="M176 88V69H190V88M199 85V54H213V85M222 85V40H236V85" fill="var(--gold)"/>
     <path d="M176 105Q211 94 250 102" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round"/>
     <path d="M114 120L195 57L206 71L124 134L102 140Z" fill="var(--gold)" stroke="var(--ink)" strokeWidth="3"/>
     <path d="M102 140L114 120L124 134Z" fill="var(--ink)"/>
    </g><path d="M40 4L46 20L61 26L46 31L40 48L34 31L18 26L34 20ZM270 106L274 119L288 124L274 128L270 141L265 128L252 124L265 119Z" fill="var(--gold)"/>
   </svg>}</header>
   <article>{body}
    {path==='/schools'&&picks.length>0&&<section>
     <h2>Choose a question for your class</h2>
     <p>Ask everyone to write down an answer before you reveal the working. Invite two learners to explain how they got there.</p>
     <ul>{picks.map(v=><li key={v.path}><a href={v.path}>{v.heading}</a></li>)}</ul>
    </section>}
   </article><footer>{pages.filter(([href])=>href!==path).map(([href,label])=><a key={href} href={href}>{label}</a>)}</footer>
  </main>)
 }))
}
