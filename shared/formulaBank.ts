import {advancedFormulas} from './advancedFormulas'
// Keep examples, printable sheets, recall cards and calculators on one reviewed dataset.
// Each field specifies a symbol and unit, worked value, and independent practice value.
export const subjects = {
 physics: 'Physics', mathematics: 'Mathematics', chemistry: 'Chemistry', biology: 'Biology'
}
export type Subject = keyof typeof subjects
export const keys = Object.keys(subjects) as Subject[]
type Field = [label:string, example:number, exercise:number, rule?:'count'|'signed'|'whole'|'positive']
type Operation = (a:number,b:number,c:number)=>number
type Entry = [id:string, name:string, expression:string, unit:string, fields:Field[], solve:Operation, hint:string, lesson?:string, bece?:boolean]
const times:Operation=(a,b)=>a*b
const ratio:Operation=(a,b)=>a/b
const percent=(a:number,b:number)=>100*a/b
const change:Operation=(a,b)=>100*(b-a)/a
const records: Record<Subject, Entry[]> = {
 physics:[
 ['ohms-law','Ohm’s law','V = I × R','V',[['I · Current (A)',2,0.5],['R · Resistance (Ω)',6,18,'positive']],times,'For an ohmic conductor at constant temperature, doubling the current doubles the voltage.','circuits',true],
 ['speed','Average speed','v = d / t','m/s',[['d · Total distance (m)',150,360],['t · Elapsed time (s)',30,45,'positive']],ratio,'Include stops in the total time. Average speed uses distance travelled, even on a return trip.','speed',true],
 ['kinetic-energy','Kinetic energy','Eₖ = ½mv²','J',[['m · Mass (kg)',4,6],['v · Speed (m/s)',3,5]],(m,v)=>m*v*v/2,'Square only the speed. Doubling speed gives four times the energy at fixed mass.','energy'],
 ['force','Resultant force','F = ma','N',[['m · Mass (kg)',12,4,'positive'],['a · Acceleration (m/s²)',3,7,'signed']],times,'Use the net force along one axis and a constant mass. A negative value points opposite your positive direction.'],
 ['power','Electrical power','P = VI','W',[['V · Voltage (V)',12,9],['I · Current (A)',2,0.5]],times,'For a DC load use the voltage across it and current through it. Power measures energy per second.'],
 ['parallel','Two parallel resistors','R = R₁R₂ / (R₁ + R₂)','Ω',[['R₁ · First (Ω)',6,4,'positive'],['R₂ · Second (Ω)',3,12,'positive']],(a,b)=>a*b/(a+b),'Divide the product by the sum. The result should be smaller than either resistance.','resistance'],
 ['waves','Wave speed','v = fλ','m/s',[['f · Frequency (Hz)',50,60],['λ · Wavelength (m)',4,5,'positive']],times,'One wavelength is the distance between consecutive crests. Convert centimetres to metres first.'],
 ['pressure','Pressure','p = F / A','Pa',[['F · Normal force (N)',200,300],['A · Area (m²)',0.5,0.25,'positive']],ratio,'Use the perpendicular force and contact area. Halving the area doubles the average pressure.'],
 ['density','Density','ρ = m / V','kg/m³',[['m · Mass (kg)',8,6],['V · Volume (m³)',0.004,0.003,'positive']],ratio,'Use cubic metres for this result. One litre is 0.001 cubic metres.',undefined,true],
 ['moment','Moment of a force','M = Fd','N m',[['F · Force (N)',15,32],['d · Lever arm (m)',0.4,0.5]],times,'Measure the perpendicular distance from the pivot to the line of action of the force.'],
 ['spring','Hooke’s law','F = kx','N',[['k · Stiffness (N/m)',50,80,'positive'],['x · Extension (m)',0.04,0.05]],times,'Use the change in length within the proportional range. This gives the magnitude of the restoring force.'],
 ['heat','Heat transferred','Q = mcΔT','J',[['m · Mass (kg)',2,3,'positive'],['c · Heat capacity per kg (J/kg K)',4200,400,'positive'],['ΔT · Temperature change (K)',5,10,'signed']],(m,c,t)=>m*c*t,'Assume constant specific heat capacity and no change of state. Cooling gives a negative heat transfer.']
 ],
 mathematics:[
 ['pythagoras','Pythagoras’ theorem','c = √(a² + b²)','cm',[['a · First leg (cm)',3,5,'positive'],['b · Second leg (cm)',4,12,'positive']],hypotenuse,'Use the two sides meeting at the right angle. The hypotenuse is the longest side.','trig',true],
 ['circle','Area of a circle','A = πr²','cm²',[['r · Radius (cm)',5,3,'positive']],r=>Math.PI*r*r,'Halve the diameter to get the radius before squaring. Use the value of π specified in the question.',undefined,true],
 ['percentage','Percentage change','Δ% = 100(b − a) / a','%',[['a · Original value',80,120,'positive'],['b · New value',100,90]],change,'Divide the difference by the starting value. A negative answer means a decrease.','percent',true],
 ['triangle','Area of a triangle','A = ½bh','cm²',[['b · Base (cm)',8,12,'positive'],['h · Height (cm)',5,7,'positive']],(a,b)=>a*b/2,'Use the perpendicular height to the chosen base. A sloping edge is rarely the height.',undefined,true],
 ['mean','Arithmetic mean','x̄ = S / n','',[['S · Sum of values',35,96,'signed'],['n · Number of values',5,8,'count']],ratio,'Count every observation, including repeats and zero values.','median',true],
 ['sequence','Arithmetic sequence','Tₙ = a + (n − 1)d','',[['a · First term',3,7,'signed'],['n · Position',6,8,'count'],['d · Common difference',4,3,'signed']],(a,n,d)=>a+(n-1)*d,'From the first term to the nth term there are n minus one equal steps.','sequences'],
 ['gradient','Gradient of a line','m = Δy / Δx','',[['Δy · Rise',9,-10,'signed'],['Δx · Run',3,5,'positive']],ratio,'Read from left to right. A vertical line has zero run and undefined gradient.'],
 ['interest','Simple interest','I = Prt / 100','GH₵',[['P · Principal (GH₵)',500,800],['r · Annual rate (%)',6,5],['t · Time (years)',2,3]],(p,r,t)=>p*r*t/100,'Enter a percentage rate such as 6 for 6%. Add the principal only if the total amount is requested.',undefined,true],
 ['squares','Difference of squares','a² − b² = (a − b)(a + b)','',[['a · First number',51,32,'signed'],['b · Second number',49,28,'signed']],(a,b)=>(a-b)*(a+b),'Multiply the difference by the sum. Pairs either side of a round number are quick to handle.','squares'],
 ['cylinder','Volume of a cylinder','V = πr²h','cm³',[['r · Radius (cm)',3,2,'positive'],['h · Height (cm)',10,5,'positive']],(r,h)=>Math.PI*r*r*h,'Multiply the circular base area by the perpendicular height. Use the same unit of length throughout.',undefined,true],
 ['discriminant','Quadratic discriminant','D = b² − 4ac','',[['a · Coefficient of x²',1,2,'positive'],['b · Coefficient of x',-7,-5,'signed'],['c · Constant',12,2,'signed']],(a,b,c)=>b*b-4*a*c,'Write ax² + bx + c = 0 with positive a (multiply by −1 if needed). Positive D gives two real roots, zero a repeated root, negative no real roots.','roots'],
 ['polygon','Interior angle sum','S = (n − 2) × 180°','°',[['n · Number of sides',6,8,'count']],n=>n>=3?(n-2)*180:NaN,'A simple polygon has at least three sides. Divide the sum by n for one angle of a regular polygon.','angles',true]
 ],
 chemistry:[
 ['moles','Amount of substance','n = m / M','mol',[['m · Mass (g)',18,22],['M · Molar mass (g/mol)',18,44,'positive']],ratio,'Divide mass by the mass of one mole. Include all atoms in the chemical formula when calculating M.','moles'],
 ['concentration','Molar concentration','c = n / V','mol/dm³',[['n · Amount (mol)',0.5,0.3],['V · Solution volume (dm³)',2,0.6,'positive']],ratio,'Convert cm³ to dm³ by dividing by 1,000. Use the final solution volume.'],
 ['mass','Mass of a solute','m = cVM','g',[['c · Concentration (mol/dm³)',0.2,0.4],['V · Volume (dm³)',0.5,0.25,'positive'],['M · Molar mass (g/mol)',40,58.5,'positive']],(c,v,m)=>c*v*m,'First multiply concentration by volume for moles. Then multiply moles by molar mass.'],
 ['ph','pH of a dilute solution','pH ≈ −log₁₀[H⁺]','',[['[H⁺] · Concentration (mol/dm³)',0.001,0.0001,'positive']],c=>-Math.log10(c),'Use the base-ten logarithm of the numerical concentration in mol/dm³. A tenfold increase lowers pH by one.','acids'],
 ['yield','Percentage yield','Y = 100a / t','%',[['a · Actual mass (g)',8,15],['t · Theoretical mass (g)',10,20,'positive']],percent,'Use the same units for both masses. An apparent yield above 100% may indicate impurities or moisture.'],
 ['dilution','Concentration after dilution','c₂ = c₁V₁ / V₂','mol/dm³',[['c₁ · Initial (mol/dm³)',2,1],['V₁ · Initial volume (cm³)',50,25,'positive'],['V₂ · Final volume (cm³)',250,100,'positive']],(c,v,w)=>w>=v?c*v/w:NaN,'For dilution, the final volume is at least the initial volume. The amount of solute stays fixed.'],
 ['neutrons','Neutron number','N = A − Z','',[['A · Mass number',23,35,'count'],['Z · Proton number',11,17,'count']],(a,z)=>a>=z?a-z:NaN,'Mass number counts protons and neutrons together, so it cannot be smaller than proton number.','isotopes'],
 ['gas','Gas volume','V = nVₘ','dm³',[['n · Amount (mol)',2,0.25],['Vₘ · Molar volume (dm³/mol)',24,22.4,'positive']],times,'Use the molar volume given for the stated temperature and pressure. It is not always 24.'],
 ['boyle','Boyle’s law','V₂ = p₁V₁ / p₂','cm³',[['p₁ · Initial pressure (kPa)',100,150,'positive'],['V₁ · Initial volume (cm³)',80,60,'positive'],['p₂ · Final pressure (kPa)',200,300,'positive']],(p,v,q)=>p*v/q,'Keep gas amount and temperature fixed. Use absolute pressures. Higher pressure gives a smaller volume.'],
 ['rate','Mean reaction rate','r = ΔV / Δt','cm³/s',[['ΔV · Gas produced (cm³)',48,90],['Δt · Time interval (s)',12,30,'positive']],ratio,'This measures average gas production over an interval. Compare volumes at the same temperature and pressure.'],
 ['charge','Electric charge','Q = It','C',[['I · Current (A)',2,0.5],['t · Time (s)',120,600]],times,'For constant current, multiply amperes by seconds. Convert minutes before calculating charge.'],
 ['purity','Percentage purity','P = 100m / M','%',[['m · Pure component (g)',9,14],['M · Sample mass (g)',10,20,'positive']],fraction,'The whole sample includes impurities. The pure part cannot weigh more than the sample.']
 ],
 biology:[
 ['magnification','Image magnification','M = I / A','×',[['I · Image length (mm)',30,60,'positive'],['A · Actual length (mm)',0.15,0.12,'positive']],ratio,'Convert both lengths to the same unit first. Divide micrometres by 1,000 to get millimetres.'],
 ['microscope','Microscope magnification','M = E × O','×',[['E · Eyepiece power',10,15,'positive'],['O · Objective power',40,10,'positive']],times,'For a compound light microscope, multiply the lens powers. Greater magnification alone does not guarantee more detail.',undefined,true],
 ['osmosis','Percentage mass change','Δ% = 100(b − a) / a','%',[['a · Initial mass (g)',20,50,'positive'],['b · Final mass (g)',24,45]],change,'Compare with the initial mass. A negative value indicates a net loss of mass.'],
 ['population','Population density','D = N / A','plants/m²',[['N · Plants counted',48,84,'whole'],['A · Area (m²)',12,7,'positive']],ratio,'Divide the total number of plants by the total sampled area. Check that the quadrats represent the habitat.'],
 ['frequency','Species frequency','F = 100q / n','%',[['q · Occupied quadrats',7,9,'whole'],['n · Total quadrats',10,12,'count']],fraction,'Count each occupied quadrat once, however many individuals it contains. Occupied quadrats cannot exceed the total.'],
 ['capture','Population estimate','N ≈ MC / R','individuals',[['M · Initially marked',40,50,'count'],['C · Second sample',25,30,'count'],['R · Marked in sample',5,10,'count']],(m,c,r)=>r<=Math.min(m,c)?m*c/r:NaN,'Assume a closed, mixed population and equal capture chances. Recaptures cannot exceed either sample. Round the estimate to a whole individual.'],
 ['transfer','Energy transfer efficiency','E = 100b / a','%',[['b · Next level (kJ)',120,240],['a · Previous level (kJ)',1200,3000,'positive']],fraction,'Compare stored energy over the same period. Energy passed to the next level cannot exceed the previous supply.'],
 ['photosynthesis','Net productivity','NPP = GPP − R','kJ/m²/day',[['GPP · Gross production',540,800],['R · Plant respiration',140,260]],(g,r)=>g-r,'Use kJ per square metre per day for both inputs. Subtract the producers’ own respiration.'],
 ['transpiration','Water uptake rate','U = V / t','cm³/min',[['V · Water taken up (cm³)',6,9],['t · Elapsed time (min)',12,30,'positive']],ratio,'A potometer measures water uptake. This estimates transpiration because some water is used in other processes.','transpiration'],
 ['stomata','Stomatal density','D = N / A','stomata/mm²',[['N · Stomata counted',45,32,'whole'],['A · Leaf area (mm²)',0.25,0.2,'positive']],ratio,'Count on one leaf surface. Convert the sampled area to square millimetres before dividing.'],
 ['germination','Germination percentage','G = 100g / n','%',[['g · Seeds germinated',18,36,'whole'],['n · Seeds tested',20,40,'count']],fraction,'Count at a stated time and use all seeds tested as the denominator. The germinated count cannot exceed the total.',undefined,true],
 ['growth','Average growth rate','r = (h₂ − h₁) / t','cm/day',[['h₁ · Initial height (cm)',5,8],['h₂ · Final height (cm)',19,20],['t · Time (days)',7,4,'positive']],(a,b,t)=>(b-a)/t,'Subtract the first height from the last, then divide by elapsed days. This is a rate of change, not the final height.',undefined,true]
 ]
}
function hypotenuse(a:number,b:number){return Math.hypot(a,b)}
function fraction(a:number,b:number){return a<=b?percent(a,b):NaN}
const core=keys.flatMap(subject=>records[subject].map(([id,name,expression,unit,fields,solve,hint,lesson,bece])=>
 ({id,subject,name,expression,unit,fields,solve,hint,lesson,bece})))
