// @vitest-environment jsdom
import {it,expect,vi,afterEach} from 'vitest';
import {checkpoint} from './examRecovery';
import {syncExams,restoreCloud} from './examCloud';
const api=vi.hoisted(()=>({post:vi.fn(),getToken:()=> 'test'}));
vi.mock('./api',()=>({api}));
const path='/exam/practice?count=2';
afterEach(()=>{localStorage.clear();api.post.mockReset()});
it('keeps offline work until confirmed and restores it on a new device',async()=>{
  const saved=checkpoint('one',path);
  saved.write({answers:{q:'A'}});
  api.post.mockResolvedValueOnce({success:false}).mockResolvedValue({success:true});
  await syncExams('two');
  expect(api.post).not.toHaveBeenCalled();
  await syncExams('one');
  await syncExams('one');
  expect(api.post).toHaveBeenCalledTimes(2);
  const record=api.post.mock.calls[1][1];
  expect(record.data.answers.q).toBe('A');
  localStorage.clear();
  api.post.mockResolvedValueOnce({success:true,data:{...record,saved:Date.now()}});
  expect(await restoreCloud('one',path)).toBe(true);
  expect(checkpoint('one',path).initial).toEqual({answers:{q:'A'}});
  checkpoint('one',path).clear();
  await syncExams('one');
  expect(api.post).toHaveBeenLastCalledWith('/exam-drafts',expect.objectContaining({data:null,base:record.revision}));
});
