import {displayDate,timing} from '../../shared/calendar';
import {useCalendar} from './useCalendar';

export function DateLine({exam,subject,year,month,choose}:{exam:string;subject:string;year?:number|null;month?:number|null;choose?:(date:string)=>void}){
 const {schedules,today,status}=useCalendar();
 const schedule=schedules.find(s=>s.exam===exam);
 if(!schedule||year&&year!==2027)return null;
 const t=timing(schedule,today,[subject]);
 const differs=month&&month!==Number(t.date.slice(5,7));
 return <div className="my-2 text-sm">
 <a className="underline" href={schedule.source} target="_blank" rel="noreferrer">
 {t.next?t.next.title:'School exam window'} · {displayDate(t.date)}</a>
 {!schedule.confirmed?' (provisional)':''} · {status==='offline'?'Offline estimate · ':''}{t.label}
 {differs&&!t.next?' · Your selected month differs from the start of the exam window.':''}
 {choose&&!t.finished&&t.days>=0&&<button type="button" className="block min-h-12 font-semibold underline" onClick={()=>choose(t.date)}>Use this date</button>}
 </div>
}
