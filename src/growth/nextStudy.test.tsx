// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {it,expect,vi} from 'vitest';
import {nextStudy,NextStudy} from './NextStudy';
import {ClassRegister} from './ClassRegister';
import {Insights} from './Insights';
const {get,post}=vi.hoisted(()=>({get:vi.fn(),post:vi.fn()}));
vi.mock('@/lib/api',()=>({api:{get,post}}));
vi.mock('@/stores/authStore',()=>({useAuthStore:()=> 'test'}));
vi.mock('@/stores/examStore',()=>({useExamStore:()=> 'wassce'}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
const gap={topic:'Ratio',topicId:'t',subjectId:'s',missed:2};
const active={idle:0,paper:null};
it('chooses one next step, keeps free study available and never links directly to checkout',()=>{
 expect(nextStudy({...active,idle:null},gap,0,undefined,'wassce')?.link).toContain('exam=WASSCE');
 expect(nextStudy({...active,idle:3},undefined,4)?.link).toBe('/my-plan');
 expect(nextStudy({...active,idle:3},gap,4)?.free).toBe('/my-plan');
 expect(nextStudy({...active,paper:'abc'},gap,4)?.link).toBe('/past-papers/results/abc');
 expect(nextStudy(active,gap,4)?.brie).toBe(true);
 expect(nextStudy(active,undefined,4)).toBeNull();
 for(const status of ['expired','trial']){
  const tip=nextStudy(active,gap,4,{status,daysRemaining:2});
  expect(tip?.link).toBe('/pricing');
  expect(tip?.free).toContain('/readiness');
 }
 expect(nextStudy(active,undefined,4,{status:'active',daysRemaining:1})).toBeNull();
});
it('snoozes only this student and never sends a message',async()=>{
 const el=document.createElement('div');
 const root=createRoot(el);
 get.mockResolvedValue({data:{status:'active'}});
 await act(async()=>root.render(<MemoryRouter><NextStudy activity={active} gap={gap} correct={3}/></MemoryRouter>));
 expect(el.textContent).toContain('Ratio');
 await act(async()=>el.querySelector('button')!.click());
 expect(el.textContent).toBe('');
 expect(localStorage.getItem('study-snooze:test')).toBeTruthy();
 expect(post).not.toHaveBeenCalled();
 act(()=>root.unmount());
});
it('renders class participation, private labels, and threshold-safe reporting',async()=>{
 const el=document.createElement('div');
 const root=createRoot(el);
 get.mockResolvedValueOnce({data:[{code:'123456ABCDEF',classroom:'Private name',subject:'Physics',exam:'WASSCE',active:1,participants:6,gaps:{Force:3}}]});
 await act(async()=>root.render(<ClassRegister classes={[]}/>));
 expect(el.textContent).toContain('Force (3)');
 expect(decodeURIComponent(el.querySelector('a')!.href)).toContain('utm_source=school#123456ABCDEF');
 expect(decodeURIComponent(el.querySelector('a')!.href)).not.toContain('Private name');
 get.mockResolvedValueOnce({data:{cohort:{registrations:10,practiced:8,buyers:2,scouts:0,converted:0},schools:[],subjects:[],repeats:[],renewals:[],channels:[]}});
 await act(async()=>root.render(<Insights refresh={false}/>));
 expect(el.textContent).toContain('80.0%');
 expect(el.textContent).toContain('No eligible students');
 expect(el.textContent).not.toContain('NaN');
 act(()=>root.unmount());
});
