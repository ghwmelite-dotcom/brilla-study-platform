import { useRef, type PointerEvent } from 'react';
import { circuit, extension, imageDistance, labs, period, rad, refracted, wireResistance, type Lab } from './models';

type Props = {
  lab: Lab;
  values: number[];
  elapsed: number;
  closed: boolean;
  switchPower: () => void;
  change: (i: number, value: number) => void;
};

const gold = '#ffca65';
const mint = '#50f4ce';
const steel = 'url(#bp-steel)';
const brass = 'url(#bp-brass)';
const glass = 'url(#bp-glass)';
const ticks = (n: number) => Array.from({length:n + 1}, (_,i) => i);

function Materials() {
  return <defs>
    <linearGradient id="bp-steel">
      <stop stopColor="#475976"/><stop offset=".3" stopColor="#f4fbff"/>
      <stop offset=".65" stopColor="#a0bacd"/><stop offset="1" stopColor="#334766"/>
    </linearGradient>
    <linearGradient id="bp-brass">
      <stop stopColor="#9a5515"/><stop offset=".24" stopColor="#ffe299"/>
      <stop offset=".64" stopColor="#f9ae43"/><stop offset="1" stopColor="#915216"/>
    </linearGradient>
    <linearGradient id="bp-glass" x2="0.8" y2="1">
      <stop stopColor="#8bdfff" stopOpacity=".65"/><stop offset=".4" stopColor="#428acb" stopOpacity=".22"/>
      <stop offset="1" stopColor="#48e5df" stopOpacity=".45"/>
    </linearGradient>
    <radialGradient id="bp-bob" cx=".32" cy=".22" r=".78">
      <stop stopColor="#fffbd6"/><stop offset=".24" stopColor="#ffdb74"/>
      <stop offset=".72" stopColor="#dd8214"/><stop offset=".93" stopColor="#794219"/>
      <stop offset="1" stopColor="#f3b859"/>
    </radialGradient>
    <filter id="bp-glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
  </defs>;
}

function Support() {
  return <>
    <ellipse cx="148" cy="270" rx="107" ry="10" fill="#020914" opacity=".6"/>
    <rect x="98" y="16" width="13" height="246" rx="5" fill={steel}/>
    <path d="M45 260 L61 249 H165 L187 260 V268 H45Z" fill="#37506b" stroke="#7699ad"/>
    <path d="M47 261H185" stroke="#a3b6cb" strokeWidth="2"/>
    <rect x="80" y="23" width="180" height="9" rx="4" fill={steel}/>
    <rect x="91" y="13" width="27" height="29" rx="6" fill="#586880" stroke="#c3d4e0"/>
    <circle cx="104" cy="27" r="7" fill={steel}/>
    <path d="M100 27H108" stroke="#1e2f45" strokeWidth="2"/>
    <rect x="237" y="18" width="26" height="23" rx="5" fill={brass}/>
  </>;
}

function Pendulum({a,b,t}: {a:number;b:number;t:number}) {
  const length = a * 2;
  const theta = b * Math.cos(2 * Math.PI * t / period(a));
  const reach = length * Math.sin(b * rad);
  const height = length * Math.cos(b * rad);
  return <>
    <Support/>
    <g transform="translate(250 40)">
      <path d="M0 0V224" stroke="#a3b9d5" strokeDasharray="4 5"/>
      <path d={`M${-reach} ${height} A${length} ${length} 0 0 0 ${reach} ${height}`} stroke={mint} strokeWidth="3" fill="none"/>
      {[-b,b].map(v => <path key={v} transform={`rotate(${v})`} d={`M0 0V${length}`} stroke={gold} strokeDasharray="3 4" opacity=".55"/>)}
      <g transform={`rotate(${-theta})`}>
        <path d={`M0 0V${length}`} stroke="#f7edda" strokeWidth="2"/>
        <rect x="-4" y={length-21} width="8" height="10" fill={brass}/>
        <circle cy={length} r="16" fill="url(#bp-bob)" stroke={gold}/>
        <circle data-grab="angle" cy={length} r="34" fill="transparent"/>
      </g>
      <circle r="5" fill={steel}/>
      <path d={`M86 0H102M94 0V${length}M86 ${length}H102`} fill="none" stroke={mint}/>
      <text x="107" y={length/2+6} fill={mint}>{a} cm</text>
      <text x="-116" y="51" fill={gold}>{b}°</text>
    </g>
  </>;
}

