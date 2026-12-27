import {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {track} from './Visit';

const reasons={
 paper:'This paper requires Premium. You can still practise for free.',
 essay:'AI grading is unavailable on your current allowance. Save your draft for self-review for free.',
 limit:'You’ve used today’s free questions. Come back tomorrow, or choose Premium for unlimited practice.',
 elective:'This subject needs Premium. You can still practise core subjects for free.',
 plan:'Your plan stays free. Premium lets Brie refresh the coaching note on demand.'
};
export type Reason=keyof typeof reasons;
export function UpgradeChoice({reason,onFree}:{reason:Reason;onFree?:()=>void}){
 useEffect(()=>{void track(reason)},[reason]);
 return <aside className="my-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-left text-emerald-950" aria-label="Practice options">
  <p>{reasons[reason]}</p>
  <div className="mt-3 flex flex-wrap gap-2">
   <Link className="inline-flex min-h-12 items-center rounded-xl bg-emerald-800 px-4 font-semibold text-white" to="/pricing" onClick={()=>void track('pricing')}>View plans</Link>
   {onFree ? <button type="button" className="min-h-12 px-3 underline" onClick={onFree}>Save for self-review</button> :
    <Link className="inline-flex min-h-12 items-center px-3 underline" to={reason==='elective'||reason==='paper'?'/practice':'/dashboard'}>Continue free</Link>}
  </div>
 </aside>;
}
