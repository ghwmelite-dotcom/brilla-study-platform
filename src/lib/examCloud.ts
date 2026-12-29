import {api} from './api';
import {owner,read,validPath} from './examRecovery';

const endpoint='/exam-drafts';
const marker=(key:string)=>'sync:'+key;
const busy=new Set<string>();
export interface RemoteExam {path:string;revision:string;saved:number}

export async function syncExams(id:string){
  if(busy.has(id))return;
  busy.add(id);
  try{
    const token=api.getToken();
    const keys=new Set(Object.keys(localStorage).map(k=>k.replace(/^sync:/,'')).filter(k=>k.startsWith(owner(id))));
    for(const key of keys){
      if(!token || api.getToken()!==token)return;
      const path=key.slice(owner(id).length);
      if(!validPath.test(path))continue;
      const current=read(key);
      const base=localStorage.getItem(marker(key));
      if((current?.revision??null)===base)continue;
      const revision=current?.revision??crypto.randomUUID();
      const response=await api.post(endpoint,{path,base,revision,data:current?.data??null});
      if(!response.success)continue;
      if(current)localStorage.setItem(marker(key),revision);
      else localStorage.removeItem(marker(key));
    }
  }catch{ /* keep the device copy queued until reconnect */ }
  finally{busy.delete(id);}
}

export function followExams(id:string){
  let timer:number;
  const send=()=>void syncExams(id);
  const schedule=()=>{clearTimeout(timer);timer=window.setTimeout(send,800)};
  const interval=window.setInterval(send,30000);
  window.addEventListener('exam-change',schedule);
  window.addEventListener('online',send);
  send();
  return ()=>{clearTimeout(timer);clearInterval(interval);window.removeEventListener('online',send);window.removeEventListener('exam-change',schedule)};
}

export async function restoreCloud(id:string,path:string){
  if(!validPath.test(path))return false;
  try{
    const token=api.getToken();
    const key=owner(id)+path;
    const before=read(key);
    const res=await api.post<RemoteExam & {data:unknown}>(endpoint,{read:path});
    if(!token || api.getToken()!==token || !res.success || !res.data || before?.revision!==read(key)?.revision)return false;
    localStorage.setItem(key,JSON.stringify(res.data));
    localStorage.setItem(marker(key),res.data.revision);
    return true;
  }catch{return false;}
}
