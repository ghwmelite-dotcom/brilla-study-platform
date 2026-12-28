// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {expect,it,vi} from 'vitest';
import {dailySet} from '../../shared/readiness';
import {pendingClass,forgetClass,ReturnClass} from './ClassHandoff';
import {StudyReport} from './StudyReport';
import {Revision} from './Revision';
import {ShareProgress} from './ProgressReport';
const {post,get}=vi.hoisted(()=>{
 vi.stubEnv('VITE_P111_HANDOFF','true');
 vi.stubEnv('VITE_P104_CLASSES','true');

 return {post:vi.fn(),get:vi.fn()};
});
vi.mock('@/lib/api',()=>({api:{post,get}}));
vi.mock('./Visit',()=>({track:vi.fn()}));
vi.mock('./familyPilot',()=>({familyEnabled:true}));
vi.mock('./Readiness',()=>({draftKey:'test-other-draft'}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
const key='brilla:class-return:1';
const answers=dailySet('BECE','Mathematics','2026-12-27').map(q=>q.key);
const attempt={exam:'BECE',subject:'Mathematics',dayKey:'2026-12-27',answers};
const saved={code:'ABCDEF123456',attempt,expires:Date.now()+60000};
it('restores a valid tab result once per account; rejects stale and broken answers',()=>{
 for(const d of [{...saved,expires:1},{...saved,code:'wrong'},{...saved,attempt:{...attempt,answers:[9]}}]){
  sessionStorage.setItem(key,JSON.stringify(d));
  expect(pendingClass('a')).toBeNull();
 }
 sessionStorage.setItem(key,JSON.stringify(saved));
 expect(pendingClass('a')?.attempt).toEqual(attempt);
 expect(pendingClass('b')).toBeNull();
 forgetClass(saved);
 expect(pendingClass('a')).toBeNull();
});
it('shares only by explicit student action, retaining the original selection',async()=>{
 const el=document.createElement('div'),root=createRoot(el);
 await act(async()=>root.render(<ReturnClass saved={saved}/>));
 expect(post).not.toHaveBeenCalled();
 post.mockResolvedValueOnce({success:true,data:{saved:true}});
 await act(async()=>el.querySelector('button')!.click());
 expect(post).toHaveBeenCalledWith('/growth/sets',{action:'submit',code:saved.code,answers});
 expect(el.textContent).toContain('Result shared');
 act(()=>root.unmount());
});
it('restores a guest result after authentication without reporting to a teacher or resetting an existing plan',async()=>{
 post.mockClear();
 get.mockResolvedValueOnce({success:true,data:null});
 sessionStorage.setItem(key,JSON.stringify(saved));
 const el=document.createElement('div'),root=createRoot(el);
 await act(async()=>root.render(<MemoryRouter><Revision id="learner"/></MemoryRouter>));
 expect(el.textContent).toContain('5/5');
 expect(post).not.toHaveBeenCalled();
 post.mockResolvedValueOnce({success:true,data:{version:'v1',completed:0}});
 await act(async()=>Array.from(el.querySelectorAll('button')).find(b=>b.textContent?.includes('Save to my account'))!.click());
 expect(post).toHaveBeenCalledTimes(1);
 expect(post).toHaveBeenCalledWith('/growth/plan',{...attempt,version:undefined});
 expect(sessionStorage.getItem(key)).toBeNull();
 expect(el.querySelectorAll('input[type=checkbox]')).toHaveLength(14);
 act(()=>root.unmount());
});
it('requires opt-in for an attached sponsorship, without starting a payment',async()=>{
 post.mockReset();
 const snapshot={exam:'bece',subject:'Maths',tried:5,correct:4,active:1,accuracy:80,previous:null};
 const token='a'.repeat(64);
 post.mockResolvedValueOnce({success:true,data:{snapshot}})
  .mockResolvedValueOnce({success:true,data:{token}})
  .mockResolvedValueOnce({success:true,data:{attached:true}});
 const el=document.createElement('div'),root=createRoot(el);
 const click=(label:string)=>act(async()=>Array.from(el.querySelectorAll('button')).find(b=>b.textContent===label)!.click());
 await act(async()=>root.render(<ShareProgress exam="bece" subject="m"/>));
 await click('Preview report');
 expect(el.textContent).toContain('4 of 5');
 expect(el.textContent).toContain('What should your parent receive?');
 const select=el.querySelector('select')!;
 expect(select.value).toBe('');
 await act(async()=>{select.value='tier_student_monthly';select.dispatchEvent(new Event('change',{bubbles:true}))});
 await click('Create 24-hour link');
 expect(post).toHaveBeenCalledTimes(3);
 expect(post).toHaveBeenLastCalledWith('/payments/sponsor/attach',{token,plan:'tier_student_monthly'});
 expect(el.querySelector('input')?.value).toContain('#'+token+'.sponsor');
 act(()=>root.unmount());
});
it('explains the sample and offers 16 self-guided days after the tracked fortnight',async()=>{
 const el=document.createElement('div'),root=createRoot(el);
 await act(async()=>root.render(<MemoryRouter><StudyReport attempt={{...attempt,answers:answers.map((v,i)=>i?v:(v+1)%4)}}/></MemoryRouter>));
 expect(el.textContent).toContain('80% practice accuracy');
 expect(el.textContent).toContain('not a predicted exam grade');
 expect(el.textContent).toContain('Day 30');
 expect(el.querySelectorAll('li')).toHaveLength(16);
 expect(el.querySelectorAll('dd')).toHaveLength(5);
 act(()=>root.unmount());
});
