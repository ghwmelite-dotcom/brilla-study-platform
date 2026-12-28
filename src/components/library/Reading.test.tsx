// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {expect,it,vi} from 'vitest';
import {questions} from '../../../shared/readiness';
import {suggest} from './readingPlan';
import {Reading} from './Reading';
import {noteFor,notes,saveNotes} from './notes';
import {Narrate} from './ReaderTools';
import {safeLesson,BrieLesson} from './BrieLesson';

const {start,get,open}=vi.hoisted(()=>({start:vi.fn(),get:vi.fn(),open:vi.fn()}));
vi.mock('@/stores/counselorStore',()=>({useCounselorStore:Object.assign(()=>({startConversation:start,openCounselor:open}),{getState:()=>({currentConversation:{}})})}));
vi.mock('@/stores/authStore',()=>({useAuthStore:()=> 'synthetic'}));
vi.mock('@/lib/api',()=>({api:{get}}));
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
it('routes only supported missed skills, including blank answers',()=>{
 for(const exam of ['BECE','WASSCE']){
  const items=['Mathematics','English Language','Integrated Science'].flatMap(subject=>questions(exam,subject).map(q=>({...q,subject})));
  expect(suggest(exam,items,items.map(q=>q.key))).toEqual([]);
  const gaps=suggest(exam,items,items.map(()=>-1));
  expect(gaps).toHaveLength(15);
  expect(gaps.every(g=>g.missed===2&&!!noteFor(g.topic))).toBe(true);
  expect(gaps.filter(g=>g.card)).toHaveLength(exam==='BECE'?15:13);
  expect(suggest('IGCSE',items,[])).toEqual([]);
 }
 expect(noteFor('constructor')).toBeUndefined();
});
it('filters locked and unrelated cards and waits for an explicit academic chat request',async()=>{
 const el=document.createElement('div'),root=createRoot(el);
 const id='bp12-bece_math-07-1';
 const card={id,accessLevel:'free',topicId:'algebra',subjectId:'math'};
 get.mockResolvedValue({data:{resources:[{...card,id:'bp12-bece_math-07-4',accessLevel:'premium'},{...card,id:'bp12-bece_math-09-1',topicId:'geometry'},card]}});
 const lesson={id,title:'Market expressions',subject:'Mathematics',topic:'Algebra'};
 expect(safeLesson({...lesson,id:'../test'})).toBeNull();
 try{
  await act(async()=>root.render(<MemoryRouter><Reading gaps={[{...lesson,missed:2,topicId:'algebra',subjectId:'math'}]}/></MemoryRouter>));
  expect(el.querySelector('a')?.getAttribute('href')).toBe('/library/'+id);
  await act(async()=>root.render(<MemoryRouter><BrieLesson lesson={lesson}/></MemoryRouter>));
  expect(start).not.toHaveBeenCalled();
  await act(async()=>el.querySelector('button')!.click());
  expect(start).toHaveBeenCalledWith('academic',expect.stringContaining('Market expressions'));
  expect(open).toHaveBeenCalledWith('academic');
 }finally{await act(()=>root.unmount())}
});
it('never falls back to network speech and cancels playback on unmount',async()=>{
 const el=document.createElement('div'),root=createRoot(el);
 const speak=vi.fn(),cancel=vi.fn(),voices=[{lang:'en-US',localService:false}];
 vi.stubGlobal('speechSynthesis',{getVoices:()=>voices,speak,cancel});
 vi.stubGlobal('SpeechSynthesisUtterance',class {});
 try{
  await act(async()=>root.render(<Narrate text="A local lesson."/>));
  await act(()=>{el.querySelector('button')!.click()});
  expect(speak).not.toHaveBeenCalled();
  voices.push({lang:'en-GB',localService:true});
  await act(()=>{el.querySelector('button')!.click()});
  expect(speak.mock.calls[0][0].voice.localService).toBe(true);
 }finally{await act(()=>root.unmount());vi.unstubAllGlobals()}
 expect(cancel).toHaveBeenCalledOnce();
});
it('exports only allowlisted notes as plain text',async()=>{
 const blob=vi.fn(()=> 'blob:local');
 vi.stubGlobal('URL',Object.assign(class extends URL{},{createObjectURL:blob,revokeObjectURL:vi.fn()}));
 vi.useFakeTimers();
 const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
 try{
  saveNotes(['premium-file','constructor']);expect(click).not.toHaveBeenCalled();
  saveNotes(Object.keys(notes));expect(click).toHaveBeenCalledOnce();
  expect(blob.mock.calls[0][0].type).toContain('text/plain');
  expect(blob.mock.calls[0][0].size).toBeLessThan(6000);
  vi.runAllTimers();
 }finally{vi.useRealTimers();click.mockRestore();vi.unstubAllGlobals()}
});
