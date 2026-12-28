import { useEffect } from 'react';
import {entries,type Step} from '../../shared/activation';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

export function channel(params: URLSearchParams) {
  const source = params.get('utm_source')?.toLowerCase();
  if(params.get('ref')) return 'referral';
  return !source ? 'direct' : ['whatsapp','google','facebook','instagram','tiktok','school'].includes(source) ? source : 'other';
}

export async function track(stage: 'visit'|'start'|'finish'|Step, link=false, subject?:string) {
  try {
    const key='brilla:first-touch:v1';
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const visit = saved?.expires>Date.now() ? saved : {
      id:crypto.randomUUID(),channel:channel(new URLSearchParams(location.search)),expires:Date.now()+30*86400000
    };
    const route=location.pathname.slice(1).replace(/\/$/,'').toLowerCase();
    const match=/^challenge\/(bece|wassce)\//.exec(route);
    const path=match?match[1]+'-challenge':route||'home';
    visit.entry??=entries.find(x=>x===path)??'other';
    localStorage.setItem(key,JSON.stringify(visit));
    const step=!['visit','start','finish'].includes(stage);
    const response=await fetch((import.meta.env.VITE_API_URL || '/api')+(step?'/growth/step':'/growth/visit'),{
      method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',keepalive:true,
      body:JSON.stringify({id:visit.id,channel:visit.channel,...(step?{
        step:stage,device:window.innerWidth<768?'small':'large',entry:visit.entry,subject
      }:{stage})})
    });
    if(response.ok && link) await api.post('/growth/link',{id:visit.id});
  } catch { /* Optional analytics must not block learning. */ }
}

export function Visit() {
  const id=useAuthStore(s=>s.isAuthenticated && s.user?.role==='student' && s.user.id);
  useEffect(()=>{ if(!location.pathname.startsWith('/sponsor')) void track('visit',!!id); },[id]);
  useEffect(()=>{
    if(location.pathname.startsWith('/sponsor'))return;
    void track('arrived');
    const stop=()=>{window.removeEventListener('pointerdown',engage);window.removeEventListener('keydown',engage)};
    function engage(event:Event){if(event.isTrusted){stop();void track('engaged')}}
    window.addEventListener('pointerdown',engage);
    window.addEventListener('keydown',engage);
    return stop;
  },[]);
  return null;
}
