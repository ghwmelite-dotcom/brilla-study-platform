import {connectCoach} from './coachSync'
import {cleanSnapshot,type Snapshot} from '../../shared/studentCoach'
import {subjectsFor,questions} from '../../shared/readiness'
import {adapted,calendar,catalogue,diagnostic,streak,type Checks} from './coach'
import {tracks,daysBetween,lengthOf, planWeek, dateAt, reviewDay,validPlan, type Settings, type Progress} from './weekPlan'

import {selfStudy,studyPrompt} from './studyPrompts'
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
function element<K extends keyof HTMLElementTagNameMap>(tag:K,text='',cls=''){
 const item=document.createElement(tag)
 item.textContent=text
 if(cls)item.className=cls
 return item
}
function button(label:string,action:()=>void,cls=''){
 const b=element('button',label,cls)
 b.type='button'
 b.onclick=action
 return b
}
const key='brilla:revision-week:v1'
const today=new Date().toISOString().slice(0,10)
const dateLabel=(iso:string,format:Intl.DateTimeFormatOptions)=>new Date(iso).toLocaleDateString('en-GB',{...format,timeZone:'UTC'})
const short=(iso:string)=>dateLabel(iso,{day:'numeric',month:'short'})
let plan:Settings={exam:'BECE',subjects:['English Language','Mathematics','Computing','Integrated Science','Social Studies'],focus:'',start:today,minutes:30}
const defaultPlan=plan
let marks:Record<number,Progress>={}
let checks:Checks={}
let stored=false
try{
 const raw=JSON.parse(localStorage.getItem(key)||'null')
 if(raw&&validPlan(raw.plan)&&raw.marks&&typeof raw.marks==='object'){
  plan=raw.plan
  plan.subjects.forEach((_,i)=>{
   const list=raw.checks?.[i]
   if(Array.isArray(list)&&list.length<=3&&list.every(j=>[0,1,2,3].includes(j)))checks[i]=list
  })
  for(const [i,item] of Object.entries(raw.marks) as [string,Progress][]){
   if(!/^([0-9]|1[0-3])$/.test(i)||!item||typeof item.done!=='boolean')continue
   marks[+i]={done:item.done,allocation:item.allocation,finished:typeof item.finished==='string'?item.finished:undefined,review:item.review===true,pick:[0,1,2,3].includes(item.pick??-1)?item.pick:undefined}
  }
  stored=true
 }
}catch{ /* Private browsing and invalid data leave the planner usable. */ }
function save(){
 if(account.save({plan,marks,checks}))return
 try{
  localStorage.setItem(key,JSON.stringify({plan,marks,checks}))
  stored=true
  $('local').textContent='Saved in this browser. Anyone using this profile can see your plan.'
 }catch{$('local').textContent='Storage is unavailable. Print your week before leaving.'}
}
const request=/^#(BECE|WASSCE|NSMQ)(?:-(\d{1,2}))?$/.exec(location.hash)
function suggestedPlan(name:string,index?:string){
 const subjects=name==='WASSCE'?['English Language','Mathematics','Integrated Science','Social Studies']:subjectsFor(name).slice()
 const subject=index?catalogue(name)[Number(index)]||'':''
 if(subject&&!subjects.includes(subject))subjects.push(subject)
 return {exam:name,subjects,focus:subject,start:today,minutes:30}
}
if(request&&!stored)plan=suggestedPlan(request[1],request[2])
let model=adapted(plan,planWeek(plan),marks,checks,today)
let slots=model.slots
let day=Math.max(0,Math.min(lengthOf(plan)-1,Math.floor((Date.parse(today)-Date.parse(plan.start))/86400000)))
let exam=plan.exam
let selected=plan.subjects.slice()
let extras=selected.filter(s=>!subjectsFor(exam).includes(s))
const focus=$<HTMLSelectElement>('focusSubject'),minutes=$<HTMLSelectElement>('minutes'),start=$<HTMLInputElement>('start')
const suggested=$<HTMLSelectElement>('suggested')
const custom=$<HTMLInputElement>('custom')
function setup(useRequest=true){
 $('tracks').replaceChildren()
 for(const name of tracks){
  const b=button(name,()=>{
   if(exam===name)return
   exam=name
   selected=name==='WASSCE'?['English Language','Mathematics','Integrated Science','Social Studies']:subjectsFor(name).slice()
   extras=[]
   custom.value=''
   if(!selected.includes(focus.value))focus.value=''
   sync()
  })
  $('tracks').append(b)
 }
 minutes.value=String(plan.minutes)
 examDate.value=plan.examDate||''
 start.value=plan.start
 sync()
 focus.value=plan.focus
 $('planNote').textContent=''
 if(useRequest&&request&&stored){
  const draft=suggestedPlan(request[1],request[2])
  exam=draft.exam;selected=draft.subjects;extras=selected.filter(s=>!subjectsFor(exam).includes(s))
  sync();focus.value=draft.focus;start.value=today;examDate.value=''
  $('planNote').textContent='Your saved week is still active. Build to apply this suggestion.'
 }
 $('local').textContent=stored?'Saved in this browser. Anyone using this profile can see your plan.':'Your plan and answers stay on this device. No sign-in needed.'
}
function sync(){
 for(const b of $('tracks').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===exam))
 const bank=subjectsFor(exam)
 const choices=[...bank,...extras.filter(s=>!bank.includes(s))]
 suggested.replaceChildren(new Option('Choose a subject…',''),...selfStudy(exam).filter(s=>!choices.includes(s)).map(s=>new Option(s,s)))
 $('moreSubjects').hidden=suggested.options.length===1
 $('selectionCount').textContent=selected.length+' / 8'
 const before=focus.value
 $('choices').replaceChildren()
 for(const s of choices){
  const b=button(s,()=>{
   if(selected.includes(s))selected=selected.filter(v=>v!==s)
   else if(selected.length>=8){$('planNote').textContent='Choose up to eight subjects. Untick one to make space.';return}
   else selected.push(s)
   sync()
   $('choices').querySelectorAll('button')[choices.indexOf(s)].focus({preventScroll:true})
  })
  b.setAttribute('aria-pressed',String(selected.includes(s)))
  $('choices').append(b)
 }
 focus.replaceChildren(new Option('No priority subject',''),...selected.map(s=>new Option(s,s)))
 focus.value=selected.includes(before)?before:''
 $('planNote').textContent=selected.length?'Select Build my week to apply changes.':'Choose at least one subject.'
}
suggested.onchange=()=>{if(suggested.value)add(suggested.value)}
function add(s=custom.value){
 const name=s.trim().replace(/\s+/g,' ')
 if(!name){custom.focus();return}
 const existing=[...subjectsFor(exam),...extras].find(s=>s.toLowerCase()===name.toLowerCase())
 if(selected.length>=8){$('planNote').textContent='Untick one subject before adding another.';return}
 if(!existing)extras.push(name)
 if(!selected.includes(existing||name))selected.push(existing||name)
 custom.value=''
 sync()
}
$('addSubject').onclick=()=>add()
custom.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}}
const checkSubject=$<HTMLSelectElement>('checkSubject')
const examDate=$<HTMLInputElement>('examDate')
const days=()=>lengthOf(plan)
function freezeDay(){
 const i=day*perDay()
 marks[i]={...marks[i],done:!!marks[i]?.done,allocation:{times:daySlots(day).map(s=>s.minutes),catchUp:model.makeUp.get(day)?.index}}
}
function updateCoach(){
 model=adapted(plan,planWeek(plan),marks,checks,today)
 slots=model.slots
 const {report,makeUp,changes,backlog}=model
 const count=slots.filter((_,i)=>marks[i]?.done).length
 const run=streak(marks,today)
 const note=$('coachNote')
 const until=plan.examDate?daysBetween(today,plan.examDate):null
 note.replaceChildren()
 const status=until===null?'':until>0?until+' days until your exam. ':until===0?'Exam day. ':'Exam date passed. '
 const current=daysBetween(plan.start,today)
 const guide=current>=days()?'This week has ended. Choose a new start date.':changes.has(day)?'Extra time for '+changes.get(day)+' based on your first answers.':plan.focus?'You prioritised '+plan.focus+'.':'Try a quick check to personalise your study time.'
 note.append(element('b',status+guide))
 const review=makeUp.get(day)
 if(review){
  const target=slots[review.index]
  const catchUp=element('p','Catch up · '+review.minutes+' min included today. Review '+target.subject+' — '+(task(review.index)?.topic||promptFor(review.index)))
  const finish=button('Mark catch-up done',()=>{
   freezeDay()
   marks[review.index]={...marks[review.index],done:true,finished:today}
   save();render()
  })
  note.append(catchUp,marks[review.index]?.done?element("b","Catch-up complete"):finish)
 }
 if(backlog)note.append(element('p',backlog+' unfinished session(s) still need time. Revisit them from their dates.'))
 const previous=checkSubject.value
 checkSubject.replaceChildren(...report.flatMap((row,i)=>row.hasQuiz?[new Option(row.subject,String(i))]:[]))
 if(report[Number(previous)]?.hasQuiz&&previous!=='')checkSubject.value=previous
 $('checkPanel').hidden=!checkSubject.options.length
 const stats=$('evidence')
 const awards=[count&&'First session',run>=3&&'Three days in a row',Object.values(marks).some(m=>m.review)&&'Correction made',Array.from({length:days()},(_,i)=>i).every(complete)&&'Week complete'].filter(Boolean)
 stats.replaceChildren(element('h3',run+' day study streak this week'),element('p',awards.join(' · ')||'Finish a session to unlock your first milestone.'))
 const family=$('family')
 family.replaceChildren(element('h3',count+' of '+slots.length+' sessions completed'))
 for(const row of report){
  const line=element('div','','evidenceRow')
  line.append(element('b',row.subject))
  const result=row.range?row.correct+' of '+row.total+' correct. '+(row.left?'Possible finish '+row.range[0]+'–'+row.range[1]+'% with '+row.left+' questions left.':'Practice score '+row.range[0]+'%.'):row.hasQuiz?row.correct+' of '+row.total+' correct. '+(row.left+row.total>=5?'Answer five different questions for a practice range.':'Short sample. Use a full practice quiz for more evidence.'):'Self-study · check with your notes.'
  line.append(element('p',result+(row.gap?' Review '+row.gap+'.':'')))
  stats.append(line)
  const planned=slots.map((x,i)=>x.subject===row.subject?i:-1).filter(i=>i>=0)
  family.append(element('p',row.subject+' · '+planned.filter(i=>marks[i]?.done).length+'/'+planned.length+' done. '+(row.gap?'Ask for an example of '+row.gap+'.':row.total?'Ask the learner to explain a correct answer.':'Invite the learner to teach one idea.')))
 }
 stats.append(element('p','The range shows the lowest and highest possible first-attempt score on this week’s questions. It cannot predict an exam grade. Streaks count days you marked work done this week.'))
}
function showCheck(){
 const box=$('checkQuiz')
 box.replaceChildren()
 if(!checkSubject.value)return
 const index=Number(checkSubject.value)
 const quiz=diagnostic(plan,index,slots)
 const answers=checks[index]||[]
 const q=quiz[answers.length]
 if(answers.length){
  const last=quiz[answers.length-1]
  box.append(element('p',answers.at(-1)===last.key?'Correct.':'Review '+last.topic+' — '+last.options[last.key]+'.'))
 }
 if(!q){
  const score=quiz.filter((item,j)=>item.key===answers[j]).length
  box.append(element('b',score+' of 3 correct. '+(score===3?'Try explaining your answers aloud.':'Check Readiness for topics to revisit.')))
  return
 }
 box.append(element('p',(answers.length+1)+' / 3 · '+q.prompt))
 const options=element('div','','answers')
 q.options.forEach((label,j)=>options.append(button(label,()=>{
  checks[index]=[...answers,j]
  save();render()
  box.tabIndex=-1;box.focus()
 })))
 box.append(options)
}
checkSubject.onchange=showCheck
function daySummary(d:number){
 const recovery=model.makeUp.get(d)
 const parts=daySlots(d).map(s=>s.subject+' '+s.minutes+' min')
 if(recovery)parts.push('Catch up on '+slots[recovery.index].subject+' '+recovery.minutes+' min')
 return plan.exam+' · '+dateName(d)+' · '+parts.join(' + ')
}
$('downloadWeek').onclick=()=>{
 const time=$<HTMLInputElement>('alertTime')
 if(!time.value){time.focus();return}
 const ics=calendar(plan,Array.from({length:days()},(_,d)=>daySummary(d)),time.value)
 const link=element('a')
 link.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}))
 link.download='Brilla-'+plan.start+'.ics'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
