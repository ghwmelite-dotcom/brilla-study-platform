import {mountRound} from './formulaChallenge'
import {formulas,calculate,display,working,type Formula} from '../../shared/formulaBank'

const root=document.querySelector<HTMLElement>('.fb')!
const find=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!
const all=(selector:string)=>Array.from(root.querySelectorAll<HTMLElement>(selector))
const items=all('[data-item]')
const search=find<HTMLInputElement>('input[type=search]')
const clear=find<HTMLButtonElement>('[data-clear]')
const statusText=find('.fb-status')
const saved=find<HTMLButtonElement>('[data-saved]')
const deck=find<HTMLButtonElement>('[data-deck]')
const filters=all('[data-filter]')
const groups=all('[data-group]')
const dialog=find<HTMLDialogElement>('dialog[aria-label="Formula flashcards"]')
const key='brilla:formulas:saved:v1'
const known=new Map(formulas.map(f=>[f.id,f]))
let selected='0'
let onlySaved=false
let volatile=false
const bookmarks=new Set<string>()
try{
 const ids:unknown=JSON.parse(localStorage.getItem(key)||'[]')
 if(Array.isArray(ids))for(const id of ids)if(known.has(id))bookmarks.add(id)
}catch{volatile=true}

function normal(text:string){
 return text.toLowerCase().replace(/[’']/g,'').replace(/maths\b/g,'mathematics').replace(/\s+/g,' ')
}
function filter(){
 const terms=normal(search.value.trim()).split(' ')
 let count=0
 for(const item of items){
  const index=normal(item.dataset.search||'')
  item.hidden=!(terms.every(word=>index.includes(word))&&
    (!onlySaved||bookmarks.has(item.dataset.item!))&&
    (selected==='0'||item.closest<HTMLElement>('[data-group]')?.dataset.group===selected))
  if(!item.hidden)count++
 }
 groups.forEach(group=>{group.hidden=!group.querySelector('[data-item]:not([hidden])')})
 filters.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.filter===selected)))
 if(saved){
  saved.setAttribute('aria-pressed',String(onlySaved))
  deck.disabled=!count
 }
 const noun=saved?'formula':'resource'
 statusText.textContent=(count?count+' '+noun+(count===1?'':'s')+(onlySaved?' saved here':''):
  onlySaved?'No saved matches here. Use the bookmark on a formula to save it.':'No matches. Try another search.')+
  (saved&&volatile?' Bookmarks last for this visit only.':'')
 clear.hidden=!(onlySaved||selected!=='0'||search.value)
}
function reset(){
 selected='0'
 onlySaved=false
 search.value=''
 filter()
}
search.oninput=filter
clear.onclick=()=>{reset(); search.focus()}
filters.forEach(btn=>{btn.onclick=()=>{selected=btn.dataset.filter!;filter()}})
if(saved)saved.onclick=()=>{onlySaved=!onlySaved;filter()}

