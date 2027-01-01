import {questions,subjectsFor} from '../../shared/readiness'
import {dateAt, daysBetween, lengthOf, type Progress,type Settings,type Slot} from './weekPlan'
import {selfStudy} from './studyPrompts'

export type Checks=Record<number,number[]>
type Marks=Record<number,Progress>
export function catalogue(exam:string){
 return [...subjectsFor(exam),...selfStudy(exam)]
}
// Only public catalogue positions cross page boundaries. Never send learner text or results.
export function lessonName(hash:string){
 const match=/^#coach-(BECE|NSMQ|WASSCE)-(\d{1,2})-(\d|x)$/.exec(hash)
 if(!match)return ''
 const [,exam,index,item]=match
 const subject=catalogue(exam)[+index]
 if(!subject)return ''
 if(item==='x')return subject+' ('+exam+')'
 if(!subjectsFor(exam).includes(subject))return ''
 const q=questions(exam,subject)[+item]
 return q?q.topic+' ('+exam+' '+subject+')':''
}
export function diagnostic(plan:Settings,index:number,slots:Slot[]){
 const name=plan.subjects[index]
 if(!subjectsFor(plan.exam).includes(name))return []
 const used=new Set(slots.filter(s=>s.subject===name).map(s=>s.item))
 return questions(plan.exam,name).filter((_,i)=>!used.has(i)).slice(0,3)
}
export function evidence(plan:Settings,slots:Slot[],marks:Marks,checks:Checks){
 return plan.subjects.map((subject,index)=>{
  const bank=subjectsFor(plan.exam).includes(subject)?questions(plan.exam,subject):[]
  const items=diagnostic(plan,index,slots)
  const answers:{ok:boolean;topic:string}[]=[]
  const record=(q:typeof bank[number],pick?:number)=>{
   if(q&&pick!==undefined&&[0,1,2,3].includes(pick))answers.push({ok:pick===q.key,topic:q.topic})
  }
  items.forEach((q,j)=>record(q,checks[index]?.[j]))
  let left=items.length-answers.length
  slots.forEach((slot,i)=>{
   if(slot.subject!==subject||slot.item<0)return
   if(marks[i]?.pick===undefined)left++
   record(bank[slot.item],marks[i]?.pick)
  })
  const total=answers.length,correct=answers.filter(a=>a.ok).length
  const gap=answers.find(a=>!a.ok)?.topic
  // The range bounds possible first-attempt results, including remaining items.
  const pct=(n:number)=>Math.round(n*100/(total+left))
  const range=total>=5?[pct(correct),pct(correct+left)]:null
  return {subject,total,correct,left,gap,range,hasQuiz:!!bank.length,need:(total-correct)/(total+1)}
 })
}
export function adapted(plan:Settings,base:Slot[],marks:Marks,checks:Checks,today:string){
 const slots=base.map(slot=>({...slot}))
 const report=evidence(plan,base,marks,checks)
 const count=plan.subjects.length===1?1:2
 const first=Math.max(0,daysBetween(plan.start,today))
 const last=lengthOf(plan)
 const missed=slots.map((_,i)=>i).filter(i=>i<first*count&&!marks[i]?.done)
 const makeUp=new Map<number,{index:number;minutes:number}>()
 const changes=new Map<number,string>()
 const reserved=new Set<number>()
 for(let d=0;d<last;d++){
  const i=count*d
  const allocation=marks[i]?.allocation
  if(!allocation)continue
  const {times,catchUp}=allocation
  if(!Array.isArray(times)||times.length!==count||times.some(n=>!Number.isInteger(n)||n<1))continue
  const remaining=plan.minutes-times.reduce((a,b)=>a+b,0)
  if(catchUp!==undefined){
   if(!Number.isInteger(catchUp)||catchUp<0||catchUp>=i||remaining<1)continue
   if(d>=first||marks[catchUp]?.done){
    reserved.add(catchUp)
    makeUp.set(d,{index:catchUp,minutes:remaining})
   }else continue
  }else if(remaining!==0)continue
  times.forEach((n,j)=>slots[i+j].minutes=n)
 }
 for(let j=missed.length-1;j>=0;j--)if(reserved.has(missed[j]))missed.splice(j,1)
 for(let d=first;d<last;d++){
  const i=count*d
  const pair=slots.slice(i,i+count)
  if(marks[i]?.allocation||pair.some((_,j)=>marks[i+j]?.done||marks[i+j]?.pick!==undefined))continue
  if(count===2&&!plan.focus){
   const need=pair.map(s=>report.find(r=>r.subject===s.subject)!.need)
   if(need[0]!==need[1]){
    const j=need[0]>need[1]?0:1
    pair[j].minutes=Math.min(plan.minutes-4,Math.ceil(plan.minutes*.6))
    pair[1-j].minutes=plan.minutes-pair[j].minutes
    changes.set(d,pair[j].subject)
   }
  }
  const index=missed.shift()
  if(index!==undefined){
   const minutes=Math.min(15,Math.max(2,Math.floor(plan.minutes/4)))
   for(let n=0;n<minutes;n++)pair.reduce((a,b)=>a.minutes>b.minutes?a:b).minutes--
   makeUp.set(d,{index,minutes})
  }
 }
 return {slots,report,makeUp,changes,backlog:missed.length}
}
export function streak(marks:Marks,today:string){
 const dates=new Set(Object.values(marks).filter(m=>m.done).map(m=>m.finished))
 const end=dates.has(today)?today:dateAt(today,-1)
 let n=0
 while(dates.has(dateAt(end,-n)))n++
 return n
}
const clean=(s:string)=>s.replace(/\p{Cc}/gu,' ').replace(/([\\,;])/g,'\\$1')
function fold(s:string){
 const encoder=new TextEncoder()
 let text='',size=0
 for(const c of s){
  const bytes=encoder.encode(c).length
  if(size+bytes>75){text+='\r\n ';size=1}
  text+=c
  size+=bytes
 }
 return text
}
export function calendar(plan:Settings,lines:string[],time:string,now=new Date()){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Choose a reminder time')
 const stamp=now.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const events=lines.flatMap((line,i)=>{
  const date=dateAt(plan.start,i).replace(/-/g,'')
  return ['BEGIN:VEVENT','UID:brilla-week-'+date+'@brillaprep.org','DTSTAMP:'+stamp,'DTSTART:'+date+'T'+time.replace(':','')+'00Z',
   'DURATION:PT'+plan.minutes+'M','SUMMARY:Brilla Prep '+plan.exam+' study session','DESCRIPTION:'+clean(line)+'\\nhttps://brillaprep.org/study-planner',
   'BEGIN:VALARM','TRIGGER:-PT5M','ACTION:DISPLAY','DESCRIPTION:Study with Brilla Prep','END:VALARM','END:VEVENT']
 })
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Brilla Prep//Study Coach//EN',...events,'END:VCALENDAR',''].map(fold).join('\r\n')
}
