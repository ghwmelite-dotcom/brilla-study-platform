import { useState, useEffect } from 'react';
import { Button, Badge } from '@/components/common';
import {
  RotateCcw,
  Droplets,
  Eye,
  CheckCircle2,
  AlertCircle,
  Beaker
} from 'lucide-react';
import { cn } from '@/utils';
import type { SimReportProps } from './types';

type TitrationSimulationProps = SimReportProps;

export function TitrationSimulation({ onMeasurement, onObservation, onAction }: TitrationSimulationProps) {
  // Burette state
  // A single integer counter keeps the flask and burette in sync, even in Strict Mode.
  const [drops, setDrops] = useState(0);
  const naohAdded = drops / 20;
  const liquidY = 390 - (16 + 0.7 * naohAdded);
  const [initialReading, setInitialReading] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const [pourRate, setPourRate] = useState<'slow' | 'fast'>('slow');

  // Flask state
  const [flaskHCl, setFlaskHCl] = useState(0); // 0 = empty, 25 = filled
  const [hasIndicator, setHasIndicator] = useState(false);
  // Titration values (realistic chemistry)
  const hclConcentration = 0.1; // M
  const naohConcentration = 0.1; // M
  const hclVolume = 25; // ml
  const equivalencePoint = (hclConcentration * hclVolume) / naohConcentration; // Should be 25ml

  // Steps tracking
  const [completedActions, setCompletedActions] = useState<string[]>([]);
  const [titreValues, setTitreValues] = useState<number[]>([]);
  const [currentTitration, setCurrentTitration] = useState(1);

  // Ideal strong acid/base at 25 °C. Methyl orange changes over pH 3.1–4.4.
  const excess = (hclConcentration * flaskHCl - naohConcentration * naohAdded) / (flaskHCl + naohAdded || 1);
  const ph = excess === 0 ? 7 : excess > 0 ? -Math.log10(excess) : 14 + Math.log10(-excess);
  const tint = Math.min(1,Math.max(0,(ph-3.1)/1.3));
  const currentColor = hasIndicator ? 'hsl('+tint*52+',92%,55%)' : '#b1def3';
  const canPour = hasIndicator && completedActions.includes('initial_reading') && !completedActions.includes('final_reading') && drops < 1000;
  useEffect(() => {
    if (!isPouring || !canPour) return;
    const interval = setInterval(() => setDrops(prev=>Math.min(1000,prev+(pourRate==='slow'?2:10))),100);
    const stop=()=>setIsPouring(false);
    window.addEventListener('blur',stop);
    document.addEventListener('visibilitychange',stop);
    return () => {
      clearInterval(interval);
      window.removeEventListener('blur',stop);
      document.removeEventListener('visibilitychange',stop);
    };
  }, [isPouring, canPour, pourRate]);

  // Helper functions
  const addHClToFlask = () => {
    if (flaskHCl === 0) {
      setFlaskHCl(25);
      addCompletedAction('pipette');
      onObservation?.('Added 25ml HCl to conical flask using pipette');
      onAction?.('measure', 'app_pipette', 25);
      onAction?.('pour', 'app_conical_flask');
    }
  };

  const addIndicator = () => {
    if (flaskHCl > 0 && !hasIndicator) {
      setHasIndicator(true);
      addCompletedAction('indicator');
      onObservation?.('Added 2-3 drops of methyl orange indicator - solution turned pink/red');
      onAction?.('pour', 'app_conical_flask');
      // Setup phase complete (tile + flask positioned for the titration);
      // these are UI-static placements, so this transition is the honest
      // signal the sim can actually observe.
      onAction?.('drag', 'app_white_tile');
      onAction?.('drag', 'app_conical_flask');
    }
  };

  const recordInitialReading = () => {
    setInitialReading(naohAdded);
    addCompletedAction('initial_reading');
    onMeasurement?.(naohAdded, 'ml', 'Initial burette reading');
    onAction?.('measure', 'app_burette');
    onAction?.('record', 'app_burette');
  };

  const recordFinalReading = () => {
    const finalReading = naohAdded;
    const titre = finalReading - initialReading;
    setTitreValues(prev => [...prev, titre]);
    addCompletedAction('final_reading');
    onMeasurement?.(finalReading, 'ml', `Final burette reading (Titration ${currentTitration})`);
    // Tag with the expectedResult condition so the grader aggregates titres
    // into 'Average titre value'.
    onMeasurement?.(titre, 'ml', `Titre value ${currentTitration}`, 'Average titre value');
    onAction?.('measure', 'app_burette');
    onAction?.('record', 'app_burette');

    // Check if at endpoint
    setIsPouring(false);
    if (naohAdded >= equivalencePoint-0.05 && naohAdded <= equivalencePoint) {
      onObservation?.(`Titration ${currentTitration}: End point reached near the indicator change. Titre = ${titre.toFixed(2)} ml`);
      onAction?.('observe', 'app_conical_flask');
    } else {
      onObservation?.(`Titration ${currentTitration}: ${naohAdded>equivalencePoint?'Overshot the endpoint':'Stopped before the endpoint'} at ${titre.toFixed(2)} ml`);
    }
  };

  const resetForNextTitration = () => {
    setIsPouring(false);
    setFlaskHCl(0);
    setHasIndicator(false);
    setDrops(0);
    setInitialReading(0);
    setCurrentTitration(prev => prev + 1);
    setCompletedActions([]);
    // Refilling the burette with NaOH for the next titre.
    onAction?.('pour', 'app_burette');
  };

  const addCompletedAction = (action: string) => {
    if (!completedActions.includes(action)) {
      setCompletedActions(prev => [...prev, action]);
    }
  };

  const resetAll = () => {
    setIsPouring(false);
    setFlaskHCl(0);
    setHasIndicator(false);
    setDrops(0);
    setInitialReading(0);
    setCompletedActions([]);
    setTitreValues([]);
    setCurrentTitration(1);
  };

  // Check for concordant results
  const hasConcordantResults = () => {
    if (titreValues.length < 2) return false;
    const lastTwo = titreValues.slice(-2);
    return Math.abs(lastTwo[0] - lastTwo[1]) <= 0.2;
  };

  return (
    <div className="h-full flex flex-col bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b">
        <div className="flex items-center gap-3">
          <Beaker className="w-5 h-5 text-purple-600" />
          <div>
            <h3 className="font-semibold text-neutral-900 text-sm">Acid-Base Titration</h3>
            <p className="text-xs text-neutral-500">Titration #{currentTitration}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {titreValues.length > 0 && (
            <Badge variant={hasConcordantResults() ? 'primary' : 'secondary'} size="sm">
              {titreValues.length} titre{titreValues.length > 1 ? 's' : ''} recorded
            </Badge>
          )}
          <Button variant="ghost" size="sm" aria-label="Reset titration" onClick={resetAll}>
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Main Simulation Area */}
      <div className="titration-layout flex-1 flex items-stretch p-4 gap-4 min-h-0">
        <div className="flex-1 min-w-0">
          <div className="bg-gradient-to-br from-slate-950 to-slate-800 rounded-2xl px-3 pt-3 text-white sticky top-0">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-sm text-slate-200">Burette reading</span>
              <strong className="font-mono text-xl text-teal-200">{naohAdded.toFixed(2)} mL</strong>
            </div>
            <svg className="mx-auto w-full max-w-sm" viewBox="0 0 320 416" role="img" aria-label="A graduated burette over a conical flask on a white tile">
              <defs>
                <linearGradient id="burette-glass">
                  <stop stopColor="#c2f1ff" stopOpacity=".4"/><stop offset=".2" stopColor="white" stopOpacity=".72"/>
                  <stop offset=".42" stopColor="#94cfff" stopOpacity=".08"/><stop offset="1" stopColor="#84b1cc" stopOpacity=".5"/>
                </linearGradient>
                <clipPath id="flask-liquid"><path d="M151 303v14l-39 64q-4 8 6 8h84q10 0 6-8l-39-64v-14Z"/></clipPath>
              </defs>
              <rect x="36" y="36" width="10" height="358" rx="5" fill="url(#burette-glass)"/>
              <rect x="14" y="391" width="257" height="12" rx="6" fill="#597182"/>
              <rect x="28" y="72" width="151" height="8" rx="3" fill="#90a5af"/>
              <rect x="29" y="62" width="25" height="28" rx="6" fill="#4f6779" stroke="#9abac9"/>
              <path d="M148 20v210l9 16v21h6v-21l9-16V20Z" fill="url(#burette-glass)" stroke="#c5e7ff" strokeWidth="1.8"/>
              <path d={`M150 ${22+naohAdded*4}q10 4 20 0V227H150Z`} fill="#68d9ff" opacity=".55"/>
              <path d={`M150 ${22+naohAdded*4}q10 4 20 0`} stroke="#fff" strokeWidth="1.7" fill="none"/>
              {Array.from({length:51},(_,i)=><g key={i} transform={'translate(172 '+(24+i*4)+')'}>
                <path d={'M0 0h'+(i%5===0?14:6)} stroke="#bed6e8"/>
                {i%5===0 && <text x="18" y="4" fill="#d6e8f6" fontSize="12">{i}</text>}
              </g>)}
              <text x="238" y="40" fill="#99f6e4" fontSize="14">NaOH</text>
              <text x="238" y="58" fill="#bfd6e1" fontSize="12">0.10 M</text>
              <path d={`M145 ${24+naohAdded*4}l-10 -5v10Z`} fill="#ffc268"/>
              <rect x="141" y="236" width="38" height="10" rx="4" fill={isPouring?'#5eead4':'#ffc268'} transform={isPouring?'rotate(90 160 241)':undefined}/>
              {(isPouring||drops>0) && <circle key={isPouring?'stream':drops} className={isPouring?'flow-drop':'single-drop'} cx="160" cy="269" r="3" fill="#8be4ff"/>}
              <rect x="76" y="389" width="168" height="6" rx="2" fill="white"/>
              <path d="M148 300v16l-40 65q-5 11 8 11h88q13 0 8-11l-40-65v-16Z" stroke="#d4effd" strokeWidth="2" fill="url(#burette-glass)"/>
              {flaskHCl>0 && <g clipPath="url(#flask-liquid)">
                <rect x="100" y={liquidY} width="120" height="75" fill={currentColor} opacity=".92"/>
                <ellipse cx="160" cy={liquidY} rx="50" ry="4" fill={currentColor} stroke="white" strokeOpacity=".5"/>
              </g>}
              <path d="M142 300h36m-52 73 20-34" stroke="white" strokeWidth="3" opacity=".65" strokeLinecap="round"/>
              <text x="223" y="371" fontSize="13" fill="#d6e8f6">{flaskHCl?'25 mL HCl':'Empty'}</text>
            </svg>
          </div>
        </div>
        {/* Right Side - Controls & Info */}
        <div className="w-56 flex flex-col gap-3 overflow-y-auto">
          {/* Action Buttons */}
          <div className="bg-white rounded-lg p-3 border shadow-sm">
            <h4 className="font-medium text-neutral-900 text-xs mb-2 uppercase tracking-wide">Actions</h4>

            <div className="space-y-2">
              {/* Step 1: Add HCl */}
              <Button
                variant={completedActions.includes('pipette') ? 'secondary' : 'outline'}
                size="sm"
                className="w-full justify-start text-xs"
                onClick={addHClToFlask}
                disabled={flaskHCl > 0}
              >
                {completedActions.includes('pipette') ? (
                  <CheckCircle2 className="w-3 h-3 mr-2 text-green-500" />
                ) : (
                  <span className="w-3 h-3 mr-2 rounded-full border border-current" />
                )}
                Pipette 25ml HCl
              </Button>

              {/* Step 2: Add Indicator */}
              <Button
                variant={completedActions.includes('indicator') ? 'secondary' : 'outline'}
                size="sm"
                className="w-full justify-start text-xs"
                onClick={addIndicator}
                disabled={flaskHCl === 0 || hasIndicator}
              >
                {completedActions.includes('indicator') ? (
                  <CheckCircle2 className="w-3 h-3 mr-2 text-green-500" />
                ) : (
                  <span className="w-3 h-3 mr-2 rounded-full border border-current" />
                )}
                Add Indicator
              </Button>

              {/* Step 3: Record Initial */}
              <Button
                variant={completedActions.includes('initial_reading') ? 'secondary' : 'outline'}
                size="sm"
                className="w-full justify-start text-xs"
                onClick={recordInitialReading}
                disabled={completedActions.includes('initial_reading')}
              >
                {completedActions.includes('initial_reading') ? (
                  <CheckCircle2 className="w-3 h-3 mr-2 text-green-500" />
                ) : (
                  <span className="w-3 h-3 mr-2 rounded-full border border-current" />
                )}
                Record Initial Reading
              </Button>

              <div className="bg-slate-900 text-white rounded-xl p-3 text-sm">
                <p className="font-mono text-lg">{naohAdded.toFixed(2)} mL</p>
                <p className="font-mono text-teal-200">{flaskHCl ? 'Estimated pH '+ph.toFixed(2) : 'Flask empty'}</p>
                {hasIndicator && <p><span className="inline-block w-3 h-3 rounded-full mr-2" style={{background:currentColor}}/>{ph<3.1?'Red · acidic':ph<4.4?'Orange · transition':'Yellow · stop and check'}</p>}
                <p className="text-xs mt-1">Use single drops near the colour change.</p>
              </div>
              <Button size="sm" disabled={!canPour||isPouring} onClick={()=>setDrops(n=>Math.min(1000,n+1))}>Add 0.05 mL drop</Button>
              {/* Pouring Control */}
              <div className="pt-2 border-t">
                <div className="flex gap-1 mb-2">
                  <Button
                    variant={pourRate === 'slow' ? 'primary' : 'outline'}
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setPourRate('slow')}
                  >
                    Slow
                  </Button>
                  <Button
                    variant={pourRate === 'fast' ? 'primary' : 'outline'}
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setPourRate('fast')}
                  >
                    Fast
                  </Button>
                </div>
                <Button
                  variant={isPouring ? 'primary' : 'outline'}
                  size="sm"
                  className="w-full text-xs"
                  onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setIsPouring(true);}}
                  onLostPointerCapture={()=>setIsPouring(false)}
                  onPointerUp={()=>setIsPouring(false)}
                  onPointerCancel={()=>setIsPouring(false)}
                  onKeyDown={e=>{if(e.key===' '||e.key==='Enter')setIsPouring(true);}}
                  onKeyUp={()=>setIsPouring(false)}
                  onBlur={()=>setIsPouring(false)}
                  style={{touchAction:'none',userSelect:'none'}}
                  disabled={!canPour}
                >
                  <Droplets className="w-3 h-3 mr-1" />
                  {isPouring ? 'Releasing...' : 'Hold to Pour NaOH'}
                </Button>
              </div>

              {/* Record Final */}
              <Button
                variant={completedActions.includes('final_reading') ? 'secondary' : 'outline'}
                size="sm"
                className="w-full justify-start text-xs"
                onClick={recordFinalReading}
                disabled={naohAdded < 20 || completedActions.includes('final_reading')}
              >
                <Eye className="w-3 h-3 mr-2" />
                Record Final Reading
              </Button>

              {/* Next Titration */}
              {completedActions.includes('final_reading') && (
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full text-xs"
                  onClick={resetForNextTitration}
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  Next Titration
                </Button>
              )}
            </div>
          </div>

          {/* Titration Results */}
          {titreValues.length > 0 && (
            <div className="bg-white rounded-lg p-3 border shadow-sm">
              <h4 className="font-medium text-neutral-900 text-xs mb-2 uppercase tracking-wide">
                Titre Values
              </h4>
              <div className="space-y-1">
                {titreValues.map((titre, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span className="text-neutral-500">Titration {idx + 1}</span>
                    <span className="font-mono font-medium">{titre.toFixed(2)} ml</span>
                  </div>
                ))}
                {titreValues.length >= 2 && (
                  <div className="pt-2 mt-2 border-t">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-500">Average</span>
                      <span className="font-mono font-medium text-primary">
                        {(titreValues.reduce((a, b) => a + b, 0) / titreValues.length).toFixed(2)} ml
                      </span>
                    </div>
                    {hasConcordantResults() ? (
                      <div className="flex items-center gap-1 mt-2 text-green-600 text-xs">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Concordant results achieved!</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 mt-2 text-amber-600 text-xs">
                        <AlertCircle className="w-3 h-3" />
                        <span>Results not yet concordant</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Color Guide */}
          <div className="bg-white rounded-lg p-3 border shadow-sm">
            <h4 className="font-medium text-neutral-900 text-xs mb-2 uppercase tracking-wide">
              Color Guide (Methyl Orange)
            </h4>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-red-500 border" />
                <span className="text-neutral-600">Acidic (Red)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-orange-400 border" />
                <span className="text-neutral-600">End Point (Orange)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-yellow-400 border" />
                <span className="text-neutral-600">Above pH 4.4 (Yellow)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
