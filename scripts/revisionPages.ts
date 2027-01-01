import {formulaPages} from './formulaPages'
import {practicalPages} from '../shared/practicals'
import {PracticalGuide} from '../src/growth/PracticalGuide'
import {planAnswers} from '../shared/studentTerms'
import {validLanding} from '../shared/searchSession'
import {trustPages} from './trustPages'
import {build} from 'esbuild'
import {baseline,displayDate} from '../shared/calendar'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {library, studioPages} from './studioPages'
import {brandSummary} from '../shared/searchPages'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {ScienceFollowUps} from '../src/growth/ScienceFollowUps'
import {TopicArticle} from '../src/growth/TopicArticle'
import {topicFor,topicPath,visibleTopics} from '../shared/revisionTopics'
import type {Plugin} from 'vite'
import {changesOfState,examLinks,followUps,origin,searchPages,plantRiddles,speedRound,studyPlans,structured,visibleGuides,type SearchPage} from '../shared/searchPages'

const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(path:string,name:string)=>'<a href="'+esc(path)+'">'+esc(name)+'</a>'
const practice=(exam:string,subject:string,quick=false)=>link('/readiness?exam='+exam+'&subject='+encodeURIComponent(subject)+(quick?'&quick=1':''),quick?'Try five free questions':'Try 10 free '+subject+' questions')
const publicNav=[...examLinks,['/revision/','Revision Hub'],['/formulas/','Formula Bank'],['/about','About Brilla Prep'],['/schools','Schools'],['/study-planner','Plan my week'],[library,'Video lessons'],['/study-minute','Study Minute'],['/telegram/','Telegram practice'],['/pricing','Pricing'],['/tutors','Find a tutor']]
const nav='<nav aria-label="Study resources">'+publicNav.map(([path,label])=>link(path,label)).join(' · ')+'</nav>'

