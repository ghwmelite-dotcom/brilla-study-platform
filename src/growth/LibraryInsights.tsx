import {useEffect,useState} from 'react';
import {api} from '@/lib/api';

const labels={previews:'Samples',plans:'Plan clicks',paid:'First buyers',readers:'Readers',answers:'Answers opened',practice:'Practice clicks',brie:'Brie clicks'};
type Row=Record<keyof typeof labels,number>&{id:string|null;title:string|null};
const columns=Object.keys(labels) as (keyof typeof labels)[];

export function LibraryInsights({refresh}:{refresh:boolean}){
  const [rows,set]=useState<Row[]|null>();
  useEffect(()=>{
    let active=true;
    if(!refresh)void api.get<Row[]>('/admin/growth/library-insights').then(r=>{
      if(active)set(r.success&&Array.isArray(r.data)?r.data:null);
    }).catch(()=>{if(active)set(null)});
    return ()=>{active=false};
  },[refresh]);
  const total=rows?.[0];
  return <section className="border-t border-admin-border pt-5 space-y-3">
    <h3 className="text-lg font-semibold">Library · last 30 days</h3>
    {!total?<p role="status">{rows===null?'Library report unavailable. Try Refresh.':rows?'No library activity yet.':'Loading library activity…'}</p>:<>
      <p>{total.previews} students sampled premium lessons · {total.plans} explored plans · {total.paid} first buyers</p>
      <p className="text-sm text-admin-text-secondary">Unique students per action. First qualifying purchases are credited to the last preview-to-plans click within seven days. Recent samples still have time to convert. Clicks do not confirm completed activities.</p>
      <div className="overflow-auto max-h-96" tabIndex={0} role="region" aria-label="Originals performance">
        <table className="text-sm text-right w-full">
          <thead className="sticky top-0 bg-admin-bg-secondary"><tr><th className="text-left min-w-56">Original</th>{columns.map(k=><th key={k} className="px-3 py-2">{labels[k]}</th>)}<th>Sample to paid</th></tr></thead>
          <tbody>{rows?.map(r=><tr key={r.id??'all'} className="border-t border-admin-border">
            <th scope="row" className="py-3 text-left">{r.title??'All Originals'}</th>
            {columns.map(k=><td key={k} className="px-3">{r[k]}</td>)}
            <td>{r.previews?(100*r.paid/r.previews).toFixed(1)+'%':'—'}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
  </section>;
}
