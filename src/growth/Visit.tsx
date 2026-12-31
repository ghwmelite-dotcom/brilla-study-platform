import { useEffect } from 'react';
import {challengeRoute,warsDay} from '../../shared/wars';
import {decodeVideo} from '../../shared/videoGrowth';
import {entries,type Step} from '../../shared/activation';
import {searchSession} from './searchSession';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

export function channel(params: URLSearchParams) {
  const source = params.get('utm_source')?.toLowerCase();
  if(params.get('ref')) return 'referral';
  if(!source&&/^https:\/\/(www\.)?google\.com(\.gh)?\//i.test(document.referrer))return 'google';
  return !source ? 'direct' : ['whatsapp','google','facebook','instagram','tiktok','youtube','video','school'].includes(source) ? source : 'other';
}

export async function track(stage: 'visit'|'start'|'finish'|Step, link=false, subject?:string, exam?:string) {
  try {
    const key='brilla:first-touch:v1';
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const visit = saved?.expires>Date.now() ? saved : {
      id:crypto.randomUUID(),channel:channel(new URLSearchParams(location.search)),expires:Date.now()+30*86400000
    };
    const route=location.pathname.slice(1).replace(/\/$/,'').toLowerCase();
    const match=/^challenge\/(bece|wassce|nsmq)\//.exec(route);
    const guide=/^revision\/(bece|wassce)-/.exec(route);
    const path=guide?guide[1]+'-guide':match?match[1]+'-challenge':route||'home';
    visit.entry??=entries.find(x=>x===path)??'other';
    localStorage.setItem(key,JSON.stringify(visit));
    const step=!['visit','start','finish'].includes(stage);
    const params=new URLSearchParams(location.search);
    const video=decodeVideo(params.get('utm_content'));
    const campaign=video && warsDay(video.edition.slice(0,10)) && params.get('day')===video.edition.slice(0,10) &&
      params.get('utm_campaign')==='school_wars_2027' && location.pathname===challengeRoute(video.exam,video.subject);
    const attributed=video && (location.pathname==='/readiness'||campaign) && !params.get('ref') &&
      params.get('utm_source')===video.source && params.get('exam')===video.exam &&
      params.get('subject')===video.subject && (stage==='visit'||(exam===video.exam&&subject===video.subject));
    const session=searchSession();
    const response=await fetch((import.meta.env.VITE_API_URL || '/api')+(step?'/growth/step':'/growth/visit'),{
      method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',keepalive:true,
      body:JSON.stringify({id:visit.id,session,channel:visit.channel,...(step?{
        step:stage,device:window.innerWidth<768?'small':'large',entry:visit.entry,subject
      }:{stage,...(attributed?{video:video.code}:{})})})
    });
    if(response.ok && link) await api.post('/growth/link',{id:visit.id,session});
  } catch { /* Optional analytics must not block learning. */ }
}

export function Visit() {
  const id=useAuthStore(s=>s.isAuthenticated && s.user?.role==='student' && s.user.id);
  const privatePage=/^\/(sponsor|family-progress)(\/|$)/.test(location.pathname);
  useEffect(()=>{ if(!privatePage) void track('visit',!!id); },[id,privatePage]);
  useEffect(()=>{
    if(privatePage)return;
    void track('arrived');
    const stop=()=>{window.removeEventListener('pointerdown',engage);window.removeEventListener('keydown',engage)};
    function engage(event:Event){if(event.isTrusted){stop();void track('engaged')}}
    window.addEventListener('pointerdown',engage);
    window.addEventListener('keydown',engage);
    return stop;
  },[privatePage]);
  return null;
}
