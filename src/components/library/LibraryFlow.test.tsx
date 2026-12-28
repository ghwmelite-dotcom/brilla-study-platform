// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter,Routes,Route,useLocation} from 'react-router-dom';
import {expect,it,vi} from 'vitest';
import {LibraryPage} from '@/pages/Library';


const {get,file,featured,load}=vi.hoisted(()=>{
 for(const k of ['P129_READING','P1210_BRIE','P1211_LITE'])vi.stubEnv('VITE_'+k,'true');
 return {get:vi.fn(),file:vi.fn(),featured:vi.fn(),load:vi.fn()};
});
vi.mock('@/lib/api',()=>({api:{get},fetchWithAuth:file,getApiUrl:(path:string)=>path}));
vi.mock('@/stores/authStore',()=>({useAuthStore:()=>({user:{role:'student',id:'local'}})}));
vi.mock('@/stores/libraryStore',()=>({useLibraryStore:()=>({resources:[],featuredResources:[],collections:[],recentlyViewed:[],loadResources:load,loadFeatured:featured,loadCollections:load})}));
vi.mock('@/components/common',()=>({Button:'button'}));
vi.mock('./PDFViewer',()=>({PDFViewer:()=>null}));
vi.mock('@/components/library',async()=>({ResourceViewerModal:(await import('./ResourceViewerModal')).ResourceViewerModal,ResourceCard:()=>null,ResourceFilters:()=>null,UploadResourceModal:()=>null,EditResourceModal:()=>null}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
function Destination(){return <output>{JSON.stringify(useLocation().state)}</output>}
it('resolves an entitled lesson, limits Brie context, rejects denied reads and skips featured in lite mode',async()=>{
 const id='bp12-bece_math-07-1';
 const card={id,title:'Test',resourceType:'document',contentUrl:'/api/library/files/resources/test.md',accessLevel:'free',isDownloadable:false,subject:{name:'Math'},topic:{name:'Algebra'},subjectId:'s',topicId:'t'};
 const text=['# Title','BECE','## Key idea','Private idea','## Worked example','Question','Example answer','## Your turn','Try','## Check your reasoning','Hidden answer','Original · '+id].join('\n\n');
 file.mockResolvedValue({ok:true,blob:async()=>({size:text.length,text:async()=>text})});
 get.mockResolvedValueOnce({success:true,data:card}).mockRejectedValueOnce(Error('403'));
 const el=document.createElement('div'),root=createRoot(el);
 vi.stubGlobal('URL',Object.assign(class extends URL {},{createObjectURL:()=>'blob:local',revokeObjectURL:vi.fn()}));
 const render=(url:string)=>act(async()=>root.render(<MemoryRouter key={url} initialEntries={[url]}><Routes><Route path="/library/:resourceId?" element={<LibraryPage/>}/><Route path="/counselor" element={<Destination/>}/></Routes></MemoryRouter>));
 try{
  await render('/library/'+id);
  expect(el.textContent).toContain('Private idea');
  expect(load).not.toHaveBeenCalled();
  expect(el.querySelector('a[href^="/exam/practice"]')).toBeTruthy();
  await act(()=>{el.querySelector<HTMLAnchorElement>('a[href="/counselor"]')!.click()});
  expect(el.textContent).toContain('Algebra');
  expect(el.textContent).not.toContain('Private idea');
  await render('/library/bp12-bece_math-07-4');
  expect(el.textContent).toContain('unavailable');
  expect(file).toHaveBeenCalledTimes(1);
  localStorage.setItem('brilla:library-lite','1');
  await render('/library');
  expect(load).toHaveBeenCalled();
  expect(featured).not.toHaveBeenCalled();
 }finally{await act(()=>root.unmount());localStorage.clear();vi.unstubAllGlobals();vi.unstubAllEnvs()}
});
