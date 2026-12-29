// @vitest-environment jsdom
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import StudyMinute from './StudyMinute';

const post=vi.hoisted(()=>vi.fn());
let id:string;
vi.mock('@/lib/api',()=>({api:{post},getApiUrl:(s:string)=>s}));
vi.mock('@/stores/authStore',()=>({useAuthStore:()=>id?{role:'student',id}:null}));
let root:Root;
const host=document.createElement('div');
const render=()=>act(async()=>{root.render(<MemoryRouter><StudyMinute/></MemoryRouter>)});
const click=async(i:number)=>act(async()=>{host.querySelectorAll('button')[i].click()});
beforeEach(()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  vi.stubEnv('VITE_P17_ENABLED','true');
  id='one';
  root=createRoot(host);
  post.mockReset().mockResolvedValue({data:{index:2}});
});
afterEach(()=>{
  act(()=>root.unmount());
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  history.replaceState(null,'','/');
});
it('drops pending answers and late XP replies on account switch',async()=>{
  await render();
  let finish!:(value:unknown)=>void;
  post.mockReturnValueOnce(new Promise(resolve=>{finish=resolve}));
  await click(0);
  id='two';
  await render();
  await act(async()=>finish({data:{index:2,done:true,xp:77,streak:3}}));
  expect(host.textContent).not.toContain('77 XP');
  expect(host.querySelector('[aria-pressed=true]')).toBeNull();
});
it('retains choice through failed save, retries, and clears on next exercise',async()=>{
  await render();
  post.mockRejectedValueOnce(new Error('offline'));
  await click(1);
  expect(host.textContent).toContain('Retry save');
  post.mockResolvedValueOnce({data:{index:2,done:true,xp:42,streak:1}});
  await click(3);
  expect(post.mock.calls[2]).toEqual(post.mock.calls[1]);
  expect(host.textContent).toContain('42 XP');
  await click(3);
  expect(host.textContent).toContain('Day 4/');
  expect(host.querySelector('[aria-pressed=true]')).toBeNull();
  await click(0);
  expect(host.textContent).toContain('Practice only');
});
it('allows unlinked Mini App practice without posting to a signed-in account',async()=>{
  history.replaceState(null,'','/?q=1#tgWebAppData=test');
  const fetch=vi.fn().mockResolvedValue({ok:false});
  vi.stubGlobal('fetch',fetch);
  await render();
  await click(0);
  expect(host.textContent).toContain('Link Telegram in Settings');
  expect(host.textContent).toContain('Day 2/');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(post).not.toHaveBeenCalled();
});
it('keeps anonymous practice local',async()=>{
  id='';
  await render();
  await click(0);
  expect(host.textContent).toContain('Next exercise');
  expect(post).not.toHaveBeenCalled();
});
