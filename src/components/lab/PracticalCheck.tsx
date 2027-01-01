import { useState } from 'react';
import { practicals } from '../../../shared/practicals';
import './practicalCheck.css';

type Evidence = { measurements:{label?:string|null;value:number;unit:string}[]; observations:{text:string}[] };
const examples=practicals.slice(0,2).flatMap(subject=>subject.examples);
export function PracticalCheck({slug,measurements,observations}:Evidence & {slug:string}){
  const [choice,select]=useState<number>();
  const [pin,setPin]=useState<{m:number;o:number}>();
  const example=examples.find(e=>e[0]===slug);
  if(!example)return null;
  const [,title,question,options,answer,why,task]=example;
  function sample(m:number,o:number){
    const reading=measurements[m-1];
    const note=observations[o-1];
    return <div className="p-3 bg-white/10 rounded-xl break-words">
      {reading && <p>{reading.label} <strong>{Number(reading.value.toPrecision(5))} {reading.unit}</strong></p>}
      {note && <p>{note.text}</p>}
    </div>;
  }
  const m=measurements.length,o=observations.length;
  return <details className="mx-3 mt-3 rounded-xl bg-gradient-to-r from-slate-900 to-teal-950 text-white text-sm p-4">
    <summary className="cursor-pointer font-semibold text-teal-200">{title} · Make a prediction and compare results</summary>
    <div className="grid lg:grid-cols-2 gap-5 mt-4">
      <div><p className="text-xs text-amber-200 mb-2 font-bold">PRACTICE · UNGRADED</p>
        <p>{question}</p>
        <div className="flex flex-wrap gap-2 my-3">{options.map((text,i)=><button key={text} type="button" aria-pressed={choice===i}
          className="px-3 py-2 min-h-11 rounded-lg border border-teal-300 aria-pressed:bg-teal-200 aria-pressed:text-slate-950" onClick={()=>select(i)}>{text}</button>)}</div>
        <p aria-live="polite">{choice!==undefined && (choice===answer?'Correct. '+why:'Try again. '+why)}</p>
      </div>
      <div className="space-y-2">
        <p className="font-bold text-teal-200">Try it on the bench</p><p>{task}</p>
        {pin && <><strong>Pinned readings</strong>{sample(pin.m,pin.o)}</>}
        {m+o>0 ? <>
          <strong>Latest recorded evidence</strong>{sample(m,o)}
          <button className="min-h-11 text-teal-200 underline" type="button" onClick={()=>setPin(pin?undefined:{m,o})}>{pin?'Clear comparison':'Pin for comparison'}</button>
        </>:<p className="text-slate-300">Record a reading or observation below, then pin it here to compare with your next result.</p>}
      </div>
    </div>
  </details>;
}
