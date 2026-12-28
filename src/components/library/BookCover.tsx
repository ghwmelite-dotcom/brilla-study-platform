import type {LibraryResource} from '@/types';

const jackets = ['bg-slate-900','bg-emerald-900','bg-indigo-950','bg-rose-950'];
export function BookCover({resource:r}:{resource:LibraryResource}){
  const key = r.id+' '+r.subject?.name;
  const seed = Array.from(r.id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
  const subject = /math/i.test(key)?0:/science/i.test(key)?1:/english/i.test(key)?2:/social/i.test(key)?3:seed%4;
  const exam = r.id.startsWith('bp12-bece')?'BECE':r.id.startsWith('bp12-wassce')?'WASSCE':'BrillaPrep';
  return <div aria-hidden="true" className={'absolute inset-0 overflow-hidden text-white '+jackets[(seed+subject)%4]} style={{containerType:'inline-size'}}>
    <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 0V180M10 0V180" opacity=".35"/>
      <g transform={`translate(267 83) rotate(${seed%31-15})`}>
        <circle r="57" fill="currentColor" opacity=".13"/>
        {subject===0?<><path d="M-44 30 9-43 40 30Z M9-43V30H-44L26-4Z"/><circle r="42"/></>:
         subject===1?<>{[0,60,120].map(d=><ellipse key={d} rx="48" ry="18" transform={`rotate(${d})`}/>)}<circle r="7" fill="currentColor"/></>:
         subject===2?<path d="M0 30Q-20 14-44 22V-30Q-20-38 0-23Q20-38 44-30V22Q20 14 0 30V-23M-36-19L-9-14M-36-8L-9-3M-36 3L-9 8M9-14L36-19M9-3L36-8"/>:
         <><circle r="43"/><ellipse rx="21" ry="43"/><path d="M-43 0H43M0-43V43M-37-21Q0-10 37-21M-37 21Q0 10 37 21"/></>}
      </g>
      {Array.from({length:20},(_,i)=><path key={i} transform={`translate(${i*16} 174)`} d="M0 0 8-5 16 0 8 5Z" fill={(i+seed)%3?'none':'currentColor'}/>)}
    </svg>
    <div className="absolute left-[7%] top-[32%] w-[56%]">
      <div className="truncate font-semibold text-amber-200" style={{fontSize:'4cqw'}}>{exam} · {r.subject?.name||r.resourceType}</div>
      <div className="mt-1 line-clamp-3 break-words font-display font-bold leading-tight" style={{fontSize:'6cqw'}}>{r.title}</div>
    </div>
  </div>;
}
