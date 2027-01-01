import {describe,it,expect} from 'vitest'
import {subjectsFor,questions} from '../../shared/readiness'
import {tracks,durations,validPlan,planWeek,dateAt,reviewDay} from './weekPlan'
import {selfStudy,studyPrompt} from './studyPrompts'

const plan={exam:'BECE',subjects:['Mathematics'],minutes:30,focus:'',start:'2027-01-01'}
describe('study week',()=>{
 it('covers every selection before repeats and respects the time limit',()=>{
  for(let size=1;size<=8;size++){
   const subjects=subjectsFor('WASSCE').slice(0,size)
   for(const minutes of durations)for(const focus of ['',...subjects]){
    const slots=planWeek({...plan,exam:'WASSCE',subjects,minutes,focus})
    const count=size===1?1:2
    expect(new Set(slots.slice(0,size).map(s=>s.subject))).toEqual(new Set(subjects))
    expect(slots.length).toBe(7*count)
    for(let d=0;d<7;d++){
     const pair=slots.slice(d*count,(d+1)*count)
     expect(new Set(pair.map(s=>s.subject)).size).toBe(count)
     expect(pair.reduce((t,x)=>t+x.minutes,0)).toBe(minutes)
     expect(pair.every(s=>s.minutes>=4&&subjects.includes(s.subject))).toBe(true)
    }
    const total=(name:string)=>slots.filter(s=>s.subject===name).reduce((sum,x)=>sum+x.minutes,0)
    if(focus&&size>1)expect(total(focus)).toBeGreaterThan(Math.max(...subjects.filter(s=>s!==focus).map(total)))
   }
  }
 })
 it('maps the public subjects and keeps custom topics out of quiz fallback',()=>{
  expect(tracks.map(e=>subjectsFor(e).length)).toEqual([5,8,4])
  for(const exam of tracks){
   for(const subject of subjectsFor(exam)){
    const qs=questions(exam,subject)
    const slots=planWeek({...plan,exam,subjects:[subject]})
    expect(slots.every(s=>qs[s.item]?.options[qs[s.item].key])).toBe(true)
    expect(new Set(slots.map(s=>s.item)).size).toBe(7)
   }
   for(const subject of [...selfStudy(exam),'My own subject']){
    expect(planWeek({...plan,exam,subjects:[subject]}).every(s=>s.item===-1)).toBe(true)
    expect(studyPrompt(exam,subject,0)).not.toBe(studyPrompt(exam,subject,1))
   }
  }
 })
 it('handles month and year rollover, repeated review and invalid dates',()=>{
  expect(dateAt('2028-02-28',1)).toBe('2028-02-29')
  expect(dateAt('2027-12-29',3)).toBe('2028-01-01')
  expect([reviewDay(0,2),reviewDay(3,2),reviewDay(5,1),reviewDay(13,2)]).toEqual([2,3,6,6])
  for(const bad of [{minutes:0},{start:'2027-02-29'},{exam:'unknown'},{subjects:[]},{subjects:['Art','Art']},{focus:'French'}])expect(validPlan({...plan,...bad})).toBeFalsy()
 })
})
