import { useEffect,useState } from 'react';
import { api } from '@/lib/api';

const enabled=import.meta.env.VITE_SPONSOR_CHECKOUT_ENABLED==='true';
export function AskParent({plan}:{plan:string}){
  const [url,set]=useState('');
  const [busy,lock]=useState(false);
  const [error,warn]=useState('');
  if(!enabled||!['tier_student_monthly','tier_student_yearly'].includes(plan))return null;
  async function create(){
    lock(true);warn('');
    try{
      const r=await api.post<{token:string}>('/payments/sponsor/create',{plan});
      if(r.success&&r.data)set(location.origin+'/sponsor#'+r.data.token);
      else warn(r.error||'Link unavailable.');
    }catch{warn('Please try again.')}
    finally{lock(false)}
  }
  return <div className="mt-3 text-center text-sm">
    <button className="py-3 text-primary font-semibold" disabled={busy} onClick={create}>{busy?'Creating link…':url?'Replace link':'Ask a parent to pay'}</button>
    {url&&<>
      <p>Private, single-use link · expires in 24 hours. Replacing it cancels the previous link for this plan.</p>
      <input aria-label="Private payment link" className="w-full border rounded-lg p-3 my-2" readOnly value={url} onFocus={e=>e.target.select()}/>
      <a className="inline-block py-3 underline text-primary" target="_blank" rel="noreferrer" href={'https://wa.me/?text='+encodeURIComponent('Could you pay once for my BrillaPrep student plan? Please confirm with me before paying. '+url)}>Share via WhatsApp</a>
    </>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}

type Offer={name:string;cycle:string;pesewas:number};
async function request<T>(path:string,body:object):Promise<T>{
  const response=await fetch((import.meta.env.VITE_API_URL||'/api')+'/payments/sponsor/'+path,{
    method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  const result=await response.json();
  if(!response.ok||!result.success)throw Error(result.error||'Link unavailable');
  return result.data;
}

export default function Sponsor(){
  return <SponsorCheckout/>;
}

export function SponsorCheckout({reportToken}:{reportToken?:string}){
  const [token]=useState(()=>reportToken??location.hash.slice(1));
  const family=!!reportToken;
  const returned=!family&&new URLSearchParams(location.search).has('return');
  const [offer,set]=useState<Offer>();
  const [error,warn]=useState('');
  const [busy,lock]=useState(false);
  useEffect(()=>{
    if(!enabled||returned)return;
    if(token&&!family)history.replaceState(history.state,'','/sponsor');
    void request<Offer>('preview',{token,family}).then(set).catch(e=>warn(e.message));
  },[token,returned,family]);
  const Wrapper=family?'div':'main';
  return <Wrapper className={family?'text-neutral-900':'min-h-screen bg-primary-50 px-4 py-16 text-neutral-900'}>
    <section className="max-w-md mx-auto bg-white p-7 rounded-2xl shadow-sm space-y-5">
      {family?<h2 className="text-xl font-bold font-display">Sponsor this student</h2>:<h1 className="text-2xl font-bold font-display">BrillaPrep · Student sponsorship</h1>}
      {!enabled?<p>Sponsorship is currently unavailable.</p>:returned?<p>Back from Paystack. This page does not confirm payment. The student can check their plan after verification. If charged, do not pay again.</p>:offer?
        <form className="space-y-5" onSubmit={async e=>{
          e.preventDefault();
          if(busy)return;
          const email=new FormData(e.currentTarget).get('email');
          lock(true);warn('');
          try{
            const {url}=await request<{url:string}>('pay',{token,email,pesewas:offer.pesewas,family});
            location.assign(url);
          }catch(err){warn(err instanceof Error?err.message:'Unable to continue');lock(false)}
        }}>
          <h2 className="font-semibold">{offer.name} · {offer.cycle}</h2>
          <p>One payment for the student who created this link. Confirm the sender before paying. No automatic renewal or parent account.</p>
          <label className="block">Your receipt email<input className="block w-full border rounded-xl p-3 mt-2" name="email" type="email" maxLength={254} required/></label>
          <button disabled={busy} className="bg-primary text-white font-semibold rounded-xl p-4 w-full">{busy?'Opening Paystack…':'Pay GHS '+(offer.pesewas/100).toFixed(2)+' once'}</button>
          <p>Choose Mobile Money or card on Paystack.</p>
        </form>:!error&&<p>Checking link…</p>}
      {error&&<p role="alert">{error}</p>}
    </section>
  </Wrapper>;
}
