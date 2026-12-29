// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,it,expect,vi} from 'vitest';
import {StudyPreview} from './Preview';
import {ActivationReport,buyerRate} from './ActivationReport';

const {get,track,session}=vi.hoisted(()=>({
  get:vi.fn(),track:vi.fn(),session:{isAuthenticated:true,user:{id:'test',role:'student'}}
}));
vi.mock('@/stores/authStore',()=>({useAuthStore:(select:(s:typeof session)=>unknown)=>select(session)}));
vi.mock('@/lib/api',()=>({api:{get}}));
vi.mock('./Visit',()=>({track}));
const evidence={subject:'Science',topic:'Air',attempted:5,correct:3};
const free={status:'free',isActive:false,currentPlan:{id:'tier_free'}};
const host=document.createElement('div');
async function render(node:React.ReactNode){
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const root=createRoot(host);
  await act(async()=>root.render(<MemoryRouter>{node}</MemoryRouter>));
  return async()=>act(async()=>root.unmount());
}
afterEach(()=>{
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  localStorage.clear();
  session.user.role='student';
  session.isAuthenticated=true;
});
it('requires an authenticated student and evidence before looking up status',async()=>{
  for(const props of [{attempted:4},{correct:-1},{correct:6},{topic:' '},{attempted:NaN}]){
    const unmount=await render(<StudyPreview {...evidence} {...props}/>);
    await unmount();
  }
  session.user.role='admin';
  await (await render(<StudyPreview {...evidence}/>))();
  session.user.role='student';
  session.isAuthenticated=false;
  await (await render(<StudyPreview {...evidence}/>))();
  session.isAuthenticated=true;
  vi.stubEnv('VITE_P187_PREVIEWS','false');
  await (await render(<StudyPreview {...evidence}/>))();
  expect(get).not.toHaveBeenCalled();
});
it.each([null,{status:'free'},{...free,isActive:true},{...free,currentPlan:{id:'paid'}},
  ...['active','expired','trial','unknown'].map(status=>({...free,status}))])('hides the study preview without confirmed free access %j',async data=>{
  get.mockResolvedValueOnce({success:true,data});
  const unmount=await render(<StudyPreview {...evidence}/>);
  expect(host.textContent).toBe('');
  await unmount();
});
it('offers optional topic coaching and remembers Continue free without recording any impression',async()=>{
  get.mockResolvedValue({success:true,data:free});
  const unmount=await render(<StudyPreview {...evidence}/>);
  expect(host.textContent).toContain('Science: 3 of 5 correct');
  expect(host.querySelector('summary')?.textContent).toContain('Air');
  expect(host.querySelector('a')?.getAttribute('href')).toBe('/pricing');
  expect(track).not.toHaveBeenCalled();
  await act(async()=>host.querySelector('button')!.click());
  expect(host.textContent).toBe('');
  await unmount();
  const close=await render(<StudyPreview {...evidence}/>);
  expect(host.textContent).toBe('');
  expect(get.mock.calls).toEqual([['/subscriptions/status']]);
  expect(track).not.toHaveBeenCalled();
  await close();
});
it('uses only existing anonymous step names on explicit preview and pricing actions',async()=>{
  get.mockResolvedValue({success:true,data:free});
  const unmount=await render(<StudyPreview {...evidence} correct={5}/>);
  expect(host.textContent).not.toContain('missed question');
  const details=host.querySelector('details')!;
  await act(async()=>{
    details.open=true;
    await new Promise(resolve=>setTimeout(resolve,10));
  });
  await act(async()=>host.querySelector('a')!.click());
  expect(track.mock.calls).toEqual([['preview'],['pricing']]);
  await unmount();
});
it('aggregates matching action denominators, excludes automation and hides small cohorts',async()=>{
  const row={step:'preview',automated:0,entry:'home',device:'mobile',subject:null,browsers:6,registered:0,practiced:0,buyers:1};
  get.mockResolvedValueOnce({success:true,data:{
    stages:[row,{...row,device:'desktop',browsers:4},{...row,automated:1,browsers:30},
      {...row,step:'engaged',browsers:20,practiced:5}],
    retention:[{d:1,eligible:10,returned:3},{d:7,eligible:9,returned:5}]
  }});
  const unmount=await render(<ActivationReport refresh={false}/>);
  const rates=[...host.querySelectorAll('li')].map(r=>r.textContent);
  expect(rates).toEqual([
    'First practice after interacting: 5 / 20 · 25.0%',
    'First purchase after preview: 2 / 10 · 20.0%',
    'First purchase after pricing click: Not enough data',
    'Day 1: 3 / 10 · 30.0%',
    'Day 7: Not enough data'
  ]);
  expect(buyerRate(10,11)).toBe('Not enough data');
  expect(buyerRate(10,-1)).toBe('Not enough data');
  expect(buyerRate(10,0)).toBe('0.0%');
  await unmount();
});
