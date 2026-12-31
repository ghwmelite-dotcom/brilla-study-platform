import {searchSource,validLanding} from '../../shared/searchSession'

const key='brilla:search-session:v1'
const idle=30*60*1000
let opened=false
export function searchSession(){
 try{
  const path=location.pathname
  const now=Date.now()
  let item=JSON.parse(sessionStorage.getItem(key)||'null')
  const params=new URLSearchParams(location.search)
  const source=searchSource(params,document.referrer)
  const external=source!=='other'||params.has('ref')
  if(!item||now-item.at>=idle||(!opened&&external&&performance.getEntriesByType('navigation').every(e=>(e as PerformanceNavigationTiming).type!=='reload'))){
   if(!validLanding(path)){sessionStorage.removeItem(key);return}
   item={id:crypto.randomUUID(),landing:path,source,device:window.innerWidth<768?'mobile':'desktop'}
  }
  opened=true
  item.at=now
  sessionStorage.setItem(key,JSON.stringify(item))
  return {id:item.id,landing:item.landing,source:item.source,device:item.device}
 }catch{return}
}
