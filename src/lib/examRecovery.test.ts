// @vitest-environment jsdom
import {it,expect,vi,afterEach} from 'vitest';
import {checkpoint,recentExams} from './examRecovery';

const path='/exam/practice?mode=drill';
afterEach(()=>{localStorage.clear();vi.useRealTimers();vi.restoreAllMocks()});
it('isolates by account and expires stale work without touching unrelated storage',()=>{
  vi.useFakeTimers();
  localStorage.setItem('other','keep');
  checkpoint('a',path).write({answer:'draft'});
  expect(recentExams('b')).toHaveLength(0);
  expect(recentExams('a')[0].path).toBe(path);
  vi.advanceTimersByTime(7*86400000);
  expect(recentExams('a')).toHaveLength(0);
  expect(localStorage.getItem('other')).toBe('keep');
});
it('does not let a stale tab overwrite or clear newer work in the same millisecond',()=>{
  vi.useFakeTimers();
  const first=checkpoint('a',path);
  first.write({answer:'one'});
  const second=checkpoint('a',path);
  second.write({answer:'two'});
  expect(first.write({answer:'wrong'})).toBe(false);
  first.clear();
  expect(checkpoint('a',path).initial).toEqual({answer:'two'});
});
it('fails closed on blocked storage, unsigned users and non-exam destinations',()=>{
  expect(checkpoint(undefined,path).write({})).toBe(false);
  expect(checkpoint('a','//example.org').write({})).toBe(false);
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked')});
  expect(checkpoint('a',path).write({})).toBe(false);
});
