import {searchSession} from './searchSession'
// Standalone lessons have no application bundle. Share only the anonymous visit ID.
try{
 const session=searchSession()
 if(session){
  const key='brilla:first-touch:v1'
  const saved=JSON.parse(localStorage.getItem(key)||'null')
  const visit=saved?.expires>Date.now()?saved:{id:crypto.randomUUID(),expires:Date.now()+30*86400000,
   channel:session.source==='organic'?'google':session.source==='other'?'direct':'other'}
  localStorage.setItem(key,JSON.stringify(visit))
  void fetch((import.meta.env.VITE_API_URL||'/api')+'/growth/visit',{method:'POST',credentials:'omit',
   headers:{'Content-Type':'application/json'},keepalive:true,
   body:JSON.stringify({id:visit.id,channel:visit.channel,stage:'visit',session})}).catch(()=>undefined)
 }
}catch{ /* Storage restrictions never block reading. */ }