export type Formula=Omit<typeof core[number],'lesson'|'bece'> & {
 lesson?: string
 bece?: boolean
 substitute?:(a:string,b:string,c:string)=>string
}
export const formulas:Formula[]=[...core,...advancedFormulas]
export function calculate(f:Formula,values:number[]){
 if(values.length!==f.fields.length||values.some((v,i)=>{
   const rule=f.fields[i][3]
   return !Number.isFinite(v)||Math.abs(v)>Number.MAX_SAFE_INTEGER||
    (rule!=='signed'&&v<0)||((rule==='count'||rule==='positive')&&v===0)||
    ((rule==='count'||rule==='whole')&&!Number.isInteger(v))
 }))return NaN
 const result=f.solve(values[0],values[1],values[2])
 return f.id==='capture'?Math.round(result):result
}
export const display=(value:number)=>String(Number(value.toPrecision(6)))
export const example=(f:Formula)=>display(calculate(f,f.fields.map(v=>v[1])))+' '+f.unit

// Show the actual substitution, including brackets around negative inputs.
export function working(f:Formula,values:number[]){
 const [a,b,c]=values.map(v=>v<0?'('+v+')':String(v))
 if(f.substitute)return f.substitute(a,b,c)
 if(f.solve===times)return a+' × '+b
 if(f.solve===ratio)return a+' ÷ '+b
 if(f.solve===percent||f.solve===fraction)return '100 × '+a+' ÷ '+b
 if(f.solve===change)return '100 × ('+b+' − '+a+') ÷ '+a
 switch(f.id){
  case 'kinetic-energy':return '½ × '+a+' × '+b+'²'
  case 'parallel':return '('+a+' × '+b+') ÷ ('+a+' + '+b+')'
  case 'heat':case 'mass':return [a,b,c].join(' × ')
  case 'pythagoras':return '√('+a+'² + '+b+'²)'
  case 'circle':return 'π × '+a+'²'
  case 'triangle':return '½ × '+a+' × '+b
  case 'sequence':return a+' + ('+b+' − 1) × '+c
  case 'interest':return [a,b,c].join(' × ')+' ÷ 100'
  case 'squares':return '('+a+' − '+b+') × ('+a+' + '+b+')'
  case 'cylinder':return 'π × '+a+'² × '+b
  case 'discriminant':return b+'² − 4 × '+a+' × '+c
  case 'polygon':return '('+a+' − 2) × 180°'
  case 'ph':return '−log₁₀('+a+')'
  case 'dilution':case 'boyle':case 'capture':return a+' × '+b+' ÷ '+c
  case 'neutrons':case 'photosynthesis':return a+' − '+b
  case 'growth':return '('+b+' − '+a+') ÷ '+c
  default:throw Error('Missing substitution for '+f.id)
 }
}