function Spring({a,b}: {a:number;b:number}) {
  const dy = extension(a,b) * 900;
  return <>
    <Support/>
    <rect x="299" y="70" width="45" height="176" rx="4" fill="#cbd9e2"/>
    {ticks(32).map(i => <g key={i} transform={`translate(299 ${86+i*4.5})`}>
      <path d={i%4 ? 'M0 0h7':'M0 0h14'} stroke="#1d3246"/>
      {i%4===0 && <text x="17" y="5" fill="#142946" fontSize="15">{i/2}</text>}
    </g>)}
    <text x="307" y="59">cm</text>
    <path d="M187 86H299" stroke="#92bace" strokeDasharray="4 4"/>
    <g className="bp-coils" style={{transform:'scaleY('+(1+dy/46)+')'}}>
      {ticks(9).map(i => <ellipse key={i} cx="250" cy={43+i*4.4} rx="17" ry="3.5" transform={`rotate(4 250 ${43+i*4.4})`} stroke={steel} strokeWidth="2.6" vectorEffect="non-scaling-stroke" fill="none"/>)}
    </g>
    <g className="bp-weight" style={{transform:'translateY('+dy+'px)'}}>
      <path d="M251 84v16q-12 10 -12 -1" fill="none" stroke="#cfdae4" strokeWidth="3"/>
      <path d="M240 83h49v-4l10 7 -10 7v-4h-49Z" fill={mint}/>
      {a>0 && <rect x="222" y="101" width="56" height={16+a*.08} rx="5" fill={brass}/>}
      <text x="209" y="115" textAnchor="end" fill={gold}>{a} g</text>
    </g>
  </>;
}

function Meter({x,y,value}: {x:number;y:number;value:string}) {
  return <g transform={`translate(${x} ${y})`}>
    <rect x="-61" y="-25" width="122" height="50" rx="9" fill="#344759" stroke="#8ba9ba" strokeWidth="2"/>
    <rect x="-52" y="-17" width="104" height="34" rx="5" fill="#061724"/>
    <text y="7" textAnchor="middle" fill={mint} fontSize="21">{value}</text>
  </g>;
}

function Circuit({lab,values:[a,b],closed}: Props) {
  const wire = lab === 'resistance-wire-length';
  const v = closed ? (wire ? 1 : a) : 0;
  const current = v / (wire ? wireResistance(a,b) : b);
  const end = wire ? 150 + a * 2 : 350;
  const path = `M61 124V50H160${closed?'H217':'M217 50'}H434V155H${end}V178H150V155H61V124`;
  return <>
    <path d={path} fill="none" stroke="#070c17" strokeWidth="11" strokeLinejoin="round"/>
    <path d={path} fill="none" stroke="#809bb4" strokeWidth="6" strokeLinejoin="round"/>
    {closed && <path d={path} fill="none" stroke={mint} strokeWidth="5" strokeDasharray="1 22" strokeLinecap="round" className="bp-current" style={{animationDuration:0.24 / Math.sqrt(current)+'s'}}/>}
    <path d={`M150 178V253H${end}V178`} fill="none" stroke="#ff8873" strokeWidth="3"/>
    <Meter x={322} y={50} value={current.toFixed(3)+' A'}/>
    <Meter x={(150+end)/2} y={253} value={v.toFixed(2)+' V'}/>
    <rect x="39" y="76" width="44" height="73" rx="7" fill={steel}/>
    <rect x="39" y="76" width="44" height="20" rx="5" fill={brass}/>
    <text x="61" y="92" fill="#402908" textAnchor="middle">+</text>
    <text x="61" y="126" textAnchor="middle" fill="#132336">{wire?1:a}V</text>
    <g data-grab="switch">
      <rect x="140" y="7" width="99" height="88" fill="transparent"/>
      <path d="M160 50H217" stroke={gold} strokeWidth="7" transform={closed?'':'rotate(-32 160 50)'}/>
      {[160,217].map(x => <circle key={x} cx={x} cy="50" r="8" fill={brass}/>)}
      <text x="189" y="85" textAnchor="middle" fill={closed?mint:gold}>{closed?'CLOSED':'OPEN'}</text>
    </g>
    {wire ? <>
      <path d="M150 178H350" stroke="#889dac" strokeWidth={3+b*9}/>
      <path d={`M150 178H${end}`} stroke={gold} strokeWidth={3+b*9}/>
      {ticks(20).map(i=><path key={i} d={`M${150+10*i} 188v${i%4?5:10}`} stroke="#c8d9e6"/>)}
      <g data-grab="jockey">
        <rect x={end-28} y="105" width="56" height="82" fill="transparent"/>
        <path d={`M${end} 178l-12 -21v-14h24v14Z`} fill={brass}/>
        <text x={end} y="130" textAnchor="middle" fill={gold}>{a} cm</text>
      </g>
    </> : <>
      <rect x="178" y="158" width="144" height="40" rx="13" fill="#f1d3a0" stroke="#b0875e"/>
      {[199,211,287,299].map((x,i)=><path key={x} d={`M${x} 158v40`} stroke={i%2?'#97572b':'#a23628'} strokeWidth="7"/>)}
      <text x="250" y="185" textAnchor="middle" fill="#362613">{b} Ω</text>
    </>}
  </>;
}

