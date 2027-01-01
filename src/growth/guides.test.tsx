// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,vi} from 'vitest';
import {guides} from '../../shared/guides';
import {sample} from '../../shared/readiness';
import {worked} from './worked';
import {ShareProgress} from './ProgressReport';
import {Invite} from './Invite';
import {publicSubjects} from './publicSubjects';

const {post}=vi.hoisted(()=>({post:vi.fn()}));
vi.mock('@/lib/api',()=>({api:{post}}));
vi.mock('./Visit',()=>({track:vi.fn()}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;

it('connects unique guides to five graded questions with explanations',()=>{
 expect(new Set(guides.map(g=>g.path)).size).toBe(12);
 expect(guides.map(g=>g.slug)).toEqual(expect.arrayContaining(['bece-computing','bece-social-studies']));
 for(const g of guides){
   expect(g.reason.length).toBeGreaterThan(20);
   const items=sample(g.exam,g.subject,5);
   expect(items).toHaveLength(5);
   items.forEach((q,i)=>{
     expect(new Set(q.options).size).toBe(4);
     expect(worked(g.exam,g.subject,i)).toBeTruthy();
   });
 }
 vi.stubEnv('VITE_P101_GUIDES','false');
 expect(publicSubjects('WASSCE')).not.toContain('Agricultural Science');
 vi.unstubAllEnvs();
});

it('requires a preview and explicit creation, then removes the revoked link',async()=>{
 const snapshot={exam:'bece',subject:'Maths',tried:5,correct:4,active:1,accuracy:80,previous:null};
 post.mockResolvedValueOnce({success:true,data:{snapshot}})
   .mockResolvedValueOnce({success:true,data:{token:'a'.repeat(64)}})
   .mockResolvedValueOnce({success:true,data:{revoked:true}});
 const host=document.createElement('div'),root=createRoot(host);
 const click=(name:string)=>act(async()=>{Array.from(host.querySelectorAll('button')).find(b=>b.textContent===name)!.click()});
 await act(async()=>root.render(<ShareProgress exam="bece" subject="s"/>));
 expect(post).not.toHaveBeenCalled();
 expect(host.textContent).not.toContain('Create 24-hour');
 await click('Preview report');
 expect(host.textContent).toContain('4 of 5');
 expect(host.querySelector('a')).toBeNull();
 await click('Create 24-hour link');
 expect(post).toHaveBeenLastCalledWith('/growth/progress-link',{exam:'bece',subject:'s',action:'create',preview:snapshot});
 expect(host.querySelector('input')?.value).toContain('/family-progress#');
 await click('Revoke current report link');
 expect(host.querySelector('input')).toBeNull();
 await act(async()=>root.unmount());
});

it('only prepares a WhatsApp link with the dated quiz and referral',async()=>{
 const host=document.createElement('div'),root=createRoot(host);
 const url='https://example.invalid/challenge/bece/mathematics?day=2026-12-27&ref=demo';
 await act(async()=>root.render(<Invite exam="BECE" subject="Mathematics" day="2026-12-27" url={url}/>));
 expect(new URL(host.querySelector('a')!.href).searchParams.get('text')).toContain(url+'&utm_campaign=friend');
 await act(async()=>root.unmount());
});
