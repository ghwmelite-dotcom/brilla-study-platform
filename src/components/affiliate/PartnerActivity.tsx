import { useState } from 'react'
import type { AffiliateDashboard } from '@/types'

const fields = [
  ['clicks','Tracked clicks','Repeat clicks from the same IP within one hour count once.'],
  ['signups','Sign-ups','New accounts attributed to your link or code. Free sign-ups earn no commission.'],
  ['payments','First payments','First qualifying, settled subscription payments, excluding refunds. This includes people who signed up earlier.'],
  ['pesewas','Commission','Approved or paid commission by approval date. Pending amounts and refunds are excluded.']
] as const
type Key = typeof fields[number][0]
const dayLabel = (day:string) => new Date(day).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
const format = (n:number,key:Key) => key==='pesewas'?'GH₵'+(n/100).toFixed(2):n.toLocaleString('en-GH')

export function PartnerActivity({days}:{days:NonNullable<AffiliateDashboard['activity']>}) {
  const [metric,setMetric]=useState<Key>('payments')
  const [selected,select]=useState(13)
  const field=fields.find(f=>f[0]===metric)!
  if(days.length!==14) return <p role="status">Daily activity is unavailable. Refresh to try again.</p>
  const max=Math.max(1,...days.map(day=>day[metric]))
  const current=days[selected]
  return <section aria-label="Partner activity" className="rounded-2xl bg-white border border-neutral-200 p-4 sm:p-6 mb-8">
    <div className="flex flex-wrap justify-between items-baseline gap-2 mb-4">
      <h2 className="font-bold text-xl">Last 14 days</h2>
      <span className="text-sm text-neutral-600">{dayLabel(days[0].day)} – {dayLabel(days[13].day)} · Accra</span>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {fields.map(([key,label])=><button key={key} type="button" aria-pressed={metric===key} onClick={()=>setMetric(key)}
        className={'text-left rounded-xl border p-3 break-words focus-visible:ring-2 '+(metric===key?'bg-emerald-900 text-white border-emerald-900':'bg-neutral-50 text-neutral-800 border-neutral-200 hover:border-emerald-700')}>
        <span className="text-sm block">{label}</span>
        <strong className="tabular-nums text-lg">{format(days.reduce((n,d)=>n+d[key],0),key)}</strong>
      </button>)}
    </div>
    <p className="text-sm my-4 text-neutral-700">{field[2]}</p>
    <div role="group" aria-label={field[1]+' by day'} className="flex gap-1 sm:gap-2 overflow-x-auto pb-2">
      {days.map((d,i)=><button type="button" key={d.day} onClick={()=>select(i)} aria-pressed={i===selected}
        aria-label={dayLabel(d.day)+' · '+field[1]+' '+format(d[metric],metric)}
        className="min-w-11 md:min-w-0 flex-1 p-1 rounded-lg hover:bg-emerald-50 focus-visible:ring-inset focus-visible:ring-2">
        <span className="h-24 flex items-end bg-neutral-100 rounded">
          <span className={'w-full rounded '+(i===selected?'bg-amber-500':'bg-emerald-700')} style={{height:(d[metric]/max*100)+'%'}}/>
        </span>
        <span className={'block mt-1 text-sm '+(selected===i?'font-bold underline':'text-neutral-600')}>{d.day.slice(8)}</span>
      </button>)}
    </div>
    <p className="text-sm mt-2" aria-live="polite">{dayLabel(current.day)} · {field[1]} <strong>{format(current[metric],metric)}</strong></p>
    <details className="mt-2">
      <summary className="cursor-pointer py-3 font-semibold text-emerald-900">View daily breakdown</summary>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm tabular-nums">
          <thead><tr><th className="text-left">Date</th>{fields.map(([k,label])=><th className="p-2" key={k}>{label}</th>)}</tr></thead>
          <tbody>{days.slice().reverse().map(day=><tr key={day.day} className="border-t">
            <th scope="row" className="text-left whitespace-nowrap">{dayLabel(day.day)}</th>
            {fields.map(([k])=><td className="p-2" key={k}>{format(day[k],k)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </details>
  </section>
}
