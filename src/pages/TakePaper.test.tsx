// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import TakePaper from './TakePaper';
const {get,put,post,navigate}=vi.hoisted(()=>({get:vi.fn(),put:vi.fn(),post:vi.fn(),navigate:vi.fn()}));
vi.mock('@/lib/api',()=>({api:{get,put,post}}));
vi.mock('@/stores/authStore',()=>({useAuthStore:()=>({user:{id:'learner'},isAuthenticated:true})}));
vi.mock('@/stores/themeStore',()=>({useThemeStore:()=>({resolvedTheme:'light'})}));
vi.mock('@/stores/uiStore',()=>({useUIStore:()=>({setDistractionFreeMode:vi.fn()})}));
vi.mock('@/growth/UpgradeChoice',()=>({UpgradeChoice:()=>null}));
vi.mock('react-router-dom',()=>({useNavigate:()=>navigate,useParams:()=>({paperId:'test'})}));
const host=document.createElement('div');
let root:ReturnType<typeof createRoot>;
const open=async()=>{root=createRoot(host);await act(async()=>root.render(<TakePaper/>))};
const click=async(text:string)=>act(async()=>[...host.querySelectorAll('button')].filter(b=>b.textContent?.trim()===text).at(-1)!.click());
const close=()=>act(()=>root.unmount());
let status:string;
beforeEach(()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  localStorage.clear();
  history.replaceState(null,'','/mock-exams/test');
  status='in_progress';
  const started=new Date(Date.now()-60000).toISOString();
  get.mockImplementation(async(path:string)=>({success:true,data:path.endsWith('/results')?
    {attempt:{id:'attempt',paper_id:'test',started_at:started,time_allowed:30,status},answers:[{question_id:'first',answer_text:'server'}]}:
    {id:'test',title:'Practice',time_allowed:30,total_questions:2,questions:['first','second'].map(id=>({id,question_type:'essay',question_text:id,marks:2}))}}));
  post.mockResolvedValue({success:true,data:{attemptId:'attempt'}});
  put.mockResolvedValue({success:false,error:'offline'});
});
afterEach(()=>{close();vi.unstubAllGlobals();vi.clearAllMocks()});
it('reopens a mock with the offline draft, review flag and server clock, then saves before submitting',async()=>{
  await open();await click('Start Paper');await click('Next');await click('Mark');
  const field=host.querySelector('textarea')!;
  await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(field,'my essay');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  });
  close();
  await open();
  expect(host.querySelector('textarea')?.value).toBe('my essay');
  expect(host.textContent).toContain('Marked');
  expect(host.textContent).toMatch(/29:00|28:59/);
  expect(post).toHaveBeenCalledTimes(1);
  await click('Finish');
  await click('Submit');
  expect(post).toHaveBeenCalledTimes(1);
  put.mockResolvedValue({success:true});
  await click('Retry save');
  expect(put).toHaveBeenLastCalledWith('/papers/attempts/attempt/answer',expect.objectContaining({answer:'my essay'}));
  await click('Finish');await click('Submit');
  expect(navigate).toHaveBeenCalledWith('/past-papers/results/attempt');
});
it('offers submission of server answers when the server rejects a late edit',async()=>{
  put.mockResolvedValue({success:false,code:'time_limit_exceeded'});
  await open();await click('Start Paper');
  const field=host.querySelector('textarea')!;
  await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(field,'late');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  });
  expect(host.textContent).toContain('Submit saved answers');
  await click('Submit saved answers');
  expect(navigate).toHaveBeenCalledWith('/past-papers/results/attempt');
});
it('routes an already submitted attempt to results without starting another',async()=>{
  await open();await click('Start Paper');close();
  status='graded';await open();
  expect(navigate).toHaveBeenCalledWith('/past-papers/results/attempt');
  expect(post).toHaveBeenCalledTimes(1);
});
