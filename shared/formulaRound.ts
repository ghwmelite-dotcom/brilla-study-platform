import {calculate,display,formulas,keys,type Formula,type Subject} from './formulaBank'

export type Track = Subject | 'mixed'
export const rounds:Record<Track,string>={
 mixed:'NSMQ · Mixed science and maths',
 physics:'WASSCE · Physics',
 mathematics:'WASSCE · Elective Maths',
 chemistry:'WASSCE · Chemistry',
 biology:'WASSCE · Biology'
}
export const seconds=90
export const today=()=>new Date().toISOString().slice(0,10) // Accra uses UTC year-round.

// Stable order for the day, independent of local time zone or device.
function sequence(seed:string){
 let state=17
 for(const char of seed)state=(Math.imul(state,31)+char.charCodeAt(0))>>>0
 return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}
function shuffle<T>(items:T[],random:()=>number){
 const result=items.slice()
 for(let i=result.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1))
  ;[result[i],result[j]]=[result[j],result[i]]
 }
 return result
}
export function selectRound(track:Track,date:string){
 const random=sequence(date+track)
 const pool=shuffle(formulas,random)
 if(track!=='mixed')return pool.filter(f=>f.subject===track).slice(0,5)
 const core=keys.map(s=>pool.find(f=>f.subject===s)!)
 return shuffle([...core,pool.find(f=>!core.includes(f))!],random)
}
export function question(f:Formula,seed:string){
 const values=f.fields.map(row=>row[2])
 const result=calculate(f,values)
 const correct=display(result)
 const random=sequence(seed+f.id)
 // Compare the exact strings shown, including rounding. Never offer duplicate choices.
 const factors=shuffle([0.5,0.75,1.5,2,0.8,1.25,3,0.9,1.1],random)
 const options=new Set([correct])
 for(const factor of factors){
  let candidate=result*factor
  if(f.unit==='%'&&result<=100&&candidate>100)continue
  if(Number.isInteger(result))candidate=Math.round(candidate)
  options.add(display(candidate))
  if(options.size===4)break
 }
 for(let i=1;options.size<4;i++)options.add(display(result+i))
 return {f,values,correct,choices:shuffle([...options],random)}
}
