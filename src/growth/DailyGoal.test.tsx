// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {DailyGoal} from './DailyGoal';

const api=vi.hoisted(()=>({get:vi.fn(),put:vi.fn(),getToken:()=> 'session'}));
vi.mock('@/lib/api',()=>({api}));
const node=document.createElement('div');
let root:ReturnType<typeof createRoot>;
const show=(student:string)=>act(async()=>root.render(<DailyGoal student={student} attempted={6} correct={4}/>));
const click=(i:number)=>act(async()=>node.querySelectorAll('button')[i].click());
const saved={account:'a',success:true,data:{goal:10,version:'a'.repeat(36)}};

beforeEach(()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  root=createRoot(node);
});
afterEach(async()=>{
  await act(async()=>root.unmount());
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('hydrates the account target and surfaces newer cross-device edits',async()=>{
  api.get.mockResolvedValue(saved);
  api.put.mockResolvedValue({...saved,success:false,code:'GOAL_CONFLICT'});
  await show('a');
  expect(node.textContent).toContain('6/10');
  await click(0);
  expect(api.put).toHaveBeenCalledWith('/growth/daily-goal',{account:'a',goal:5,version:saved.data.version});
  expect(node.textContent).toContain('another device');
  expect(node.textContent).toContain('6/10');
});

it('keeps pending local choices through an outage and allows explicit retry',async()=>{
  api.get.mockRejectedValueOnce(Error()).mockResolvedValue({...saved,data:null});
  api.put.mockRejectedValueOnce(Error()).mockResolvedValue(saved);
  await show('a');
  await click(1);
  expect(node.textContent).toContain('device only');
  await show('b');
  expect(node.textContent).toContain('Goal reached');
  await show('a');
  expect(node.textContent).toContain('Unsynced');
  await click(2);
  expect(node.textContent).toContain('Saved to your account');
  expect(localStorage.getItem('brilla:daily-goal:a')).toBe('10');
});

it('does not let a slow initial read erase a newer selection',async()=>{
  let resolve!:(value:unknown)=>void;
  api.get.mockReturnValueOnce(new Promise(done=>{resolve=done;})).mockResolvedValue({...saved,data:null});
  api.put.mockResolvedValue(saved);
  await show('a');
  await click(1);
  await act(async()=>resolve({...saved,data:{...saved.data,goal:5}}));
  expect(node.textContent).toContain('6/10');
  expect(api.put).toHaveBeenCalledExactlyOnceWith('/growth/daily-goal',{account:'a',goal:10,version:null});
});

it('ignores a late response after switching accounts and survives blocked storage',async()=>{
  let resolve!:(value:unknown)=>void;
  vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error();});
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error();});
  api.get.mockReturnValueOnce(new Promise(done=>{resolve=done;})).mockRejectedValue(Error());
  await show('a');
  await show('b');
  await act(async()=>resolve(saved));
  expect(node.textContent).toContain('Goal reached');
  await click(1);
  expect(node.textContent).toContain('session only');
  expect(api.put).not.toHaveBeenCalled();
});
