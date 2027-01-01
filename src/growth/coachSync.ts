import {cleanSnapshot,forecastLabel,forecastNote,type CoachReport,type Revision,type Snapshot} from '../../shared/studentCoach'

const api=import.meta.env.VITE_API_URL||'/api'
const token=()=>{try{return localStorage.getItem('brilla_token')}catch{return null}}
const session=token()
async function request(path:string,payload?:unknown){
 if(!session||session!==token())throw Error('Session changed')
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),7000)
 try{
  const response=await fetch(api+'/growth/'+path,{
   method:payload?'PUT':'GET',signal:controller.signal,cache:'no-store',redirect:'error',
   headers:{Authorization:'Bearer '+session,...(payload?{'Content-Type':'application/json'}:{})},
   body:payload?JSON.stringify(payload):undefined
  })
  if(!response.ok&&response.status!==409)throw Error(String(response.status))
  const result=await response.json()
  if(session!==token())throw Error('Session changed')
  return {status:response.status,account:result.account as string,data:result.data}
 }finally{clearTimeout(timer)}
}
function text(tag:string,message:string){
 const node=document.createElement(tag)
 node.textContent=message
 return node
}
const node=(id:string)=>document.getElementById(id)!
type Hooks={apply:(snapshot:Snapshot|null,initial:boolean)=>void;guest:Snapshot|null}
export function connectCoach({apply,guest}:Hooks){
 const status=node('syncText'),actions=node('syncActions'),panel=node('grades') as HTMLDetailsElement
 const alert=(message:string)=>{status.textContent=message;actions.replaceChildren()}
 const action=(title:string,click:()=>void)=>{
  const btn=document.createElement('button')
  btn.type='button';btn.textContent=title;btn.onclick=click;actions.append(btn)
 }
 let owner='',revision:Revision|null=null,dirty=false,busy=false,conflict=false,queue:Snapshot|null=null
 let generation=0,last=0
 const draftKey=()=>'brilla:week-draft:'+owner
 function stage(){
  try{
   if(!dirty)sessionStorage.removeItem(draftKey())
   else sessionStorage.setItem(draftKey(),JSON.stringify({version:revision?.version,snapshot:queue}))
  }catch{ /* Pending changes also remain in this document until it closes. */ }
 }
 const valid=(value:Revision)=>value&&(value.version===null||typeof value.version==='string'&&value.version.length===36)&&(value.snapshot===null||!!cleanSnapshot(value.snapshot))
 const same=(a:Snapshot|null,b:Snapshot|null)=>JSON.stringify(cleanSnapshot(a))===JSON.stringify(cleanSnapshot(b))
 function ready(){
  alert(revision?.snapshot?'Saved to your student account.':'Your next change saves to your student account.')
  action('Check for updates',()=>void refresh())
  if(guest&&!same(guest,revision?.snapshot??null))action('Import browser plan',()=>{
   if(!confirm('Copy the local '+guest.plan.exam+' week starting '+guest.plan.start+' and its answers to your account? This replaces the saved week across devices.'))return
   apply(guest,false);save(guest)
  })
 }
 function resolveConflict(remote:Revision){
  conflict=true
  alert('Another device changed your plan. Choose which version to keep.')
  action('Use account version',()=>{
   if(!confirm('Discard this tab’s pending edits and open the saved account version?'))return
   conflict=false;dirty=false;revision=remote;stage();apply(remote.snapshot,false);ready()
  })
  action('Keep my changes',()=>{
   if(!confirm('Replace the newer account version with your changes on this device?'))return
   conflict=false;revision=remote;stage();void flush()
  })
 }
 function failed(error:unknown){
  if(error instanceof Error&&['401','403'].includes(error.message)){
   node('planner').replaceChildren()
   location.replace('/login');return
  }
  alert(dirty?'Changes waiting to sync. Keep this tab open and retry when connected.':'Unable to check the account. Retry when connected.')
  action('Retry sync',()=>void (dirty?flush():refresh()))
 }
 async function flush(){
  if(busy||!dirty||conflict||!owner||!revision)return
  busy=true
  const id=generation
  try{
   alert('Saving changes…')
   const reply=await request('coach',{account:owner,version:revision.version,snapshot:queue})
   if(reply.account!==owner||!valid(reply.data))throw Error('Invalid reply')
   if(reply.status===409){resolveConflict(reply.data);return}
   revision=reply.data;dirty=generation!==id;stage()
   if(!dirty)ready()
  }catch(e){failed(e)}
  finally{busy=false;if(dirty&&!conflict&&id!==generation)void flush()}
 }
 function save(snapshot:Snapshot|null){
  if(!owner)return false
  queue=snapshot===null?null:structuredClone(snapshot)
  generation++;dirty=true;stage();void flush();return true
 }
 async function refresh(){
  if(busy||conflict)return
  if(dirty){await flush();return}
  busy=true
  try{
   const reply=await request('coach')
   if(reply.account!==owner||!valid(reply.data))throw Error('Invalid reply')
   if(dirty)return
   if(reply.data.version!==revision?.version){
    revision=reply.data;apply(reply.data.snapshot,false)
   }
   last=Date.now();ready()
  }catch(e){failed(e)}
  finally{busy=false;if(dirty)void flush()}
 }
 async function grades(){
  const list=node('gradeList')
  if(!owner){list.textContent='Sign in as a student to see estimates from your recorded account practice.';return}
  list.textContent='Checking practice history…'
  try{
   const {data}=await request('coach-report')
   if(data.account!==owner)throw Error('Account changed')
   const report:CoachReport=data
   list.replaceChildren(text('p',forecastNote))
   if(!report.forecasts.length)list.append(text('p','Start with 20 different account practice questions in one subject across three days and three topics.'))
   for(const f of report.forecasts)list.append(text('strong',f.exam+' · '+f.subject),text('p',forecastLabel(f)),text('p',f.count+' questions · '+f.days+' days · '+f.topics+' topics · last practice '+f.latest))
   const link=document.createElement('a')
   link.href='/practice';link.textContent='Continue account practice';list.append(link)
  }catch{list.textContent='Estimates unavailable. Reopen this section to retry.'}
 }
 panel.ontoggle=()=>{if(panel.open)void grades()}
 function ensureSession(){
  if(token()===session)return true
  node('planner').hidden=true;location.reload();return false
 }
 window.addEventListener('storage',ensureSession)
 window.addEventListener('pageshow',e=>{if(ensureSession()&&owner&&e.persisted)void refresh()})
 window.addEventListener('online',()=>{if(ensureSession()&&owner)void refresh()})
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&ensureSession()&&owner&&Date.now()-last>5000)void refresh()
 })
 window.setInterval(()=>{if(!document.hidden&&owner&&!dirty&&!busy&&ensureSession())void refresh()},60000)
 async function open(){
  if(!session){
   alert('Guest mode. Sign in to save a week across devices.')
   const link=document.createElement('a');link.href='/login';link.textContent='Student sign-in';actions.append(link)
   return
  }
  node('weekForm').setAttribute('inert','')
  try{
   const reply=await request('coach')
   if(!reply.account||!valid(reply.data))throw Error('Unavailable')
   owner=reply.account;revision=reply.data;last=Date.now()
   node('forget').textContent='Clear account week'
   let pending
   try{pending=JSON.parse(sessionStorage.getItem(draftKey())||'null')}catch{ /* Ignore broken drafts. */ }
   if(pending&&(pending.snapshot===null||cleanSnapshot(pending.snapshot))&&!same(pending.snapshot,reply.data.snapshot)){
    queue=pending.snapshot;dirty=true;apply(queue,false)
    if(pending.version!==reply.data.version)resolveConflict(reply.data)
    else void flush()
   }else{stage();apply(reply.data.snapshot,true);ready()}
  }catch(e){
   alert(e instanceof Error&&e.message==='403'?'Student accounts only. Working in guest mode.':'Account unavailable. This local week is separate. Reconnect before importing it.')
   action('Reconnect',()=>location.reload())
  }finally{node('weekForm').removeAttribute('inert')}
 }
 return {open,save,connected:()=>!!owner}
}
