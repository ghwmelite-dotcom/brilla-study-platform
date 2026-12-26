// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {it,expect,vi} from 'vitest';
import Readiness,{draftKey} from './Readiness';
import {Revision} from './Revision';
import {api} from '@/lib/api';

vi.mock('./Visit',()=>({track:vi.fn()}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
it('keeps choices, shows results before signup, and saves only on confirmation',async()=>{
  const container=document.createElement('div');
  document.body.appendChild(container);
  const root=createRoot(container);
  const get=vi.spyOn(api,'get').mockResolvedValue({success:true,data:null});
  const post=vi.spyOn(api,'post').mockResolvedValue({success:true,data:{version:'v1',completed:0}});
  const click=async(selector:string)=>act(async()=>{container.querySelector<HTMLElement>(selector)!.click()});
  try{
    await act(async()=>root.render(<MemoryRouter><Readiness/></MemoryRouter>));
    await click('button');
    for(let i=0;i<10;i++){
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
