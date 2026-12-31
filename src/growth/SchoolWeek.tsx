import {useState} from 'react';
import {Link} from 'react-router-dom';
import {warsDay} from '../../shared/wars';
import {ghToday} from '../../shared/calendar';
import {api} from '@/lib/api';
import {SubjectLinks} from './Challenge';

export function SchoolWeek({exam}:{exam:string}){
  const [table,set]=useState<{school:string;points:number}[]>();
  const [error,warn]=useState(false);
  async function load(){
    warn(false);
    try{
      const r=await api.get<typeof table>('/growth/school-week');
      if(!Array.isArray(r.data))throw Error();
      set(r.data);
    }catch{warn(true)}
  }
  return <div className="mt-4 border-t border-emerald-700">
    {!!warsDay(ghToday())&&<Link className="block py-3 font-bold underline" to="/school-wars">Brilla School Wars · View standings</Link>}
    <SubjectLinks exam={exam.toUpperCase()}/>
    <details onToggle={e=>{if(e.currentTarget.open&&!table)void load()}}>
      <summary className="cursor-pointer py-3 font-semibold">This week's school challenge</summary>
      <p>Complete five practice questions in finished sessions for one school point per day, Monday to Sunday. Free public quizzes don’t count. Top ten schools with five or more participating students.</p>
      {error?<button className="py-3 underline" onClick={load}>Retry school standings</button>:!table?<p>Loading…</p>:table.length?
        <ol className="list-inside list-decimal">{table.map((r,i)=><li key={i} className="border-t border-emerald-700 py-3">{r.school} · {r.points} points</li>)}</ol>:
        <p className="py-3">No schools have qualified yet this week.</p>}
    </details>
  </div>;
}
