// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { expect, it } from 'vitest';
import ExamModeResults from '../ExamModeResults';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?:boolean }).IS_REACT_ACT_ENVIRONMENT=true;
function Destination(){
  const location=useLocation();
  return <output>{location.pathname+location.search}</output>;
}

const retryQuery='mode=drill&subject=math&topic=algebra&count=4&planExam=bece';
it.each([
  ['View my progress','/dashboard'],
  ['View updated plan','/my-plan?exam=bece&subject=math'],
  ['Try Again','/exam/practice?'+retryQuery],
])('preserves goal context for %s',async(label,url)=>{
  const container=document.createElement('div');
  const root=createRoot(container);
  try {
    const state={mode:'drill',retryQuery,totalQuestions:1,correctCount:1,score:1,totalTime:15,
      results:[{questionId:'a',isCorrect:true,answer:'A',timeTaken:15}]};
    await act(async()=>root.render(<MemoryRouter initialEntries={[{pathname:'/practice/results',state}]}>
      <Routes><Route path="/practice/results" element={<ExamModeResults/>}/><Route path="*" element={<Destination/>}/></Routes>
    </MemoryRouter>));
    const button=Array.from(container.querySelectorAll('button')).find(b=>b.textContent?.includes(label));
    expect(button).toBeDefined();
    await act(async()=>button!.click());
    expect(container.textContent).toBe(url);
  } finally { await act(async()=>root.unmount()); }
});
