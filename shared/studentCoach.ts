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

export type Snapshot={plan:Settings;marks:Record<number,Progress>;checks:Record<number,number[]>}
export type Revision={snapshot:Snapshot|null;version:string|null;updatedAt:string|null}
export type Forecast={exam:string;subject:string;count:number;days:number;topics:number;latest:string;estimate:number|null;grade:string|null;range:string|null;reason:string}
export type CoachReport={week:{exam:string;start:string;total:number;done:number}|null;forecasts:Forecast[]}
export const emptyRevision:Revision={snapshot:null,version:null,updatedAt:null}
const record=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x)
const pick=(x:unknown):x is number=>typeof x==='number'&&Number.isInteger(x)&&x>=0&&x<=3
export function cleanSnapshot(raw:unknown):Snapshot|null{
 if(!record(raw)||!record(raw.plan)||!record(raw.marks)||!record(raw.checks))return null
 const {exam,subjects,minutes,start,focus,examDate}=raw.plan
 if(typeof exam!=='string'||typeof start!=='string'||typeof focus!=='string'||typeof minutes!=='number'||!Array.isArray(subjects)||
    (examDate!==undefined&&typeof examDate!=='string'))return null
 const plan={exam,subjects,minutes,start,focus,examDate}
 if(!validPlan(plan)||subjects.some(s=>/[\p{Cc}]/u.test(s)))return null
 const marks:Snapshot['marks']={},checks:Snapshot['checks']={}
 const per=subjects.length===1?1:2
 for(const [i,value] of Object.entries(raw.marks)){
  if(!/^(?:[0-9]|1[0-3])$/.test(i)||+i>=lengthOf(plan)*per||!record(value)||typeof value.done!=='boolean')return null
  const {done,pick:choice,review,finished,allocation}=value
  if(choice!==undefined&&!pick(choice))return null
  if(finished!==undefined&&(typeof finished!=='string'||!/^20\d\d-\d\d-\d\d$/.test(finished)))return null
  const mark:Progress={done,pick:choice,review:review===true,finished}
  if(allocation!==undefined){
   if(!record(allocation)||+i%per!==0)return null
   const {times,catchUp}=allocation
   if(!Array.isArray(times)||times.length!==per||times.some(t=>!Number.isInteger(t)||t<1||t>minutes))return null
   const left=minutes-times.reduce((a,b)=>a+b,0)
   if(catchUp===undefined?left!==0:typeof catchUp!=='number'||!Number.isInteger(catchUp)||catchUp<0||catchUp>=+i||left<1)return null
   mark.allocation={times,catchUp:typeof catchUp==='number'?catchUp:undefined}
  }
  marks[+i]=mark
 }
 for(const [i,value] of Object.entries(raw.checks)){
  if(!/^[0-7]$/.test(i)||+i>=subjects.length||!Array.isArray(value)||value.length>3||!value.every(pick))return null
  checks[+i]=value
 }
 return {plan,marks,checks}
}
export function sessionSummary(snapshot:Snapshot|null){
 if(!snapshot)return null
 const {plan,marks}=snapshot
 return {exam:plan.exam,start:plan.start,total:lengthOf(plan)*(plan.subjects.length===1?1:2),done:Object.values(marks).filter(m=>m.done).length}
}
export function forecastLabel(row:Forecast){
 const score=row.estimate===null?'':row.estimate+'% projected practice score. '
 return score+(row.grade?'Estimated grade '+row.grade+(row.range?' · possible band '+row.range:'')+'. ':'')+row.reason
}
export const forecastNote='Estimates use first attempts on distinct account practice questions over 90 days. They exclude planner checks, streaks and self-reported work. These estimates have not been validated against official results.'
