// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {it,expect,vi} from 'vitest';
import {studyCalendar} from './MistakeBank';
import {UpgradeChoice} from './UpgradeChoice';
import {useEssayStore} from '@/stores/essayStore';
import {fetchWithAuth} from '@/lib/api';

vi.mock('./Visit',()=>({track:vi.fn()}));
vi.mock('@/stores/authStore',()=>({useAuthStore:{getState:()=>({})}}));
vi.mock('@/lib/api',()=>({getApiUrl:()=>'/api',getAuthHeaders:()=>({}),fetchWithAuth:vi.fn()}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;

it('creates only seven local reminders, rolling past times into tomorrow',()=>{
 const now=new Date(2026,11,31,19);
 expect(studyCalendar('18:00',now)).toContain('DTSTART:20270101T180000');
 expect(studyCalendar('20:30',now)).toContain('RRULE:FREQ=DAILY;COUNT=7');
 expect(studyCalendar('25:00',now)).toBe('');
});

it.each(['paper','elective','limit','plan','essay'] as const)('offers free action beside %s without starting checkout', async reason=>{
 const div=document.createElement('div');
 const root=createRoot(div);
 const save=vi.fn();
 try{
  await act(async()=>root.render(<MemoryRouter><UpgradeChoice reason={reason} onFree={reason==='essay'?save:undefined}/></MemoryRouter>));
  expect(div.querySelector('a')?.getAttribute('href')).toBe('/pricing');
  if(reason==='essay'){
   div.querySelector('button')?.click();
   expect(save).toHaveBeenCalledOnce();
  }else expect(div.textContent).toContain('Continue free');
  expect(fetchWithAuth).not.toHaveBeenCalled();
 }finally{await act(async()=>root.unmount())}
});

it('preserves a declined draft and distinguishes AI entitlement from service failure',async()=>{
 const store=useEssayStore.getState;
 store().updateDraft('My own draft');
 for(const status of [403,500]){
  vi.mocked(fetchWithAuth).mockResolvedValueOnce(Response.json({upgradeRequired:true},{status}));
  await store().submitEssay('test','My own draft','ai');
  expect(store().gradingLocked).toBe(status===403);
  expect(store().currentDraft).toBe('My own draft');
 }
 vi.mocked(fetchWithAuth).mockResolvedValueOnce(Response.json({data:{attemptId:'a',gradingType:'self'}}));
 expect((await store().submitEssay('test','My own draft','self'))?.id).toBe('a');
});
