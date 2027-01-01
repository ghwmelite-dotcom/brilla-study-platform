import {questions,subjectsFor} from '../../shared/readiness'

export const tracks=['BECE','WASSCE','NSMQ']
export const durations=[10,15,20,30,45,60,90,120,150,180]
export type Settings={exam:string;subjects:string[];focus:string;start:string;minutes:number;examDate?:string}
export type Slot={subject:string;minutes:number;item:number}
export type Progress={done:boolean;pick?:number;review?:boolean;finished?:string;allocation?:{times:number[];catchUp?:number}}
export const daysBetween=(a:string,b:string)=>Math.floor((Date.parse(b)-Date.parse(a))/86400000)
export const lengthOf=(x:Settings)=>x.examDate?Math.min(7,daysBetween(x.start,x.examDate)):7
export function validPlan(x:Settings){
 return !!x && (!x.examDate||(typeof x.examDate==='string'&&/^20[2-9]\d-\d\d-\d\d$/.test(x.examDate)&&Number.isFinite(Date.parse(x.examDate))&&new Date(x.examDate).toISOString().slice(0,10)===x.examDate&&lengthOf(x)>0)) && tracks.includes(x.exam) && durations.includes(x.minutes) && Array.isArray(x.subjects)
  && x.subjects.length>0 && x.subjects.length<=Math.min(8,lengthOf(x)*2) && new Set(x.subjects).size===x.subjects.length
  && x.subjects.every(n=>typeof n==='string'&&n.trim()&&n.length<=48)
  && (x.focus===''||x.subjects.includes(x.focus)) && /^20[2-9]\d-\d\d-\d\d$/.test(x.start)
  && x.start<='2099-12-24' && Number.isFinite(Date.parse(x.start))&&new Date(x.start).toISOString().slice(0,10)===x.start
}
export const dateAt=(start:string,offset:number)=>new Date(Date.parse(start)+offset*86400000).toISOString().slice(0,10)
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
