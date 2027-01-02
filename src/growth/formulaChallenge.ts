import {subjects,working,type Formula} from '../../shared/formulaBank'
import {question,selectRound,rounds,seconds,today,type Track} from '../../shared/formulaRound'

export function mountRound(root:HTMLElement){
 const get=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!
 const dialog=get<HTMLDialogElement>('[data-round]')
 const track=get<HTMLSelectElement>('[data-track]')
 const timed=get<HTMLInputElement>('[value="timed"]')
 const title=get('#fr-title')
 const next=get<HTMLButtonElement>('[data-submit]')
 const clock=get('[data-time]')
 const launch=get('[data-launch]')
 const ref=new URLSearchParams(location.search).get('ref')
 function link(path:string){
  const url=new URL(path,location.href)
  if(ref&&/^[\w-]{1,64}$/.test(ref))url.searchParams.set('ref',ref)
  return url.href
 }
 let day=today(),subject=track.value as Track
 let deck:ReturnType<typeof question>[]=[]
 let answers:string[]=[]
 let choice='',deadline=0,interval=0,attempt=0
 let retry=false
 const key=()=>['brilla','sprint','v1',subject,timed.checked?'timed':'practice'].join(':')
 function record(score?:number){
  try{
   const previous=localStorage.getItem(key())?.split('/')
   const best=previous?.[0]===day?Number(previous[1]):-1
   const high=Math.max(Number.isInteger(best)&&best<=5?best:-1,score??-1)
   if(score!==undefined)localStorage.setItem(key(),day+'/'+high)
   return high<0?'':'Today’s best · '+high+'/5 · '+(timed.checked?'Timed':'Untimed')
  }catch{return ''}
 }
 function show(view:'setup'|'play'|'review',heading:string){
  for(const v of ['setup','play','review'])get('[data-'+v+']').hidden=v!==view
  title.textContent=heading
  dialog.scrollTop=0
  title.focus({preventScroll:true})
 }
 function setup(){
  clearInterval(interval)
  day=today()
  subject=track.value as Track
  get('[data-best]').textContent=record()
  show('setup','Pick your challenge')
 }
 launch.onclick=()=>{
  dialog.showModal()
  setup()
 }
 get('[data-exit]').onclick=()=>dialog.close()
 dialog.addEventListener('close',()=>clearInterval(interval))
 get('[data-setup]').onchange=()=>{
  subject=track.value as Track
  get('[data-best]').textContent=record()
 }
 function finish(expired:boolean){
  clearInterval(interval)
  deadline=0
  if(expired&&choice)answers.push(choice)
  const score=deck.filter((q,i)=>q.correct===answers[i]).length
  const missed=deck.filter((q,i)=>q.correct!==answers[i])
  const best=retry?'':record(score)
  if(best)get('[data-record]').textContent=rounds[subject]+' · '+best
  get('[data-report]').textContent=(expired?'Time’s up. ':'')+(missed.length?'Check your working below.':'Every calculation correct! ')+(best?' '+best:'')
  const solutions=get('[data-solutions]')
  solutions.replaceChildren()
  deck.forEach(({f,values,correct},i)=>{
   const answer=answers[i]
   const details=document.createElement('details')
   const heading=document.createElement('summary')
   heading.textContent=(answer===correct?'✓ Correct':answer?'✗ Incorrect':'Skipped')+' · '+f.name
   const result=document.createElement('p')
   result.textContent=(answer&&answer!==correct?'Your answer was '+answer+' '+f.unit+'. ':'')+f.expression
   const steps=document.createElement('strong')
   steps.textContent=working(f,values)+' ≈ '+correct+' '+f.unit
   const hint=document.createElement('p')
   hint.textContent=f.hint
   const visit=document.createElement('a')
   visit.textContent='Open calculator →'
   visit.href=link('/formulas/'+f.subject+'/#'+f.id)
   visit.onclick=()=>{dialog.close()}
   details.open=answer!==correct
   details.append(heading,result,steps,hint,visit)
   solutions.append(details)
  })
  const weakest=(missed[0]??deck[0]).f.subject
  const quiz=get<HTMLAnchorElement>('[data-quiz]')
  quiz.href=link('/readiness?'+new URLSearchParams({exam:subject==='mixed'?'NSMQ':'WASSCE',subject:subjects[weakest],quick:'1'}))
  quiz.textContent='Free '+subjects[weakest]+' quiz →'
  get('[data-retry]').hidden=!missed.length
  get('[data-retry]').onclick=()=>start(missed.map(q=>q.f))
  show('review',score+' / '+deck.length+' correct')
 }
 function tick(){
  if(!deadline)return false
  const left=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  clock.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
  clock.classList.toggle('fr-low',left<=15)
  if(left===0)finish(true)
  return left===0
 }
 function render(){
  const i=answers.length
  const {f,values,choices}=deck[i]
  choice=''
  next.disabled=true
  next.textContent=i===deck.length-1?'See results':'Next →'
  get('[data-progress]').textContent=(i+1)+' of '+deck.length+' · '+subjects[f.subject]
  const bar=get<HTMLProgressElement>('[data-play] progress')
  bar.max=deck.length
  bar.value=i
  get('[data-given]').textContent=f.fields.map(([label],index)=>label+' = '+values[index]).join('\n')
  const list=get('[data-choices]')
  list.replaceChildren()
  for(const value of choices){
   const button=document.createElement('button')
   button.type='button'
   button.textContent=(value+' '+f.unit).trim()
   button.setAttribute('aria-pressed','false')
   button.onclick=()=>{
    if(tick())return
    choice=value
    for(const el of list.children)el.setAttribute('aria-pressed',String(el===button))
    next.disabled=false
   }
   list.append(button)
  }
  show('play',f.name)
 }
 function start(missed?:Formula[]){
  retry=!!missed
  if(!retry)day=today()
  const seed=day+'-'+(++attempt)
  deck=(missed??selectRound(subject,day)).map(f=>question(f,seed))
  answers=[]
  deadline=!retry&&timed.checked?Date.now()+seconds*1000:0
  clock.textContent='Untimed'
  clock.classList.remove('fr-low')
  render()
  if(deadline){tick();interval=window.setInterval(tick,250)}
 }
 function advance(answer:string){
  if(tick())return
  answers.push(answer)
  if(answers.length===deck.length)finish(false)
  else render()
 }
 next.onclick=()=>advance(choice)
 get('[data-skip]').onclick=()=>advance('')
 get('[data-start]').onclick=()=>start()
 get('[data-again]').onclick=setup
 get('[data-best]').textContent=record()
 const open=()=>{
  if(location.hash==='#formula-challenge'&&!dialog.open)launch.click()
 }
 window.addEventListener('hashchange',open)
 open()
}
