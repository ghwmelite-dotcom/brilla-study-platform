import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
import {baseline,ghToday,type Calendar} from '../../shared/calendar';

export function useCalendar(){
 const [today,setDay]=useState(ghToday);
 const [data,set]=useState<Calendar>({schedules:baseline,subjects:[]});
 const [status,mark]=useState<'loading'|'ready'|'offline'>('loading');
 useEffect(()=>{
  let alive=true,seq=0;
  async function load(){
   setDay(ghToday());
   const id=++seq;
   try{
    const r=await api.get<Calendar>('/exam-calendar');
    if(!alive||id!==seq)return;
    if(!r.data?.schedules?.length||!Array.isArray(r.data.subjects))throw Error();
    set(r.data);mark('ready');
   }catch{if(alive&&id===seq)mark('offline')}
  }
  void load();
  const timer=setInterval(()=>{if(!document.hidden)void load()},300000);
  const clock=setInterval(()=>setDay(ghToday()),30000);
  window.addEventListener('focus',load);
  return ()=>{alive=false;clearInterval(timer);clearInterval(clock);window.removeEventListener('focus',load)};
 },[]);
 return {...data,today,status};
}