function content(page:SearchPage,agriculture:boolean){
 if(page.markup)return page.markup
 if(practicalPages.some(p=>p.path===page.path))return renderToStaticMarkup(createElement(PracticalGuide,{path:page.path}))
 const topic=topicFor(page.path)
 if(topic)return renderToStaticMarkup(createElement(TopicArticle,{topic}))
 const guides=visibleGuides(agriculture)
 const guide=guides.find(g=>g.path===page.path)
 const related=(exam:string)=>'<nav>'+guides.filter(g=>g.exam===exam&&g!==guide).map(g=>link(g.path,g.subject+' practice')).join(' · ')+'</nav>'
 let body='<p>'+esc(page.description)+'</p>'
 if(guide){
  const [question,answer,tip]=followUps[guide.slug]
  body='<h2>'+esc(guide.question)+'</h2><p>'+esc(guide.answer)+' '+esc(guide.reason)+'</p><p>'+esc(tip)+'</p>'+
    '<h2>'+esc(question)+'</h2><p>'+esc(answer)+'</p>'
  if(guide.slug==='bece-integrated-science'){
    const c=changesOfState
    body+='<section id="changes-of-state"><h2>'+esc(c.heading)+'</h2><h3>'+esc(c.question)+'</h3>'+
      '<details><summary>Explain the droplets</summary><p>'+esc(c.answer)+'</p></details><h3>'+esc(c.exercise)+'</h3>'+
      '<details><summary>Check the change of state</summary><p>'+esc(c.solution)+'</p></details></section>'
  }
  body+=practice(guide.exam,guide.subject,true)+related(guide.exam)
 }else if(page.path==='/telegram/'){
  body+='<h2>Try a question in chat</h2><p>'+link('https://t.me/BrillaPrepCommunityBot','Open Brilla Prep on Telegram')+
    ' and tap Start. Send /quiz, choose A, B or C and check the explanation.</p><p>Send /study to open Study Minute or '+link('/study-minute','practise on the web')+'.</p>'
 }else if(page.path==='/nsmq'){
  body='<p>National Science and Maths Quiz practice for Ghana. Give yourself 10 seconds per question. Score one point for each correct answer, then check the reasoning.</p>'+
   speedRound.map(([subject,q,a])=>'<h2>'+subject+'</h2><p>'+esc(q)+'</p><details><summary>Show answer and reasoning</summary><p>'+esc(a)+'</p></details>'+practice('NSMQ',subject)).join('')+
   renderToStaticMarkup(createElement(ScienceFollowUps))+
   '<section id="science-riddles"><h2>Science riddles on plant transport</h2><p>Bonus round · Name each tissue and explain which clue gave it away.</p>'+
   plantRiddles.map(([q,a],i)=>'<h3>Riddle '+(i+1)+'</h3><p>'+esc(q)+'</p><details><summary>Reveal answer '+(i+1)+'</summary><p>'+esc(a)+'</p></details>').join('')+'</section>'
 }else if(page.path==='/'||page.path==='/readiness'){
  if(page.path==='/')body='<p>'+esc(brandSummary)+'</p><p>'+link(library,'Browse video lessons and worked answers')+' or '+link('/readiness','try 10 free questions')+'.</p>'
  body+='<h2>Choose your exam</h2><ul>'+['BECE','WASSCE','NSMQ'].map(exam=>'<li>'+link('/readiness?exam='+exam,exam+' readiness check')+'</li>').join('')+'</ul>'
 }else if(['/bece-2027','/wassce-2027','/exam-timetable'].includes(page.path)){
  for(const exam of ['BECE','WASSCE'] as const){
   if(page.path==='/exam-timetable'||page.path==='/'+exam.toLowerCase()+'-2027'){
    const window=baseline.find(s=>s.exam.toUpperCase()===exam)!
    body+='<h2>'+exam+' 2027 school candidates</h2><p>'+ (window.confirmed?'Confirmed window':'Provisional start')+' · '+displayDate(window.start)+(window.end?' to '+displayDate(window.end):'')+' · '+link(window.source,'Check the source')+'</p>'+link('/readiness?exam='+exam+'&subject=Mathematics&quick=1','Try five '+exam+' maths questions')
    body+='<h2>'+exam+' practice questions and worked answers</h2>'+related(exam)
    if(page.path!=='/exam-timetable'){
     const plan=studyPlans[exam==='BECE'?'bece':'wassce']
     body+='<h2>How to revise for '+exam+'</h2><ol>'+plan.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ol>'
    }
   }
  }
  body+='<p>The window start may differ from your first paper. Check individual paper dates with your school.</p>'
 }
 if(page.path==='/'||page.path==='/pricing'){
   body+='<h2>Virtual Lab practicals</h2><nav>'+practicalPages.map(p=>link(p.path,p.heading)).join(' · ')+'</nav>'
   if(page.path==='/')body+='<h2>'+link('/pricing','Student plans and calculator offer')+'</h2><p>'+esc(planAnswers[1][1])+' Collect your calculator in Accra.</p>'
   else body+=planAnswers.map(([q,a])=>'<h2>'+esc(q)+'</h2><p>'+esc(a)+'</p>').join('')
 }
 const lessons=visibleTopics(agriculture).filter(t=>guide?t.guide===guide.slug:
   page.path==='/nsmq'?t.exam==='NSMQ':t.exam!=='NSMQ'&&(page.path==='/exam-timetable'||page.path==='/'+t.exam.toLowerCase()+'-2027'))
 if(lessons.length)body+='<nav><h2>Worked examples and practice</h2>'+lessons.map(t=>link(topicPath(t),t.name)).join(' | ')+'</nav>'
 return '<main id="main-content" class="search-copy">'+link('/','Brilla Prep')+'<h1>'+esc(page.heading)+'</h1>'+body+nav+'</main>'
}

