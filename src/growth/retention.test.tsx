// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {it, expect, vi} from 'vitest';
import {DailyGoal, milestones} from './DailyGoal';
import {studyCalendar} from './MistakeBank';
import {nextStudy} from './NextStudy';
import {buyerRate} from './ActivationReport';
vi.mock('@/stores/examStore',()=>({useExamStore:()=> 'bece'}));

it('personalises a private reminder without including student or performance data',()=>{
 const now=new Date(2027,0,1,19);
 const calendar=studyCalendar('18:00',now,'weekdays','review');
 expect(calendar).toContain('DTSTART:20270104T180000');
 expect(calendar).toContain('BYDAY=MO,TU,WE,TH,FR');
 expect(calendar).toContain('/dashboard#mistakes');
 expect(calendar).not.toMatch(/student|score|email/i);
 expect(studyCalendar('20:00',now,'daily','practice')).toContain('/practice?mode=drill&count=5');
});
it('links a returning learner to a bounded catch-up drill instead of a sale',()=>{
 const tip=nextStudy({idle:6,paper:null},{topic:'Ratio',topicId:'a&b',subjectId:'math',missed:8},0,{status:'expired',daysRemaining:0});
 expect(tip?.link).toContain('topic=a%26b');
 expect(tip?.link).toContain('count=5');
 expect(tip?.title).toContain('Ratio');
});
it('tracks personal goals by account and never mutates earned totals',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const node=document.createElement('div');
 const root=createRoot(node);
 const show=async(id:string)=>act(async()=>root.render(<DailyGoal key={id} student={id} attempted={6} correct={4}/>));
 try {
  await show('a');
  expect(node.textContent).toContain('Goal reached');
  await act(async()=>node.querySelectorAll('button')[1].click());
  expect(node.textContent).toContain('4 more');
  await show('b');
  expect(node.textContent).toContain('Goal reached');
  await show('a');
  expect(node.textContent).toContain('6/10');
 }finally{await act(async()=>root.unmount());localStorage.removeItem('brilla:daily-goal:a');vi.unstubAllGlobals()}
});
it('computes milestone completion from verified totals and best streak',()=>{
 expect(milestones(0,0).some(m=>m.done)).toBe(false);
 expect(milestones(49,7).filter(m=>m.done)).toHaveLength(3);
 expect(milestones(50,7).every(m=>m.done)).toBe(true);
});
it('does not invent conversion rates for empty or tiny samples',()=>{
 expect(buyerRate(0,0)).toBe('Not enough data');
 expect(buyerRate(9,1)).toBe('Not enough data');
 expect(buyerRate(20,3)).toBe('15.0%');
});
