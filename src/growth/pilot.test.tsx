// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {it,expect,vi} from 'vitest';
import {dailySet,grade,subjectsFor} from '../../shared/readiness';
import {studyWeek,milestone} from '../../shared/mission';
import {challengePath} from './Challenge';
import {offer,Preview} from './Preview';
import {Mission} from './Mission';
import {draft} from './Revision';
import {draftKey} from './Readiness';
vi.mock('./pilot',()=>({previews:true,challenges:true,missions:true}));
vi.mock('./Visit',()=>({track:vi.fn()}));
vi.mock('@/stores/authStore',()=>({useAuthStore:()=>({id:'test',role:'student'})}));
const {get}=vi.hoisted(()=>({get:vi.fn()}));
vi.mock('@/lib/api',()=>({api:{get}}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
const today='2027-01-08';
for(const exam of ['BECE','WASSCE'])for(const subject of subjectsFor(exam)){
 it('rotates and saves '+exam+' '+subject,()=>{
   const set=dailySet(exam,subject,today);
   expect(set).toHaveLength(5);
   expect(set).not.toEqual(dailySet(exam,subject,'2027-01-09'));
   const answers=set.map(q=>q.key);
   const attempt={exam,subject,answers,dayKey:today};
   localStorage.setItem(draftKey,JSON.stringify({...attempt,expires:Date.now()+5000,owner:'u'}));
   expect(draft('v')).toBeNull();
   expect(grade(draft('u')!)?.total).toBe(5);
   expect(grade({...attempt,dayKey:'2027-02-29'})).toBeNull();
   expect(challengePath(exam,subject,today,'BAD&PII')).not.toContain('ref');
 });
}
const history=[{day:'2027-01-01',tried:5,correct:3},{day:'2027-01-02',tried:5,correct:4},{day:'2027-01-03',tried:3,correct:3},{day:today,tried:5,correct:5}];
it('counts distinct study days and records in the correct window',()=>{
 expect(studyWeek(history,today)).toMatchObject({mastered:2,active:3,tried:13,record:true});
 for(const day of [90,60,30,14,7])expect(milestone(day)).toBeTruthy();
 expect(milestone(8)).toBeUndefined();
});
it('offers previews only with sufficient evidence and eligible status',()=>{
 for(const status of ['active','unknown','trial'])expect(offer({status,daysRemaining:5},{days:3})).toBeNull();
 expect(offer({status:'free',daysRemaining:0},{days:2})).toBeNull();
 expect(offer({status:'trial',daysRemaining:1},{days:3,answers:10})).toContain('1 day left');
 expect(offer({status:'expired',daysRemaining:0},{weak:'Energy'})).toContain('Energy');
});
it('renders a mission and dismissible preview with no checkout mutation',async()=>{
 const host=document.createElement('div'),root=createRoot(host);
 get.mockResolvedValueOnce({success:true,data:history}).mockResolvedValueOnce({success:true,data:{status:'free'}});
 const row={subjectId:'s',subject:'Science',topic:'Air',topicId:'t',attempted:5,correct:4,goal:1,available:10,today:5};
 await act(async()=>root.render(<MemoryRouter><Mission row={row} today={today} days={7} provisional={false} exam="bece"/></MemoryRouter>));
 expect(host.textContent).toContain('Personal best');
 expect(host.querySelector('a[href="/pricing"]')).toBeTruthy();
 await act(async()=>host.querySelector('button')!.click());
 expect(host.querySelector('a[href="/pricing"]')).toBeNull();
 expect(get.mock.calls.map(c=>c[0])).toEqual(['/growth/study-week?exam=bece&subject=s','/subscriptions/status']);
 await act(async()=>root.unmount());
});
it.each(['active',null])('suppresses paid or missing status %s',async status=>{
 get.mockResolvedValueOnce({success:!!status,data:status?{status}:null});
 const host=document.createElement('div'),root=createRoot(host);
 await act(async()=>root.render(<MemoryRouter><Preview days={4}/></MemoryRouter>));
 expect(host.textContent).toBe('');
 await act(async()=>root.unmount());
});
