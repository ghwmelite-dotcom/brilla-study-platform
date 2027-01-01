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
 ['/study-planner','Free BECE, WASSCE and NSMQ study planner','Plan seven days of revision','Choose two subjects, a daily time budget and a starting day to make a free printable revision timetable for your week in Ghana.',
 <><h2>Build a weekly timetable</h2><p>Use the first slot for a topic you missed and the second for a subject you want to retain. This timetable runs on your device.</p>
 <form id="weekForm"><label>First topic<input maxLength={55} required defaultValue="Maths"/></label><label>Second topic<input maxLength={55} required defaultValue="Science"/></label>
 <label>Minutes per day<input type="number" min="10" max="180" step="5" defaultValue="30" required/></label>
 <label>Start on<select>{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(x=><option key={x}>{x}</option>)}</select></label>
 <button>Build my week</button></form><ol id="weekResult" aria-live="polite"></ol>
 <h2>A simple routine</h2><p>Alternate the two topics for six days. Each day, use the last five minutes to explain a mistake. On day seven, retest yourself on both. Print your plan using your browser’s print menu.</p><p><a href="/readiness">Choose a free practice check</a> or <a href="/study-minute">try the daily question</a>.</p></>]
] as const

export function trustPages(videos:Pick<SearchPage,'path'|'heading'>[]=[]):SearchPage[]{
 const picks=['bece','wassce','nsmq'].flatMap(exam=>videos.filter(v=>v.path.startsWith('/revision/videos/'+exam+'-')).slice(-1))
 return pages.map(([path,name,heading,description,body])=>({
  path,heading,description,title:name+' | Brilla Prep',
  markup:renderToStaticMarkup(<main id="main-content" className="bpInfo" lang="en-GH">
   <nav><a href="/"><img width="36" height="36" alt="" src="/icons/icon-192x192.png"/>Brilla Prep</a><a href="/revision/videos/">Video lessons</a></nav>
   <header><small>BRILLA PREP &nbsp; / &nbsp; GHANA</small><h1>{heading}</h1><p>{description}</p></header>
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