const slot=/<!-- brilla-root-start -->[\s\S]*?<!-- brilla-root-end -->/
const style='<style>.search-copy{max-width:52rem;margin:0 auto;padding:2rem 1.25rem;color:#102f26;background:white;line-height:1.6;font-family:system-ui,sans-serif}.search-copy h1{font-size:2rem;font-weight:800;line-height:1.2;margin:1rem 0}.search-copy h2{font-size:1.25rem;font-weight:700;margin:1rem 0}.search-copy a{color:#006442;text-decoration:underline;display:inline-block;padding:.6rem .25rem}.search-copy nav{margin-top:1rem}</style>'
function render(index:string,page:SearchPage,agriculture:boolean,production:boolean){
 const canonical=origin+page.path
 const extra='<link rel="canonical" href="'+canonical+'">\n<script type="application/ld+json" id="brilla-schema">'+
   JSON.stringify(structured(page)).replaceAll('<','\\u003c')+'</script>'
 // Standalone video lessons need no application code or network request to reveal a solution.
 const shell=page.markup?index.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g,'').replace(/<link\b[^>]*rel="modulepreload"[^>]*>/g,''):index
 const withMetrics=page.markup?shell.replace('</body>','<script defer src="/lesson-visit.js"></script></body>'):shell
 const styled=page.markup?.includes('class="bpInfo"')?withMetrics.replace('</head>','<link rel="stylesheet" href="/study-resources.css">'+(page.path==='/study-planner'?'<link rel="stylesheet" href="/study-week.css">':'')+'</head>').replace('</body>',(page.path==='/study-planner'?'<script defer src="/study-week.js"></script>':'')+'</body>'):withMetrics
 const finalShell=page.markup?.includes('class="fb"')?styled
  .replace('</head>','<link rel="stylesheet" href="/formula-bank.css"></head>')
  .replace('</body>','<script defer src="/formula-tools.js"></script></body>'):styled
 const html=finalShell.replace(/<title>.*?<\/title>/,()=>'<title>'+esc(page.title)+'</title>'+extra+style)
  .replace(/(<meta (?:name|property)="(?:(?:og|twitter):)?(description|url|title)" content=")[^"]*/g,(_,prefix,key)=>prefix+esc(key==='url'?canonical:key==='title'?page.title:page.description))
  .replace('content="noindex,follow"',production?'content="index,follow,max-image-preview:large"':'content="noindex,follow"')
  .replace(slot,()=>'<div id="root">'+content(page,agriculture)+'</div>')
 if(!html.includes('brilla-schema')||!html.includes('<main id="main-content"')||(!page.markup&&!html.includes('type="module"')))throw Error('Unexpected page shell for '+page.path)
 return html
}

