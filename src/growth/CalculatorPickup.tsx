import { useEffect, useState } from 'react';
import { fetchWithAuth } from '@/lib/api';

const url = (import.meta.env.VITE_API_URL || '/api') + '/subscriptions/calculators';
type Ticket = { id:string; collectedAt:string|null; paidAt:string };
export function CalculatorPickup(){
  const [tickets,setTickets]=useState<Ticket[]>([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetchWithAuth(url,{signal:controller.signal}).then(async response=>{
      if(!response.ok) throw Error();
      const body=await response.json();
      if(body.success && Array.isArray(body.data)) setTickets(body.data);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[]);
  if(failed)return <p role="status">Couldn’t load calculator collection details. Refresh to retry.</p>;
  return <>{tickets.map(ticket=><section key={ticket.id} className="rounded-xl border border-teal-300 bg-teal-50 text-teal-950 p-4 mb-4">
    <h2 className="font-bold">Scientific calculator · {ticket.paidAt.slice(0,10)}</h2>
    {ticket.collectedAt?'Collected in Accra on '+ticket.collectedAt.slice(0,10):<>
      <p><a className="underline font-bold" href="mailto:brillaprepgh@gmail.com?subject=Calculator%20pickup%20in%20Accra">Arrange pickup in Accra</a> before travelling. Show this private code only to staff at collection.</p>
      <code className="break-all select-all">{ticket.id}</code>
    </>}
  </section>)}</>;
}

export function CalculatorDesk(){
  const [id,setId]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function collect(){
    setBusy(true);
    try {
      const response=await fetchWithAuth(url+'/collect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id.trim()})});
      if(response.ok && (await response.json()).success){
        setMessage('Collection recorded. Hand over one calculator.');
        setId('');
      }else setMessage('Collection refused. Check the code and previous collections before releasing stock.');
    } catch { setMessage('Could not confirm collection. Check the student’s pickup status before handing over stock.'); }
    finally {setBusy(false);}
  }
  return <details className="p-4 border rounded-xl">
    <summary className="font-bold cursor-pointer">Accra calculator collection</summary>
    <label className="block my-3">Enter the code shown in the student’s account at pickup.
      <input className="block border rounded-lg p-3 text-slate-900 w-full" autoComplete="off" value={id} disabled={busy} onChange={e=>{setId(e.target.value);setMessage('');}}/>
    </label>
    <button className="bg-teal-800 text-white p-3 rounded-lg disabled:opacity-50" disabled={busy||id.trim().length!==36} onClick={collect}>Confirm collection of one calculator</button>
    <p role="status">{message}</p>
  </details>;
}
