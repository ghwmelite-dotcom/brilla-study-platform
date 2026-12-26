import { useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

export function channel(params: URLSearchParams) {
  const source = params.get('utm_source')?.toLowerCase();
  if(params.get('ref')) return 'referral';
  return !source ? 'direct' : ['whatsapp','google','facebook','instagram','tiktok','school'].includes(source) ? source : 'other';
}

export async function track(stage: 'visit'|'start'|'finish', link=false) {
  try {
    const key='brilla:first-touch:v1';
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const visit = saved?.expires>Date.now() ? saved : {
      id:crypto.randomUUID(),channel:channel(new URLSearchParams(location.search)),expires:Date.now()+30*86400000
    };
    localStorage.setItem(key,JSON.stringify(visit));
    const response=await fetch((import.meta.env.VITE_API_URL || '/api')+'/growth/visit',{
      method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',keepalive:true,
      body:JSON.stringify({id:visit.id,channel:visit.channel,stage})
    });
    if(response.ok && link) await api.post('/growth/link',{id:visit.id});
  } catch { /* Optional analytics must not block learning. */ }
}

export function Visit() {
  const id=useAuthStore(s=>s.isAuthenticated && s.user?.role==='student' && s.user.id);
  useEffect(()=>{ if(!location.pathname.startsWith('/sponsor')) void track('visit',!!id); },[id]);
  return null;
}