$('telegram').onclick=()=>{
 const query=new URLSearchParams({url:'https://brillaprep.org/study-planner',text:daySummary(day)})
 window.open('https://t.me/share/url?'+query.toString(),'_blank','noopener,noreferrer')
}
$('forget').onclick=()=>{
 if(account.connected()){
  if(!confirm('Clear the saved week and planner answers on your student account across devices? Account practice history is unchanged.'))return
  applyWeek(null,false);account.save(null);return
 }
 if(!confirm('Clear this browser’s study plan, answers and progress?'))return
 try{localStorage.removeItem(key);location.replace(location.pathname)}
 catch{$('local').textContent='Unable to clear browser storage. Check this site’s storage settings.'}
}

const perDay=()=>slots.length/days()
const iso=(d:number)=>dateAt(plan.start,d)
const dateName=(d:number)=>dateLabel(iso(d),{weekday:'long',month:'short',day:'numeric'})
const practice=(s:string)=>'/readiness?'+new URLSearchParams({exam:plan.exam,subject:s}).toString()
const task=(i:number)=>{
 const slot=slots[i]
 return slot.item<0?null:questions(plan.exam,slot.subject)[slot.item]
}
function due(d:number){
 return slots.map((_,i)=>i).filter(i=>{
  const m=marks[i],q=task(i)
  return q&&m?.pick!==undefined&&m.pick!==q.key&&reviewDay(i,perDay(),days())===d
 })
}
const daySlots=(d:number)=>slots.slice(d*perDay(),(d+1)*perDay())
const complete=(d:number)=>daySlots(d).every((_,i)=>marks[d*perDay()+i]?.done)&&due(d).every(i=>marks[i].review)&&(!model.makeUp.has(d)||marks[model.makeUp.get(d)!.index]?.done)
function refreshDayBar(){
 const count=slots.filter((_,i)=>marks[i]?.done).length
 const progress=$<HTMLProgressElement>('progress')
 progress.max=slots.length
 progress.value=count
 $('progressLabel').textContent=count+' of '+slots.length+' sessions done'
 $('weekResult').replaceChildren()
 for(let d=0;d<days();d++){
  const isDue=due(d).some(i=>!marks[i].review)
  const b=button('',()=>{
   day=d;render()
   $('weekResult').querySelectorAll('button')[d].focus({preventScroll:true})
  })
  b.append(element('span',dateLabel(iso(d),{weekday:'short'})),element('b',String(Number(iso(d).slice(-2)))),element('span',complete(d)?'Done':isDue?'Retry':iso(d)===today?'Today':'','indicator'))
  b.setAttribute('aria-pressed',String(day===d))
  b.setAttribute('aria-label',dateName(d)+(complete(d)?', done':isDue?', retry due':''))
  $('weekResult').append(b)
 }
}
function answerBox(i:number,retry=false){
 const q=task(i)!
 const box=element('div','','quiz')
 const prompt=element('p',q.prompt)
 const options=element('div','','answers')
 options.setAttribute('role','group')
 options.setAttribute('aria-label',q.prompt)
 const response=element('p','','response')
 response.setAttribute('role','status')
 const show=(pick:number)=>{
  const good=pick===q.key
  for(const [j,b] of options.querySelectorAll('button').entries()){
   b.className=good&&j===pick?'right':j===pick?'miss':''
   b.disabled=!retry||good
  }
  if(retry){
   if(good){marks[i].review=true;save();updateCoach();refreshDayBar()}
   response.textContent=good?'Correct. You’ve cleared this review.':'Try again. Explain your choice before you tap.'
  }else{
   const when=reviewDay(i,perDay(),days())
   const note=marks[i]?.review?'Review complete.':when===day?'Try again below after studying.':'Try again on '+dateName(when)+'.'
   response.textContent=good?'Correct. Explain why in your own words.':'Answer — '+q.options[q.key]+'. '+note
  }
 }
 q.options.forEach((value,j)=>{
  const b=button(String.fromCharCode(65+j)+'  '+value,()=>{
   if(!retry){
    freezeDay()
    marks[i]={...marks[i],done:!!marks[i]?.done,pick:j}
    save()
    updateCoach();refreshDayBar()
   }
   show(j)
   if(!retry)renderReviews()
  })
  options.append(b)
 })
 box.append(prompt,options,response)
 const picked=marks[i]?.pick
 if(!retry&&picked!==undefined)show(picked)
 return box
}
function renderReviews(){
 const reviews=$('retryList')
 reviews.replaceChildren()
 for(const i of due(day)){
  const card=element('section','','retry')
  card.append(element('h3',marks[i].review?'Review complete · '+slots[i].subject:'Try again · '+slots[i].subject))
  if(!marks[i].review)card.append(element('p','Use the last two minutes of your study time for this question.'),answerBox(i,true))
  reviews.append(card)
 }
}
function promptFor(i:number){
 const s=slots[i].subject
 return studyPrompt(plan.exam,s,slots.slice(0,i).filter(v=>v.subject===s).length)
}
function render(){
 updateCoach();showCheck()
 const exams=plan.exam
 $('planTitle').textContent=dateName(day)
 $('range').textContent=exams+'   /   '+short(iso(0))+' – '+short(iso(days()-1))+'   /   '+plan.minutes+' min a day'
 refreshDayBar()
 const list=$('sessions')
 list.replaceChildren()
 const focusText=days()===1?'Use the last minutes to correct missed answers. ':''
 list.append(element('p',focusText+(slots.some(s=>s.item>=0)?days()===1?'':'Missed questions return in two days or on the final day.':'Use your own notes for these sessions.'),'hint'))
 daySlots(day).forEach((slot,j)=>{
  const i=day*perDay()+j,q=task(i)
  const card=element('section','','session')
  const header=element('div','','sessionHead')
  header.append(element('h3',slot.subject),element('b',slot.minutes+' min','duration'))
  const label=element('label','','done')
  const done=element('input')
  done.type='checkbox';done.checked=!!marks[i]?.done
  done.setAttribute('aria-label','Mark '+slot.subject+' session complete')
  done.onchange=()=>{
   freezeDay()
   marks[i]={...marks[i],done:done.checked,finished:done.checked?today:undefined};save();render()
   $('update').textContent=complete(day)?'Day complete. Choose another day when you’re ready.':''
  }
  label.append(done,element('span','Done'))
  const actions=element('div','','sessionActions')
  card.append(header)
  if(q){
   card.append(element('p',q.topic+' · '+(exams==='NSMQ'?'Answer aloud before checking.':'Start without your notes. Then check your method.'),'guide'),answerBox(i))
   const link=element('a','Practise '+slot.subject)
   link.href=(location.protocol==='file:'?'https://brillaprep.org':'')+practice(slot.subject)
   actions.append(link)
  }else{
   card.append(element('p',promptFor(i)+' Keep the last two minutes for corrections.','guide'))
   actions.append(element('span','Self-study'))
  }
  const pos=catalogue(plan.exam).indexOf(slot.subject)
  if(pos>=0){
   const brie=element('a','Ask Brie')
   brie.href='/counselor#coach-'+plan.exam+'-'+pos+'-'+(slot.item<0?'x':slot.item)
   brie.title='Sign in as a student to request a worked example'
   actions.append(brie)
  }
  actions.append(label)
  card.append(actions)
  list.append(card)
 })
 list.append(element('div','','retryList'))
 list.lastElementChild!.id='retryList'
 renderReviews()
 $('nextDay').textContent=day===days()-1?'Back to first day':'Next day'
 $('update').textContent=''
}
function build(next:Settings){
 if(next.examDate&&next.examDate<=next.start){$('planNote').textContent='Choose a start date before the exam.';return}
 if(next.subjects.length>2*lengthOf(next)){$('planNote').textContent='Choose up to two subjects per remaining day or start earlier.';return}
 if(!validPlan(next)){$('planNote').textContent='Select one to eight subjects and a valid start date.';return}
 if(JSON.stringify(cleanSnapshot({plan:next,marks:{},checks:{}}))!==JSON.stringify(cleanSnapshot({plan,marks:{},checks:{}}))){
  if((Object.keys(marks).length||Object.keys(checks).length)&&!confirm('Replace this week and its saved answers? Print it first if you want a copy.'))return
  marks={};checks={}
  day=0
  plan=next
  slots=planWeek(plan)
 }
 save();render()
 $('planNote').textContent='Your week is ready.'
 $('planTitle').focus()
}
$('weekForm').onsubmit=e=>{
 e.preventDefault()
 build({exam,subjects:selected.slice(),focus:focus.value,start:start.value,examDate:examDate.value||undefined,minutes:Number(minutes.value)})
}
$('nextDay').onclick=()=>{day=(day+1)%days();render();$('planTitle').focus()}
$('newWeek').onclick=()=>{
 start.value=dateAt(plan.start,7)
 $('planNote').textContent='Next week’s date is ready. Adjust your subjects and build the new week.'
 start.focus()
}
function printList(){
 const print=$('printList')
 print.replaceChildren()
 for(let d=0;d<days();d++){
  const section=element('section')
  section.append(element('h3',dateName(d)))
  daySlots(d).forEach((slot,j)=>{
   const i=d*perDay()+j
   section.append(element('p',(marks[i]?.done?'[x] ':'[  ] ')+slot.subject+' · '+slot.minutes+' min — '+(task(i)?.topic||promptFor(i))))
  })
  const recovery=model.makeUp.get(d)
  if(recovery)section.append(element('p','Catch up · '+slots[recovery.index].subject+' '+recovery.minutes+' min'))
  for(const i of due(d))if(!marks[i].review)section.append(element('p','Retry · '+task(i)?.prompt))
  print.append(section)
 }
}
window.addEventListener('beforeprint',printList)
$('printWeek').onclick=()=>{printList();window.print()}
function applyWeek(snapshot:Snapshot|null,initial:boolean){
 plan=snapshot?.plan??(initial&&request?suggestedPlan(request[1],request[2]):defaultPlan)
 marks=snapshot?.marks||{};checks=snapshot?.checks||{}
 stored=!!snapshot
 day=Math.max(0,Math.min(days()-1,daysBetween(plan.start,today)))
 exam=plan.exam;selected=plan.subjects.slice()
 extras=selected.filter(s=>!subjectsFor(exam).includes(s))
 custom.value=''
 setup(initial);render()
 $('local').textContent='Your account saves the current week and planner answers. Linked parents see totals and estimates only.'
}
const account=connectCoach({apply:applyWeek,guest:stored?cleanSnapshot({plan,marks,checks}):null})
void account.open().then(()=>{
 if(!account.connected()){setup();render()}
})
