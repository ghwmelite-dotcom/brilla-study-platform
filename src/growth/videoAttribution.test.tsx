// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {videoDestination} from '../../shared/videoGrowth';
import {channel,track} from './Visit';

vi.mock('@/lib/api',()=>({api:{post:vi.fn()}}));
vi.mock('@/stores/authStore',()=>({useAuthStore:vi.fn()}));

afterEach(()=>{
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState({},'','/');
});
it('credits the exact linked subject only and keeps existing acquisition and referral data',async()=>{
  const events:Record<string,string>[]=[];
  vi.stubGlobal('fetch',vi.fn(async (_url:string,init:RequestInit)=>{
    events.push(JSON.parse(String(init.body)));
    return {ok:true};
  }));
  history.replaceState({},'','/');
  await track('visit');
  history.replaceState({},'',videoDestination('/q/Y2612302NC','')!);
  expect(channel(new URLSearchParams(location.search))).toBe('youtube');
  await track('visit');
  await track('start',false,'Chemistry','NSMQ');
  await track('finish',false,'Chemistry','NSMQ');
  await track('start',false,'Physics','NSMQ');
  await track('finish',false,'Chemistry','WASSCE');
  history.replaceState({},'',videoDestination('/q/i2612302nc','?ref=abc')!);
  expect(channel(new URLSearchParams(location.search))).toBe('referral');
  await track('visit');
  expect(events.map(x=>x.video)).toEqual([undefined,'y2612302nc','y2612302nc','y2612302nc',undefined,undefined,undefined]);
  expect(events.every(x=>x.id===events[0].id&&x.channel==='direct')).toBe(true);
});
