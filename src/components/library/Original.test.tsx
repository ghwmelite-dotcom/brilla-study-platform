// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {ResourceViewerModal} from './ResourceViewerModal';
import type {LibraryResource} from '@/types';

const fetchFile=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/api',()=>({fetchWithAuth:fetchFile,getApiUrl:(path:string)=>'https://stage.invalid'+path}));
vi.mock('@/stores/authStore',()=>({useAuthStore:()=>({user:{role:'student'}})}));
vi.mock('@/components/common',()=>({Button:'button'}));
vi.mock('./PDFViewer',()=>({PDFViewer:()=>null}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
it('reads protected cards as inert text, resets disclosure, and rejects mismatched IDs and locked content',async()=>{
 const host=document.createElement('div');
 const root=createRoot(host);
 const revoke=vi.fn();
 vi.stubGlobal('URL',Object.assign(class extends URL {},{createObjectURL:()=>'blob:test',revokeObjectURL:revoke}));
 const render=async(id:string,bodyId=id,locked=false,marker='Original')=>{
  const card:LibraryResource={id,title:'Test',resourceType:'document',contentUrl:locked?'':'https://stage.invalid/api/library/files/resources/'+id+'.md',accessLevel:'premium',uploadedBy:'local',isFeatured:false,isActive:true,isDownloadable:false,views:0,downloads:0,createdAt:'',updatedAt:''};
  const text=['# Title','Level','## Key idea','Idea','## Worked example','Question','Example answer','## Your turn','<img src=x>','## Check your reasoning','Solution',marker+' · '+bodyId].join('\n\n');
  if(!locked)fetchFile.mockResolvedValueOnce({ok:true,blob:async()=>({size:text.length,text:async()=>text})});
  await act(async()=>root.render(<ResourceViewerModal resource={card} isOpen onClose={()=>{}}/>));
 };
 try{
  await render('bp12-a');
  expect(host.querySelector('article')?.textContent).toContain('<img src=x>');
  expect(host.querySelector('article img')).toBeNull();
  expect(host.querySelector('details')?.open).toBe(false);
  host.querySelector('summary')!.click();
  expect(host.querySelector('details')?.open).toBe(true);
  await render('bp12-b','bp12-b',false,'Draft');
  expect(host.querySelector('details')?.open).toBe(false);
  await render('bp12-c','bp12-a');
  expect(host.querySelector('[role=alert]')?.textContent).toContain('could not be read');
  await render('bp12-x','bp12-x',false,'Unrecognised');
  expect(host.querySelector('[role=alert]')?.textContent).toContain('could not be read');
  await render('bp12-d','bp12-d',true);
  expect(host.querySelector('[role=alert]')?.textContent).toContain('Premium access required');
  expect(fetchFile).toHaveBeenCalledTimes(4);
  expect(revoke).toHaveBeenCalledTimes(4);
 }finally{
  await act(async()=>root.unmount());
  vi.unstubAllGlobals();
 }
});