export function revisionPages():Plugin{
 let agriculture=false,production=false,api='/api'
 return {name:'revision-pages',apply:'build',
 configResolved(config){
  api=config.env.VITE_API_URL||'/api'
  agriculture=config.env.VITE_P101_GUIDES==='true'
  production=config.env.VITE_DEPLOYMENT_TARGET==='production'&&(!process.env.CF_PAGES_BRANCH||process.env.CF_PAGES_BRANCH==='main')
 },
 async writeBundle(options){
  if(!options.dir)throw Error('Missing site output')
  const out=options.dir
  const write=(name:string,value:string)=>{
   const dest=join(out,name)
   mkdirSync(dirname(dest),{recursive:true})
   writeFileSync(dest,value)
  }
  const index=readFileSync(join(out,'index.html'),'utf8')
  await build({entryPoints:['src/growth/lessonVisit.ts'],bundle:true,minify:true,outfile:join(out,'lesson-visit.js'),
   define:{'import.meta.env.VITE_API_URL':JSON.stringify(api)}})
  await build({entryPoints:['src/growth/studyWeek.ts'],bundle:true,minify:true,outfile:join(out,'study-week.js'),
   define:{'import.meta.env.VITE_API_URL':JSON.stringify(api)}})
  await build({entryPoints:['src/growth/formulaTools.ts'],bundle:true,minify:true,outfile:join(out,'formula-tools.js')})
  const release=await studioPages()
  const resources=formulaPages(agriculture,release.pages.filter(p=>p.path!==library))
  const pages=[...searchPages(agriculture),...trustPages(release.pages.filter(p=>p.path!==library)),...release.pages,...resources]
  write('revision-release.json',JSON.stringify({version:release.version,pages:release.pages.length}))
  for(const page of pages){
    if(!validLanding(page.path))throw Error('Missing public search attribution for '+page.path)
    const filename=page.path.slice(1)+(page.path.endsWith('/')?'index.html':'.html')
    write(filename,render(index,page,agriculture,production))
  }
  // Keep countdown bookmarks and queries alive, with one canonical timetable.
  write('exam-countdown.html',render(index,pages.find(p=>p.path==='/exam-timetable')!,agriculture,production))
  write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    pages.map(p=>'  <url><loc>'+esc(origin+p.path)+'</loc></url>').join('\n')+'\n</urlset>\n')
  // Only known application routes get the client shell. Misspelled links must return a real 404.
  const app=readFileSync('src/App.tsx','utf8')
  const [main,admin]=app.split('path="admin"')
  if(!admin)throw Error('Check admin routes')
  const paths=(source:string,prefix='')=>[...source.matchAll(/\bpath="([^"]+)"/g)]
    .map(m=>prefix+'/'+m[1].replace(/^\//,'')).filter(p=>!p.includes('*'))
  const routes=new Set([...paths(main),'/admin',...paths(admin,'/admin'),'/q/:code'])
  // Pages _redirects cannot match hostnames. Scope the function to public pages only.
  const rewrites:string[]=[]
  if(production){
   const allowed=pages.map(p=>p.path)
   const include=[...allowed.filter(p=>!p.startsWith('/revision/')),'/revision/*','/google-measure','/ref/*']
   write('_routes.json',JSON.stringify({version:1,include,exclude:[]}))
   write('_worker.js',`const paths=new Set(${JSON.stringify(allowed)})
export default {
 fetch(request,env){
  const url=new URL(request.url)
  // The branded URL is shared by both the Scout card and the affiliate portal.
  const invite=url.pathname.match(/^[/]ref[/]([a-z0-9]{6,10})[/]?$/i)
  if(invite && ['GET','HEAD'].includes(request.method) && ['brillaprep.org','www.brillaprep.org'].includes(url.hostname)){
   const video=url.searchParams.get('v')||''
   const tag=/^(practice|soil|turn|bond|(bece|wassce|nsmq|tour|season|quote)-[0-9]{4}-[0-9]{2}-[0-9]{2})$/.test(video)?'?v='+video:''
   return new Response(null,{status:302,headers:{
    Location:'https://brilla-api.ghwmelite.workers.dev/api/affiliates/ref/'+invite[1].toUpperCase()+tag,
    'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'
   }})
  }
  if(url.pathname==='/google-measure'){
   // This document has no forms, user data, app bundle or history changes.
   return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Brilla Prep</title></head><body id="measurement"></body></html>',{headers:{
    'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store',
    'X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; script-src https://www.googletagmanager.com; connect-src https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com; img-src https://www.googletagmanager.com https://*.google-analytics.com"
   }})
  }
  if(url.hostname==='www.brillaprep.org' && ['GET','HEAD'].includes(request.method) && paths.has(url.pathname)
   && !['code','state','access_token','token','trxref','reference'].some(k=>url.searchParams.has(k))){
   url.host='brillaprep.org'
   url.protocol='https:'
   return new Response(null,{status:301,headers:{Location:url.href,'Cache-Control':'private, no-store'}})
  }
  return env.ASSETS.fetch(request)
 }
}`)
  }
  for(const path of routes){
   if(path.startsWith('/revision/:')||pages.some(p=>p.path===path))continue
   if(path.includes(':'))rewrites.push(path+' /app-shell 200')
   else write(path.slice(1)+'.html',index)
  }
  write('app-shell.html',index)
  write('_redirects',rewrites.join('\n')+'\n')
  write('404.html','<!doctype html><html lang="en-GH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Brilla Prep</title>'+style+'</head><body><main class="search-copy">'+link('/','Brilla Prep')+'<h1>Page not found</h1><p>Check the link or choose an exam to continue.</p>'+nav+'</main></body></html>')
 }}
}
