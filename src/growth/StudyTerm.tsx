import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, ArrowRight, Minus, Plus, X } from 'lucide-react';
import { giftMinimum, priceFor, studentRates } from '../../shared/studentTerms';
import './studyTerm.css';

function Calculator({months,total}:{months:number;total:number}) {
  const uid = useId().replace(/:/g,'');
  const paint = (name:string)=>'url(#'+uid+name+')';
  const keys = ['sin','cos','tan','log','ln','x²','√','π','(',')','7','8','9','÷','AC','4','5','6','×','M+','1','2','3','−','%','0','.','±','+','='];
  return <svg viewBox="0 0 440 334" className="term-art" role="img" aria-label="Illustration of a foldable scientific calculator with a stylus and reusable writing pad">
    <defs>
      {([['body','#717a84','#222932'],['screen','#dfe5cf','#a9baa5'],['key','#555f68','#1e252e'],['pad','#233735','#0c171a']] as const).map(([name,a,b])=>
        <linearGradient key={name} id={uid+name} x2="0.8" y2="1"><stop stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient>)}
    </defs>
    <g transform="translate(18 20) rotate(-5 196 144)">
      <rect width="196" height="285" rx="15" fill={paint('body')} stroke="#87939e" strokeWidth="2"/>
      <rect x="12" y="14" width="172" height="44" rx="6" fill={paint('screen')} stroke="#141c25" strokeWidth="4"/>
      <text x="21" y="30" fill="#374337" fontSize="9">DEG</text>
      <text x="176" y="48" textAnchor="end" fontFamily="monospace" fontSize="26" fill="#172622">{total.toFixed(2)}</text>
      <rect x="16" y="67" width="72" height="16" fill="#2f2421" rx="2"/>
      <path d="M34 67v16m18-16v16m18-16v16" stroke="#825f4c"/>
      <text x="180" y="79" fontSize="10" letterSpacing="1" fill="white" textAnchor="end">SCIENTIFIC</text>
      {keys.map((key,i)=><g key={key} transform={'translate('+(13+i%5*35)+' '+(94+Math.floor(i/5)*30)+')'}>
        <rect y="2" width="30" height="24" fill="#10151b" rx="5"/>
        <rect width="30" height="23" fill={i===29?'#f7ba48':paint('key')} rx="5" stroke="#77838b" strokeWidth=".6"/>
        <text x="15" y="16" fontSize={i<10?11:13} textAnchor="middle" fill={i===29?'black':'white'}>{key}</text>
      </g>)}
      <g className="term-fold">
        <rect x="198" width="194" height="285" rx="15" fill={paint('body')} stroke="#899199" strokeWidth="2"/>
        <rect x="210" y="13" width="170" height="238" rx="9" fill={paint('pad')} stroke="#131919" strokeWidth="4"/>
        <g fill="#87ead0" fontFamily="cursive" transform="rotate(-4 290 120)">
          <text x="232" y="55" fontSize="22">V = I × R</text>
          <path className="term-trace" d="M234 80v76h111M238 151l90-64m-7 23v46m-87-46h87" stroke="currentColor" color="#87ead0" strokeWidth="2" fill="none"/>
          <text x="227" y="76">V</text><text x="348" y="159">I</text>
          <text x="225" y="199" fontSize="18">{months} {months===1?'month':'months'}</text>
          <text x="225" y="226" fontSize="21">GH₵{total}</text>
        </g>
        <circle cx="295" cy="268" r="10" stroke="#101419" fill={paint('key')}/>
        <path d="M378 88l9 23v190q-8 9-16 0V111Z" fill={paint('body')} stroke="#0c141b" strokeWidth="2" transform="rotate(9 378 88)"/>
      </g>
      {[20,234].map(y=><rect key={y} x="189" y={y} width="16" height="31" rx="4" fill={paint('key')}/>)}
    </g>
  </svg>;
}