function tools(container:HTMLElement,f:Formula){
 const mode=document.createElement('button')
 mode.type='button'
 const form=document.createElement('form')
 const result=document.createElement('p')
 result.setAttribute('role','status')
 result.className='fb-result'
 const submit=document.createElement('button')
 submit.className='fb-primary'
 let exercise=false
 function field(name:string,value?:number){
  const el=document.createElement('input')
  el.required=true
  el.type='number'
  el.step='any'
  if(value!==undefined)el.value=String(value)
  const label=document.createElement('label')
  label.append(name,el)
  form.append(label)
  el.oninput=()=>{result.textContent=''}
  return el
 }
 function render(){
  form.replaceChildren()
  result.textContent=''
  mode.textContent=exercise?'Back to calculator':'Test yourself →'
  const inputs=f.fields.map(([name,a,b])=>{
   const input=field(name,exercise?b:a)
   input.readOnly=exercise
   return input
  })
  const answer=exercise?field('Your answer'+(f.unit?' ('+f.unit+')':'')+' · use 3 significant figures or more'):null
  submit.textContent=exercise?'Check answer':'Calculate'
  form.append(submit,result)
  form.onsubmit=event=>{
   event.preventDefault()
   const numbers=inputs.map(el=>el.valueAsNumber)
   const value=calculate(f,numbers)
   if(!Number.isFinite(value)){
    result.textContent='Check the formula conditions, units and allowed values above.'
    return
   }
   const correct=answer&&[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17].some(precision=>
     Math.abs(answer.valueAsNumber-Number(value.toPrecision(precision)))<=Math.abs(value)*1e-12)
   result.textContent=(answer?(correct?'Correct! ':'Check your working. '):'Result · ')+working(f,numbers)+' ≈ '+display(value)+' '+f.unit
  }
 }
 mode.onclick=()=>{exercise=!exercise;render();form.querySelector<HTMLInputElement>('input:not([readonly])')?.focus()}
 container.append(mode,form)
 render()
}
for(const item of items){
 const id=item.dataset.item!
 const f=known.get(id)
 if(!f)continue
 const save=item.querySelector<HTMLButtonElement>('[data-save]')!
 const sync=()=>{
  save.setAttribute('aria-pressed',String(bookmarks.has(id)))
  save.setAttribute('aria-label',(bookmarks.has(id)?'Unsave ':'Save ')+f.name)
 }
 sync()
 save.onclick=()=>{
  if(bookmarks.has(id))bookmarks.delete(id)
  else bookmarks.add(id)
  try{localStorage.setItem(key,JSON.stringify([...bookmarks]))}catch{volatile=true}
  sync()
  filter()
  if(item.hidden)saved.focus()
 }
 const detail=item.querySelector('details')!
 detail.addEventListener('toggle',()=>{
  if(detail.open){
   const container=item.querySelector<HTMLElement>('[data-tools]')!
   if(!container.childElementCount)tools(container,f)
  }
 })
}
function openLink(){
 const item=items.find(el=>el.id&&el.id===location.hash.slice(1))
 if(item){
  reset()
  item.querySelector('details')!.open=true
  item.scrollIntoView({block:'start'})
 }
}
window.addEventListener('hashchange',openLink)
if(deck&&dialog){
 let cards:Formula[]=[]
 let current=0
 let revealed=false
 const prev=find<HTMLButtonElement>('[data-prev]')
 const next=find<HTMLButtonElement>('[data-next]')
 function show(){
  const f=cards[current]
  find('[data-step]').textContent='Card '+(current+1)+' of '+cards.length
  find('[data-prompt]').textContent=f.name
  find('[data-answer]').textContent=revealed?f.expression:'?'
  find('[data-tip]').textContent=revealed?f.hint:'Say the formula aloud, then check it.'
  prev.disabled=current===0
  next.textContent=!revealed?'Reveal formula':current===cards.length-1?'Finish':'Next card →'
 }
 deck.onclick=()=>{
  cards=items.filter(item=>!item.hidden).map(item=>known.get(item.id)!)
  if(!cards.length)return
  current=0
  revealed=false
  show()
  dialog.showModal()
  next.focus()
 }
 next.onclick=()=>{
  if(revealed&&current===cards.length-1){dialog.close();return}
  if(revealed)current++
  revealed=!revealed
  show()
 }
 prev.onclick=()=>{if(current>0)current--;revealed=false;show()}
 find('[data-close]').onclick=()=>dialog.close()
}
// Carry only a validated referral through internal navigation. Shared URLs stay clean.
const ref=new URLSearchParams(location.search).get('ref')
if(ref&&/^[\w-]{1,64}$/.test(ref))for(const a of root.querySelectorAll<HTMLAnchorElement>('a[href^="/"]:not([download])')){
 const url=new URL(a.href)
 if(url.origin!==location.origin)continue
 url.searchParams.set('ref',ref)
 a.href=url.href
}
if(deck)mountRound(root)
all('[data-js]').forEach(el=>{el.hidden=false})
filter()
openLink()
