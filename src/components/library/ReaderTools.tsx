import {useEffect,useRef,useState} from 'react';
import {noteFor,notes,saveNotes} from './notes';
export function Narrate({text}:{text:string}){
 const [playing,set]=useState(false);
 const [error,warn]=useState(false);
 const current=useRef<SpeechSynthesisUtterance|undefined>(undefined);
 function stop(){
  if(current.current){
   current.current=undefined;
   window.speechSynthesis.cancel();
  }
 }
 useEffect(()=>()=>stop(),[]);
 function play(){
  if(playing){stop();set(false);return}
  const engine=window.speechSynthesis;
  const voice=engine?.getVoices().find(v=>v.localService&&/^en(-|$)/i.test(v.lang));
  if(!voice||engine.speaking||engine.pending||!window.SpeechSynthesisUtterance)return warn(true);
  const chunks=text.split(/(?<=[.!?])\s+/);
  function next(){
   const line=chunks.shift();
   if(!line){current.current=undefined;set(false);return}
   const utterance=new SpeechSynthesisUtterance(line);
   current.current=utterance;
   utterance.voice=voice!;
   utterance.lang=voice!.lang;
   utterance.rate=0.92;
   utterance.onend=()=>{if(current.current===utterance)next()};
   utterance.onerror=()=>{if(current.current===utterance){current.current=undefined;warn(true);set(false)}};
   try{engine.speak(utterance)}catch{current.current=undefined;warn(true);set(false)}
  }
  warn(false);set(true);next();
 }
 return <><button className="min-h-12 py-2 font-semibold text-emerald-800 underline" onClick={play}>{playing?'Stop reading':'Read aloud on device'}</button>
 {error&&<p role="status">Local speech unavailable. Check for an installed English voice or try again after other audio stops.</p>}</>;
}
export function RevisionNotes({topic}:{topic?:string}){
 const [choice,choose]=useState(Object.keys(notes)[0]);
 const title=topic??choice;
 const text=noteFor(title);
 const [open,show]=useState(false);
 if(!text)return null;
 return <details onToggle={e=>show(e.currentTarget.open)} className="rounded-xl border border-emerald-700 bg-white px-4 text-slate-900">
 <summary className="cursor-pointer py-3 font-semibold">{topic?'Quick note: '+title:'Offline revision notes and audio'}</summary>
 {open&&<NoteBody key={title} text={text} title={title} all={!topic} choose={choose}/>}
 </details>;
}
function NoteBody({title,text,all,choose}:{title:string;text:string;all:boolean;choose:(s:string)=>void}){
 return <div className="space-y-2 pb-3">
 {all&&<select className="min-h-12 w-full rounded-lg border bg-white px-2" aria-label="Revision note" value={title} onChange={e=>choose(e.target.value)}>{Object.keys(notes).map(t=><option key={t}>{t}</option>)}</select>}
 <p>{text}</p>
 <div className="flex flex-wrap gap-x-5"><Narrate text={text}/>
 <button className="min-h-12 font-semibold text-emerald-800 underline" onClick={()=>saveNotes(all?Object.keys(notes):[title])}>{all?'Save all notes offline':'Save note offline'}</button></div>
 <p className="text-sm">Open the text file in Downloads without internet. Notes are separate from protected Originals.</p></div>;
}
