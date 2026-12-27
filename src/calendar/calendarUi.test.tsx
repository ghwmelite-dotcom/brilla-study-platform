// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {it,expect,vi,afterEach} from 'vitest';
import {baseline} from '../../shared/calendar';
import {ExamDesk} from './ExamDesk';
import Editor from './Editor';
import {api} from '@/lib/api';

vi.mock('@/stores/examPreferencesStore',()=>({useExamPreferencesStore:()=>2027}));
vi.mock('@/lib/api',()=>({api:{get:vi.fn(),put:vi.fn()}}));

const host=document.createElement('div');
const render=async(node:React.ReactNode)=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-05-03T00:00:00Z'));
  vi.mocked(api.get).mockResolvedValueOnce({success:true,data:{schedules:baseline,subjects:[{id:'s',exam:'bece',name:'Science'}]}});
  vi.mocked(api.get).mockResolvedValue({success:true,data:[
    {subjectId:'s',subject:'Science',topicId:'t',topic:'Energy',goal:1,attempted:2,available:8,today:0,correct:1}
  ]});
  const root=createRoot(host);
  await act(async()=>root.render(<MemoryRouter>{node}</MemoryRouter>));
  return ()=>act(()=>root.unmount());
};
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks()});
it('respects cancellation before publishing a calendar revision',async()=>{
  const cleanup=await render(<Editor/>);
  const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const submit=()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
  await act(async()=>{submit()});
  expect(confirm).toHaveBeenCalledOnce();
  expect(api.put).not.toHaveBeenCalled();
  vi.mocked(api.put).mockResolvedValueOnce({success:true,data:{...baseline[0],revision:1}});
  await act(async()=>{submit()});
  expect(host.textContent).toContain('Published revision 1');
  cleanup();
});
it('offers a scoped practice drill without a low-sample score',async()=>{

  const cleanup=await render(<ExamDesk exam="bece" student="synthetic"/>);
  expect(host.textContent).toContain('Final review');
  expect(host.textContent).toContain('Readiness needs');
  expect(host.querySelector('a[href^="/exam/practice"]')?.getAttribute('href')).toContain('subject=s&topic=t');
  cleanup();
});
