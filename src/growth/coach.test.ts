import {it,expect} from 'vitest'
import {adapted,diagnostic,evidence,streak,calendar,lessonName} from './coach'
import {validPlan,planWeek,reviewDay,type Progress} from './weekPlan'
import {questions} from '../../shared/readiness'
const plan={exam:'BECE',start:'2027-01-01',minutes:30,subjects:['English Language','Computing'],focus:''}
const slots=planWeek(plan)
it('ends before an exam and rejects too many subjects, past or invalid dates',()=>{
 expect(planWeek({...plan,examDate:'2027-01-03'})).toHaveLength(4)
 expect(reviewDay(1,2,2)).toBe(1)
 expect(validPlan({...plan,examDate:'2027-01-02',subjects:[...plan.subjects,'French']})).toBe(false)
 for(const examDate of ['2027-01-01','2027-02-29','x'])expect(validPlan({...plan,examDate})).toBe(false)
})
it('allocates time from distinct diagnostic questions, preserves sessions and shows honest bounds',()=>{
 const quiz=diagnostic(plan,0,slots)
 const checks={0:quiz.map(q=>(q.key+1)%4)}
 const model=adapted(plan,slots,{},checks,plan.start)
 expect(model.slots[0].minutes).toBe(18)
 expect(model.report[0].range).toBeNull()
 expect(model.report[0].gap).toBe(quiz[0].topic)
 const marks:Record<number,Progress>={}
 for(const i of [0,2]){
  const item=questions(plan.exam,slots[i].subject)[slots[i].item]
  expect(quiz.some(q=>q.prompt===item.prompt)).toBe(false)
  marks[i]={done:true,pick:item.key}
 }
 expect(evidence(plan,slots,marks,checks)[0].range).toEqual([20,70])
 expect(adapted(plan,slots,marks,checks,plan.start).slots[0].minutes).toBe(15)
})
it('moves unfinished work into open days exactly once, protecting budget and active blocks',()=>{
 const marks={2:{done:false,allocation:{times:[11,12],catchUp:0}}}
 const model=adapted(plan,slots,marks,{},'2027-01-02')
 expect([...model.makeUp.values()].map(x=>x.index)).toEqual([0,1])
 for(let d=1;d<7;d++)expect(model.slots[2*d].minutes+model.slots[2*d+1].minutes+(model.makeUp.get(d)?.minutes||0)).toBe(30)
 expect(adapted(plan,slots,{}, {},'2027-01-08').backlog).toBe(14)
 expect(streak({0:{done:true,finished:plan.start},1:{done:true,finished:plan.start}},plan.start)).toBe(1)
})
it('limits tutor hints to public items and calendar output to escaped events',()=>{
 expect(lessonName('#coach-WASSCE-9-x')).toMatch(/Government/)
 expect(lessonName('#coach-BECE-2-0')).toMatch(/English Language/)
 expect(lessonName('#coach-BECE-99-0')).toBe('')
 expect(lessonName('#coach-BECE-2-secret')).toBe('')
 const raw=calendar(plan,['French,\nBEGIN:VEVENT','Twi '.repeat(60)],'17:00')
 expect(raw.split('\r\n').filter(line=>line==='BEGIN:VEVENT')).toHaveLength(2)
 expect(raw).toContain('DTSTART:20270101T170000Z')
 expect(raw).toContain('TRIGGER:-PT5M')
 expect(raw.split('\r\n').every(line=>new TextEncoder().encode(line).length<=75)).toBe(true)
 expect(()=>calendar(plan,[],'25:10')).toThrow()
})
