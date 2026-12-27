// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import {it,expect,vi} from 'vitest';
import Readiness,{draftKey} from './Readiness';
import {Revision} from './Revision';
import {api} from '@/lib/api';

vi.mock('./Visit',()=>({track:vi.fn()}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
it('reviews the exact five prompts in a dated challenge',async()=>{
  const path='/challenge/bece/mathematics?day=2025-01-03&ref=test';
  history.replaceState(null,'',path);
  const div=document.createElement('div');
  const root=createRoot(div);
  try{
    await act(async()=>root.render(<MemoryRouter initialEntries={[path]}><Routes>
      <Route path="/challenge/:exam/:subject" element={<Readiness/>}/>
    </Routes></MemoryRouter>));
    const prompts=[];
    for(let i=0;i<5;i++){
      prompts.push(div.querySelector('legend')!.textContent);
      await act(async()=>div.querySelector('input')!.click());
      await act(async()=>div.querySelector('button')!.click());
    }
    for(const prompt of prompts)expect(div.querySelector('details')?.textContent).toContain(prompt);
    expect(div.querySelector('a[href="/register?ref=test"]')).toBeTruthy();
  }finally{await act(async()=>root.unmount());localStorage.removeItem(draftKey)}
});
it.each([5,10])('keeps %i choices, shows results before signup, and saves only on confirmation',async size=>{
  history.replaceState(null,'',size===5?'/readiness?quick=1&exam=BECE&subject=Mathematics':'/readiness');
  const container=document.createElement('div');
  document.body.appendChild(container);
  const root=createRoot(container);
  const get=vi.spyOn(api,'get').mockResolvedValue({success:true,data:null});
  const post=vi.spyOn(api,'post').mockResolvedValue({success:true,data:{version:'v1',completed:0}});
  const click=async(selector:string)=>act(async()=>{container.querySelector<HTMLElement>(selector)!.click()});
  try{
    await act(async()=>root.render(<MemoryRouter><Readiness/></MemoryRouter>));
    if(size===10)await click('button');
    for(let i=0;i<size;i++){
      expect(container.querySelector('button')?.disabled).toBe(true);
      await click('input');
      expect(container.querySelector('input')?.checked).toBe(true);
      await click('button');
    }
    expect(container.textContent).toContain('Register to save');
    expect(localStorage.getItem(draftKey)).toBeTruthy();
    await act(async()=>root.render(<MemoryRouter><Revision id="learner"/></MemoryRouter>));
    expect(get).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
    await click('button');
    expect(container.querySelectorAll('input[type=checkbox]')).toHaveLength(14);
    expect(localStorage.getItem(draftKey)).toBeNull();
  }finally{
    await act(async()=>root.unmount());
    container.remove();
    vi.restoreAllMocks();
  }
});