function Refraction({a,b}: {a:number;b:number}) {
  const r = refracted(a,b);
  const x = 220 - 94 * Math.sin(a*rad), y = 111 - 94 * Math.cos(a*rad);
  const exit = 220 + 92 * Math.tan(r*rad);
  const path = `M${x} ${y}L220 111 L${exit} 203l${74*Math.sin(a*rad)} ${74*Math.cos(a*rad)}`;
  return <>
    <rect x="45" y="111" width="410" height="92" rx="3" stroke="#89dcff" fill={glass}/>
    <text x="62" y="143">n = {b.toFixed(2)}</text>
    <text x="414" y="95">Air</text>
    <path d={`M220 5V200M${exit} 123V283`} stroke="#c0dde8" strokeDasharray="5 5"/>
    <path d={path} stroke={gold} strokeWidth="9" filter="url(#bp-glow)" fill="none"/>
    <path d={path} stroke="#ffed9e" strokeWidth="3" fill="none"/>
    <circle cx={x} cy={y} r="12" fill={brass} stroke="#fff8bb" strokeWidth="2"/>
    <circle data-grab="source" cx={x} cy={y} r="32" fill="transparent"/>
    <text x="236" y="64" fill={gold}>i = {a}°</text>
    <text x="320" y="167" fill={mint}>r = {r.toFixed(1)}°</text>
  </>;
}

function Lens({u,v}: {u:number;v:number}) {
  const x = 250-5*u, target = imageDistance(u), focus = 250+5*target;
  const screen = 250+5*v, bottom = 130+42*target/u;
  const sharp = Math.abs(target-v) <= .051;
  return <>
    <path d="M10 130H480" stroke="#bacad8" strokeDasharray="5 4"/>
    {[200,300].map(cx => <g key={cx}><circle cx={cx} cy="130" r="4" fill="#fff"/><text x={cx-5} y="154">F</text></g>)}
    <path d="M250 25Q210 130 250 235Q290 130 250 25Z" fill={glass} stroke="#8ae2ff" strokeWidth="2"/>
    <path d={`M${x} 88H250L${focus} ${bottom}Z`} fill="#ffcf5210" stroke={gold} strokeWidth="2"/>
    <path d={`M${x} 130v-42m-9 10 9 -10 9 10`} stroke={gold} strokeWidth="6" fill="none"/>
    <text x={x} y="66" textAnchor="middle" fill={gold}>u</text>
    <circle cx={focus} cy={bottom} r="5" fill="#fff"/>
    <g data-grab="screen" transform={`translate(${screen} 0)`}>
      <rect x="-23" y="34" width="46" height="215" fill="transparent"/>
      <rect x="-16" y="58" width="32" height="180" fill={sharp?'#48cfa94d':'#adc5de2b'} stroke={sharp?mint:'#c1d5ef'} rx="5"/>
      <text y="44" fill={mint} textAnchor="middle">v</text>
      <path d={`M0 130v${42*v/u}m-7 -7 7 7 7 -7`} filter={sharp?undefined:'url(#bp-glow)'} stroke={mint} strokeWidth="5" fill="none"/>
    </g>
    <rect x="12" y="249" width="470" height="10" rx="4" fill={steel}/>
    {ticks(17).map(i=><path key={i} d={`M${25+i*25} 250v6`} stroke="#234"/>)}
  </>;
}

