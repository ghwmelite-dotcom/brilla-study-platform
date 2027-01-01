// @vitest-environment jsdom
import {expect,it} from 'vitest'
import {calculate,formulas} from '../../shared/formulaBank'
import {formulaPages} from '../../scripts/formulaPages'
import {validLanding} from '../../shared/searchSession'
import {subjectsFor} from '../../shared/readiness'

it('checks all worked answers and independent exercises',()=>{
 const results=[
  [12,9],[5,8],[18,75],[36,28],[24,4.5],[2,3],[200,300],[400,1200],[2000,2000],[6,16],[2,4],[42000,12000],
  [5,13],[25*Math.PI,9*Math.PI],[25,-25],[20,42],[7,12],[23,28],[3,-2],[60,120],[200,240],[90*Math.PI,20*Math.PI],[1,9],[720,1080],
  [1,.5],[.25,.5],[4,5.85],[3,4],[80,75],[.4,.25],[12,18],[48,5.6],[40,30],[4,3],[240,300],[90,70],
  [200,500],[400,150],[20,-10],[4,12],[70,75],[200,150],[10,8],[400,540],[.5,.3],[180,160],[90,90],[2,3]
 ]
 const additional: Record<string,number[]>={
  'velocity':[-5,12],
  'acceleration':[3,-2],
  'final-velocity':[16,6],
  'displacement':[21,65],
  'stopping-distance':[24,40],
  'fall':[3,4],
  'projectile':[20,45],
  'weight':[49,120],
  'momentum':[-12,30],
  'impulse':[10,-6],
  'collision':[6,-3],
  'work':[48,-24],
  'potential':[200,-60],
  'mechanical-power':[50,60],
  'elastic-energy':[1,8],
  'machine':[5,4],
  'velocity-ratio':[4,6],
  'machine-efficiency':[75,80],
  'friction':[24,50],
  'centripetal':[24,50],
  'angular':[6*Math.PI,10*Math.PI],
  'tangential':[2,12],
  'pendulum':[0.4*Math.PI,0.6*Math.PI],
  'spring-period':[0.4*Math.PI,0.2*Math.PI],
  'hydrostatic':[30000,16000],
  'upthrust':[20,40],
  'hydraulics':[600,200],
  'strain':[0.002,0.005],
  'young':[1e9,2e9],
  'latent':[668000,1130000],
  'expansion':[0.003,-0.0008],
  'kelvin':[298.15,263.15],
  'wave-period':[0.02,0.004],
  'echo':[68,330],
  'string':[200,100],
  'closed-pipe':[170,200],
  'beats':[4,3],
  'refraction':[1.5,4/3],
  'lens':[15,24],
  'lens-power':[4,2],
  'series':[10,15],
  'resistivity':[0.04,0.06],
  'joule':[200,180],
  'electricity':[3,0.3],
  'transformer':[12,60],
  'capacitance':[5,15],
  'capacitor-energy':[1,2],
  'decay':[10,3],
  'quadratic-plus':[3,2],
  'roots-sum':[5,-2],
  'roots-product':[-6,5],
  'vertex':[3,4],
  'ap-sum':[35,28],
  'gp-term':[162,20.25],
  'gp-sum':[80,7],
  'gp-infinite':[12,6],
  'log-base':[4,5],
  'exponential':[1210,231.525],
  'variation':[30,24],
  'line':[11,-7],
  'midpoint':[3,7.5],
  'distance-origin':[4,12],
  'perpendicular':[-0.5,0.25],
  'dot-product':[10,-9],
  'cosine-rule':[5,5],
  'sine-rule':[10,6],
  'sine-area':[10,12],
  'height':[20,8/Math.sqrt(3)],
  'radians':[Math.PI/2,3*Math.PI/4],
  'arc':[3.5*Math.PI,4*Math.PI],
  'sector':[9*Math.PI,8*Math.PI],
  'sphere':[36*Math.PI,288*Math.PI],
  'surface':[64*Math.PI,100*Math.PI],
  'cone':[15*Math.PI,32*Math.PI],
  'trapezium':[30,32],
  'derivative':[24,54],
  'integral':[8,18],
  'choose':[15,56],
  'permutations':[60,42],
  'independent':[0.15,0.24],
  'union':[0.8,0.9],
  'expectation':[6,10],
  'variance':[2/3,8/3],
  'standard-deviation':[4,3],
  'charles':[300,400],
  'gas-pressure':[120,180],
  'ideal-gas':[498.84,166.28],
  'particles':[1.2044e24,3.011e23],
  'isotopes':[35.5,10.8],
  'formula-mass':[100/9,300/11],
  'mole-fraction':[0.4,0.25],
  'partial-pressure':[20,90],
  'stoichiometry':[1.5,12],
  'enthalpy':[-30,20],
  'bond-energy':[-150,120],
  'atom-economy':[60,80],
  'surface-volume':[3,12],
  'breathing':[6,9],
  'rq':[1,0.7],
  'mitosis':[12,14],
  'quadrat':[300,500],
  'doubling':[200,640],
 }
 expect(new Set(formulas.map(f=>f.id)).size).toBe(150)
 expect(formulas).toHaveLength(150)
 for(const f of formulas.slice(results.length)) results.push(additional[f.id])
 formulas.forEach((f,i)=>results[i].forEach((answer,n)=>expect(calculate(f,f.fields.map(row=>row[n+1] as number)),f.id).toBeCloseTo(answer,7)))
})
it('rejects invalid units, denominators and counts',()=>{
 for(const [id,values] of Object.entries({speed:[50,0],ph:[-1],polygon:[2],mean:[22,2.5],capture:[40,30,31],dilution:[1,2,1],purity:[10,5],force:[1,Infinity]}))
  expect(calculate(formulas.find(f=>f.id===id)!,values)).toBeNaN()
})
it('keeps public routes narrow, covers subjects and supports keyboard study',async()=>{
 const pages=formulaPages(false,[])
 expect(pages).toHaveLength(6)
 expect(pages.every(p=>validLanding(p.path))).toBe(true)
 expect(validLanding('/formulas/student-id/')).toBe(false)
 expect(pages[0].markup).not.toContain('waterlogging-and-drainage')
 document.body.innerHTML=pages[1].markup!
 for(const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="/readiness?"]')){
  const q=new URL(a.href).searchParams
  expect(subjectsFor(q.get('exam')!)).toContain(q.get('subject'))
 }
 await import('./formulaTools')
 const get=(s:string)=>document.querySelector<HTMLElement>(s)!
 const search=get('input[type=search]') as HTMLInputElement
 search.value='ohms law'
 search.dispatchEvent(new Event('input'))
 expect(document.querySelectorAll('[data-item]:not([hidden])')).toHaveLength(1)
 get('#ohms-law [data-save]').click()
 get('[data-clear]').click()
 get('[data-saved]').click()
 expect(get('[data-item]:not([hidden])').id).toBe('ohms-law')
 const detail=get('#ohms-law details') as HTMLDetailsElement
 detail.open=true
 detail.dispatchEvent(new Event('toggle'))
 get('#ohms-law form button').click()
 expect(get('#ohms-law form [role=status]').textContent).toContain('12 V')
 get('#ohms-law [data-tools]>button').click()
 const answer=get('#ohms-law input:not([readonly])') as HTMLInputElement
 answer.value='9'
 get('#ohms-law form button').click()
 expect(get('#ohms-law form [role=status]').textContent).toContain('Correct')
},20000)