type Props = {
  start?: number; rates?: typeof studentRates; busy?: boolean; ready?: boolean;
  signedIn?: boolean; onSelect?: (months:number,total:number)=>void;
};
export function StudyTerm({ start=5, rates=studentRates, busy, ready=true, signedIn, onSelect }:Props) {
  const [months,choose]=useState(start);
  const total=priceFor(months,rates);
  const eligible=months>=giftMinimum;
  const alternative=total-rates.annual;
  const label=months+(months===1?' month':' months');
  return <section id="study-term" className="term-wrap" aria-label="Build a student plan">
    <div>
      <div className="flex gap-2 items-center font-bold text-amber-300 text-sm"><Gift size={19}/> STUDENT OFFER · ACCRA PICKUP</div>
      <h2 className="text-3xl sm:text-4xl font-bold tracking-tight my-4">Choose your months.<br/><span className="text-teal-200">Get a free calculator at 5+.</span></h2>
      <p>Prepay five months or more in one purchase and get a 2-in-1 foldable scientific calculator with an erasable LCD writing pad.</p>
      <Calculator months={months} total={total}/>
    </div>
    <div className="term-box">
      <div className="text-sm font-semibold text-slate-600">Student access · One payment</div>
      <div className="flex items-center justify-between my-3">
        <button type="button" aria-label="One less month" disabled={busy||months===1} onClick={()=>choose(months-1)}><Minus/></button>
        <strong className="text-2xl">{label}</strong>
        <button type="button" aria-label="One more month" disabled={busy||months===12} onClick={()=>choose(months+1)}><Plus/></button>
      </div>
      <input type="range" aria-label="Subscription months" aria-valuetext={label} className="w-full h-10 accent-teal-700 cursor-pointer" min="1" max="12" step="1" disabled={busy} value={months} onChange={e=>choose(e.currentTarget.valueAsNumber)}/>
      <div className="flex justify-between gap-1">{[1,3,5,6,9,12].map(n=><button type="button" key={n} aria-label={n+(n===1?' month':' months')} disabled={busy} aria-pressed={months===n} onClick={()=>choose(n)}>{n}</button>)}</div>
      <div aria-live="polite" aria-atomic="true">
        <p className="mt-5 text-slate-600">{months===12?'Annual plan · Save GH₵'+(rates.monthly*12-total):'GH₵'+rates.monthly+' × '+label}</p>
        <strong className="block text-4xl tracking-tight mb-3">GH₵{total}</strong>
        <p className="bg-teal-50 text-teal-900 rounded-xl p-3 text-sm font-semibold">{eligible?'One free calculator included · Pick up in Accra':'No gift at '+label+'. Choose 5+ months for the free calculator.'}</p>
      </div>
      {alternative>0 && <button disabled={busy} type="button" className="mt-2 text-sm w-full" onClick={()=>choose(12)}>Save GH₵{alternative} with 12 months</button>}
      {onSelect ? <button className="term-go" type="button" disabled={busy||!ready} onClick={()=>onSelect(months,total)}>
        {busy?'Opening checkout…':!ready?'Offer checkout unavailable':signedIn?'Continue to Paystack':'Sign in to continue'} <ArrowRight size={18}/>
      </button> : <Link className="term-go" to={'/pricing?months='+months}>Review {label} <ArrowRight size={18}/></Link>}
      <p className="text-center text-xs leading-relaxed text-slate-600 mt-3">{onSelect && !ready ? 'Please wait for offer checkout before buying for the gift.' : 'Renew manually after expiry. Any trial discount applies at checkout.'}</p>
    </div>
  </section>;
}

const welcomeKey='brilla:calculator-welcome:v1';

// A non-modal card leaves keyboard focus, scrolling and the study previews alone.
export function CalculatorWelcome({blocked}:{blocked:boolean}) {
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    if(blocked){setVisible(false);return;}
    let timer:number|undefined;
    function schedule(){
      window.clearTimeout(timer);
      if(document.visibilityState==='hidden')return;
      timer=window.setTimeout(()=>{
        if(location.hash || document.querySelector('dialog[open],input:focus,textarea:focus,select:focus'))return;
        try {
          if(localStorage.getItem(welcomeKey))return;
          localStorage.setItem(welcomeKey,'shown');
          setVisible(true);
        } catch { /* Skip the popup when we cannot remember dismissal. */ }
      },6500);
    }
    schedule();
    document.addEventListener('visibilitychange',schedule);
    return ()=>{
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',schedule);
    };
  },[blocked]);

  useEffect(()=>{
    if(!visible)return;
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setVisible(false);};
    document.addEventListener('keydown',close);
    return ()=>document.removeEventListener('keydown',close);
  },[visible]);

  if(!visible || blocked)return null;
  const total=priceFor(giftMinimum);
  return <aside aria-labelledby="welcome-gift-title" className="welcome-gift">
    <button type="button" className="gift-close" aria-label="Dismiss calculator offer" onClick={()=>setVisible(false)}><X size={18}/></button>
    <div className="gift-caption"><Gift size={15} aria-hidden="true"/> Student offer</div>
    <div className="gift-body">
      <div aria-hidden="true"><Calculator months={giftMinimum} total={total}/></div>
      <div>
        <h2 id="welcome-gift-title">A free calculator <span>with 5+ months</span></h2>
        <p>Prepay in one purchase. Get a foldable scientific calculator with an erasable LCD pad.</p>
      </div>
    </div>
    <div className="gift-actions">
      <span>Pick up in Accra</span>
      <Link to={'/pricing?months='+giftMinimum}>See 5 months · GH₵{total} <ArrowRight size={16} aria-hidden="true"/></Link>
    </div>
  </aside>;
}
