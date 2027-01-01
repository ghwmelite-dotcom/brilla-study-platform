import {questions,subjectsFor} from '../../shared/readiness'
import {validPlan,lengthOf,type Settings,type Slot} from '../../shared/studentCoach'
export * from '../../shared/studentCoach'
export function planWeek(config:Settings){
 if(!validPlan(config))throw Error('Invalid study week')
 const {subjects,focus,minutes,start}=config
 const count=new Map(subjects.map(s=>[s,0]))
 const slots:Slot[]=[]
 const seed=Math.floor(Date.parse(start)/86400000)
 // Cover each subject once before weighted repeats. Keep a pair of different subjects each day.
 const weight=(s:string)=>s===focus?2:1
 for(let day=0;day<lengthOf(config);day++){
  const first=subjects.length===1?minutes:Math.ceil(minutes/2)
  for(const [position,time] of [first,minutes-first].entries()){
   if(!time)continue
   const choices=subjects.filter(s=>position===0||s!==slots[slots.length-1].subject)
   const priority=(s:string)=>count.get(s)!/weight(s)
   const recent=(s:string)=>slots.slice(-2).some(p=>p.subject===s)
   choices.sort((a,b)=>priority(a)-priority(b)||Number(recent(a))-Number(recent(b))||weight(b)-weight(a))
   const subject=choices[0]
   const n=count.get(subject)!
   count.set(subject,n+1)
   const bank=subjectsFor(config.exam).includes(subject)?questions(config.exam,subject):[]
   slots.push({subject,minutes:time,item:bank.length?(seed+n)%bank.length:-1})
  }
  const last=slots[slots.length-1],prev=slots[slots.length-2]
  if(subjects.length>1&&focus&&(last.subject===focus||prev.subject===focus)){
   const [strong,other]=last.subject===focus?[last,prev]:[prev,last]
   strong.minutes=Math.min(minutes-4,Math.ceil(minutes*0.6))
   other.minutes=minutes-strong.minutes
  }
 }
 return slots
}
export function reviewDay(index:number,perDay:number,days=7){return Math.min(days-1,Math.floor(index/perDay)+2)}
