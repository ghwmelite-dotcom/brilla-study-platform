// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {LibraryInsights} from './LibraryInsights';

const get=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/api',()=>({api:{get}}));
it('distinguishes empty, unavailable and ranked results without inventing conversion rates',async()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const el=document.createElement('div'),root=createRoot(el);
  const render=(key:string)=>act(async()=>root.render(<LibraryInsights key={key} refresh={false}/>));
  try{
    get.mockResolvedValueOnce({success:true,data:[]});
    await render('empty');
    expect(el.textContent).toContain('No library activity');
    get.mockResolvedValueOnce({success:false});
    await render('unavailable');
    expect(el.textContent).toContain('report unavailable');
    get.mockResolvedValueOnce({success:true,data:[{id:null,previews:4,paid:1,plans:2},{id:'one',title:'Math',previews:0,paid:0}]});
    await render('ready');
    expect(el.textContent).toContain('25.0%');
    expect(el.textContent).toContain('Math');
    expect(el.textContent).not.toMatch(/NaN|Infinity/);
  }finally{await act(()=>root.unmount());vi.unstubAllGlobals()}
});
