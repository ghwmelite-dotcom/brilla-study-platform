import { useEffect, useRef, useState } from 'react';
import { Activity, ChartLine, Download, Plus, RotateCcw } from 'lucide-react';
import type { Measurement } from '@/types';
import { Apparatus } from './Apparatus';
import { circuit, defaults, extension, fit, imageDistance, labs, period, reading, refracted, type Lab } from './models';
import './physics.css';

type Trial = NonNullable<Measurement['trial']>;
const show = (n: number) => Number(n.toPrecision(4)).toString();

function Results({lab, trials, settings}: {lab: Lab; trials: Trial[]; settings: number[]}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.scrollIntoView?.({block:'nearest'}); },[]);
  const model = labs[lab];
  const [xLabel,yLabel] = model.axes;
  // Changing the material, spring or resistor starts a separate data series.
  const fixed = ['ohms-law','hookes-law','refraction-snells-law','resistance-wire-length'].includes(lab);
  const series = trials.filter(row => !fixed || row.settings[1] === settings[1]);
  const line = fit(series);
  const xmax = Math.max(.0001,...series.map(p=>p.x));
  const ymax = Math.max(.0001,line?.b ?? 0,...series.map(p=>p.y));
  const xPos = (x:number) => 72+300*x/xmax;
  const yPos = (y:number) => 160-125*y/ymax;
  function download() {
    const labels = [...model.controls.map(([name,unit]) => name + (unit?' ('+unit+')':'')),xLabel,yLabel];
    const rows = trials.map(t => [...t.settings,t.x,t.y]);
    const csv = [labels,...rows].map(row=>row.join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'brilla-'+lab+'.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section ref={panel} className="bp-results">
    <div>
      <div className="bp-row"><b>{yLabel} against {xLabel}</b>
        <button disabled={!trials.length} onClick={download}><Download size={15}/> CSV</button>
      </div>
      {series.length>0 && <svg role="img" aria-label={yLabel+' against '+xLabel} viewBox="0 0 414 211">
        {[0,.5,1].map(n=><g key={n}>
          <path d={`M72 ${yPos(n*ymax)} H372 M${xPos(n*xmax)} 35V160`} stroke="#405674"/>
          <text x="65" y={yPos(n*ymax)+5} textAnchor="end">{show(n*ymax)}</text>
          <text x={xPos(n*xmax)} y="181" textAnchor="middle">{show(n*xmax)}</text>
        </g>)}
        <text x="72" y="20">{yLabel}</text><text x="222" y="206" textAnchor="middle">{xLabel}</text>
        {line && <path d={`M72 ${yPos(line.b)} L372 ${yPos(line.m*xmax+line.b)}`} stroke="#57e9c7" strokeWidth="2"/>}
        {series.map(({x,y},i)=><circle key={i} cx={xPos(x)} cy={yPos(y)} r="5" fill="#ffce70"/>)}
      </svg>}
      <p>{line? 'Slope '+show(line.m)+' · '+model.interpret(line.m,line.b) : 'Record at least two different horizontal values to fit a line.'}</p>
      {fixed && <small>Plotting {model.controls[1][0].toLowerCase()} = {settings[1]} {model.controls[1][1]}. CSV includes all settings.</small>}
    </div>
    <div className="bp-table">
      <table>
        <thead><tr><th>Trial</th><th>{xLabel}</th><th>{yLabel}</th></tr></thead>
        <tbody>{trials.map(({x,y,detail},i)=><tr key={i}>
          <td>#{i+1}<small>{detail}</small></td><td>{show(x)}</td><td>{show(y)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

interface Props {
  lab: Lab;
  active: boolean;
  measurements: Measurement[];
  save: (trial: Trial) => void;
}

export function PhysicsBench({lab,active,measurements,save}: Props) {
  const model = labs[lab];
  const [values,setValues] = useState(()=>measurements[measurements.length-1]?.trial?.settings ?? defaults(lab));
  const [a,b] = values;
  const [closed,setClosed] = useState(false);
  const [running,setRunning] = useState(false);
  const [elapsed,setElapsed] = useState(0);
  const [speed,setSpeed] = useState(1);
  const [graph,setGraph] = useState(false);
  const [saved,setSaved] = useState(false);
  const [moving,setMoving] = useState(false);
  const [x,y] = reading(lab,values,closed);
  const pendulum = lab==='simple-pendulum';
  const duration = 20*period(a);
  const done = elapsed >= duration;
  const trials = measurements.flatMap(m=>m.trial?[m.trial]:[]);
  const focused = lab === 'lens-formula' && Math.abs(imageDistance(a)-b)<=.051;

  useEffect(()=>{
    if (!active || !running || done) return;
    let previous = performance.now();
    let frame: number;
    const tick = (now:number) => {
      const dt = Math.min(.1,Math.max(0,(now-previous)/1000));
      previous = now;
      setElapsed(t=>Math.min(duration,t+dt*speed));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[active,running,done,duration,speed]);

  useEffect(()=>{
    if(!moving) return;
    const id = setTimeout(()=>setMoving(false),600);
    return ()=>clearTimeout(id);
  },[values,moving]);

  function change(index:number,value:number) {
    const [,,min,max,step] = model.controls[index];
    const snapped = Math.min(max,Math.max(min,Number((Math.round(value/step)*step).toFixed(2))));
    if(snapped===values[index]) return;
    setValues(old=>old.map((v,i)=>i===index?snapped:v));
    setSaved(false);
    setElapsed(0);
    setRunning(false);
    if(lab==='hookes-law') setMoving(true);
  }
  function reset() {
    setValues(defaults(lab));
    setElapsed(0);
    setRunning(false);
    setSpeed(1);
    setClosed(false);
    setSaved(false);
    if(lab==='hookes-law') setMoving(true);
  }
  const switchPower = ()=> {setClosed(v=>!v);setSaved(false);};
  const balanced = Math.abs(x-y)<1e-8;
  const ready = !moving && (!pendulum || done) && (!circuit(lab) || closed)
    && (lab!=='lens-formula' || focused) && (lab!=='principle-of-moments' || balanced);
  const display: Record<Lab,string[]> = {
    'simple-pendulum': [elapsed.toFixed(2)+' s', (done?20:Math.floor(elapsed/period(a)))+' / 20 swings',done?'T = '+period(a).toFixed(3)+' s':'T = time / 20'],
    'ohms-law': [y.toFixed(2)+' V',x.toFixed(3)+' A',(x*y).toFixed(2)+' W'],
    'hookes-law': [x.toFixed(3)+' N', moving?'Settling…':(extension(a,b)*100).toFixed(2)+' cm','k = '+b+' N/m'],
    'lens-formula': ['u = '+a+' cm','v = '+b.toFixed(1)+' cm',focused?'In focus':b>imageDistance(a)?'Move left':'Move right'],
    'principle-of-moments': [x.toFixed(4)+' N·m',y.toFixed(4)+' N·m',balanced?'Balanced':x>y?'Left heavy':'Right heavy'],
    'refraction-snells-law': ['i = '+a+'°','r = '+refracted(a,b).toFixed(2)+'°','n = '+b.toFixed(2)],
    'resistance-wire-length': [closed?'1.00 V':'0.00 V',closed?(1/y).toFixed(3)+' A':'0.000 A',closed?show(y)+' Ω':'Open'],
  };
  const status = display[lab];
  function record() {
    if(!ready || saved) return;
    const detail = values.map((v,i)=>v+model.controls[i][1]).join(' · ')+' / '+status.join(' · ');
    save({x,y,settings:values,detail});
    setSaved(true);
  }
  return <div className="bp-kit" hidden={!active}>
    <div className="bp-rig">
      <div className="bp-stage">
        <div className="bp-row bp-title"><span><Activity size={17}/>{model.name}</span><code>{model.formula}</code></div>
        <Apparatus lab={lab} values={values} elapsed={elapsed} change={change} closed={closed} switchPower={switchPower}/>
        <div className="bp-readings">{status.map((item,i)=><span key={i}>{item}</span>)}</div>
      </div>
      <div className="bp-controls">
        <div className="bp-row"><strong>Controls</strong><button onClick={reset}><RotateCcw size={14}/> Reset</button></div>
        {model.controls.map(([name,unit,min,max,step],i)=><label key={name}>
          <span className="bp-row">{name}<b>{values[i]} {unit}</b></span>
          <input aria-label={name} aria-valuetext={values[i]+' '+unit} type="range" min={min} max={max} step={step} value={values[i]} onChange={e=>change(i,e.target.valueAsNumber)}/>
        </label>)}
        {pendulum && <div className="bp-row">
          <button className="bp-action" onClick={()=>{
            if(done){setElapsed(0);setSaved(false);}
            setRunning(done || !running);
          }}>{done?'Repeat trial':running?'Pause swing':elapsed?'Resume swing':'Release bob'}</button>
          <button aria-label="Toggle simulation speed" onClick={()=>setSpeed(speed===1?4:1)}>{speed}×</button>
        </div>}
        {circuit(lab) && <button className="bp-action" onClick={switchPower}>{closed?'Open switch':'Close switch'}</button>}
        <button className="bp-save" disabled={!ready || saved} onClick={record}>
          <Plus size={16}/>{saved?'Recorded':'Record reading'}
        </button>
        <button aria-expanded={graph} onClick={()=>setGraph(!graph)}><ChartLine size={16}/> {graph?'Hide':'Show'} graph · {trials.length}</button>
        <span className="sr-only" role="status">{saved?'Reading recorded. '+trials.length+' trials.':''}</span>
      </div>
    </div>
    {graph && <Results lab={lab} settings={values} trials={trials}/>}
  </div>;
}