function Beam({v:[a,b,c,d]}: {v:number[]}) {
  const slope = Math.max(-10, Math.min(10, (c*d-a*b)/150));
  return <>
    <path d="M250 110L210 243H290Z" fill={steel}/>
    <rect x="176" y="241" width="148" height="12" rx="6" fill="#496481"/>
    <path d="M16 110H484" stroke="#84a1b9" strokeDasharray="4 6"/>
    <g transform={`rotate(${slope} 250 110)`}>
      <rect x="50" y="98" width="400" height="24" rx="4" fill="#f6d295"/>
      {ticks(100).map(i=><path key={i} d={`M${50+i*4} 98v${i%5?6:13}`} stroke="#472e1c"/>)}
      <circle cx="250" cy="110" r="7" fill="#1a3456" stroke="white"/>
      {[250-b*4,250+d*4].map((x,i)=><g key={i} transform={`translate(${x} 110) rotate(${-slope})`} data-grab={i?'right':'left'}>
        <path d="M0 0V42" stroke="#c4d5e8" strokeWidth="2"/>
        <circle r="6" fill={mint}/><rect x="-19" y="42" width="38" height={10+(i?c:a)*.13} fill={brass} rx="5"/>
        <text y="98" textAnchor="middle" fill={gold}>{i?c:a} g</text>
        <rect x="-21" y="-12" width="42" height="115" fill="transparent"/>
      </g>)}
    </g>
    <text x="250" y="48" textAnchor="middle" fill={mint}>{b} cm ←   pivot   → {d} cm</text>
  </>;
}

export function Apparatus(props: Props) {
  const {lab,values:[a,b],elapsed,change} = props;
  const grab = useRef('');
  function drag(e: PointerEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix || !grab.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const {x,y} = new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    switch(grab.current) {
      case 'angle': change(1, Math.abs(Math.atan2(x-250,y-40))/rad); break;
      case 'source': change(0, Math.atan2(220-x,111-y)/rad); break;
      case 'screen': change(1,Math.abs((x-250)/5-imageDistance(a))<.55?imageDistance(a):(x-250)/5); break;
      case 'jockey': change(0,(x-150)/2); break;
      case 'left': change(1,(250-x)/4); break;
      case 'right': change(3,(x-250)/4); break;
    }
  }
  return <svg className="bp-scene" role="img" aria-label={labs[lab].name+' apparatus'} viewBox="0 0 500 290"
    onPointerDown={e => {
      const handle = (e.target as Element).closest('[data-grab]')?.getAttribute('data-grab');
      if (!handle || !e.isPrimary) return;
      if (handle==='switch') return props.switchPower();
      grab.current = handle;
      e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={drag} onLostPointerCapture={() => {grab.current='';}}>
    <Materials/>
    {lab==='simple-pendulum' && <Pendulum a={a} b={b} t={elapsed}/>}
    {lab==='hookes-law' && <Spring a={a} b={b}/>}
    {circuit(lab) && <Circuit {...props}/>}
    {lab==='refraction-snells-law' && <Refraction a={a} b={b}/>}
    {lab==='lens-formula' && <Lens u={a} v={b}/>}
    {lab==='principle-of-moments' && <Beam v={props.values}/>}
  </svg>;
}
