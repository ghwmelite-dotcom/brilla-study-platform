// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {useLibraryStore} from '@/stores/libraryStore';

const get=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/api',()=>({api:{get}}));
const page=(id:string,hasMore:boolean)=>({
  success:true,data:{resources:[{id}],pagination:{total:510,hasMore}}
});
it('replaces the current page, handles the final page and resets search',async()=>{
  const store=useLibraryStore.getState;
  get.mockResolvedValueOnce(page('first',true)).mockResolvedValueOnce(page('last',false));
  await store().loadResources();
  expect(store().totalResources).toBe(510);
  await store().loadResources(undefined,43);
  expect(get).toHaveBeenLastCalledWith(expect.stringContaining('page=43&limit=12'));
  expect(store().resources.map(r=>r.id)).toEqual(['last']);
  expect(store().hasMore).toBe(false);
  get.mockRejectedValueOnce(new Error());
  await store().searchResources('algebra');
  expect(store().page).toBe(1);
  expect(store().error).toBeTruthy();
  expect(store().resources).toEqual([]);
});
it('ignores a stale response after the filter changes', async()=>{
  const store=useLibraryStore.getState;
  let resolve!:(value:ReturnType<typeof page>)=>void;
  get.mockReturnValueOnce(new Promise(r=>{resolve=r})).mockResolvedValueOnce(page('new',false));
  const old=store().searchResources('old');
  await store().searchResources('new');
  resolve(page('old',true));
  await old;
  expect(store().resources[0].id).toBe('new');
});
