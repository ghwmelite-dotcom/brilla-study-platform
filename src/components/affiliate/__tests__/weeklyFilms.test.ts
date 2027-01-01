import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {baseline} from '../../../../shared/calendar'
import {weekOf, weeklyFilms} from '../weeklyFilms'
import {partnerPromo,checkedSource} from '../promoKit'

const sample={role:'Tutor',quote:'A synthetic fixture used for testing only.',from:'2027-01-01',through:'2027-01-03'}
describe('Partner Hub weekly campaigns',()=>{
 it('rotates at Monday 00:00 in Accra across year boundaries',()=>{
   const first=weekOf('2027-01-01')
   expect(first).toEqual({start:'2026-12-28',end:'2027-01-03',number:0,next:'2027-01-04'})
   expect(weekOf('2027-01-03')).toEqual(first)
   expect(weekOf(first.next).number).toBe(1)
   expect(weeklyFilms('2027-01-03',[]).map(x=>x.story.headline)).not.toEqual(weeklyFilms(first.next,[]).map(x=>x.story.headline))
 })
 it('only counts down to a future confirmed window and stamps the as-of date',()=>{
    const [bece,wassce]=weeklyFilms('2027-01-01',baseline)
    expect(bece.story.badge).toMatch(/124 days to BECE.*1 Jan 2027/)
    expect(wassce.story.badge).not.toMatch(/days/)
    expect(weeklyFilms('2027-05-04',baseline)[0].story.badge).toContain('1 day to BECE')
    for(const date of ['2027-05-05','2027-05-06','2028-01-01'])expect(weeklyFilms(date,baseline)[0].story.badge).toBe('Exam practice')
    for(const rows of [[],[{...baseline[0],source:'https://invalid.example/'}]])expect(weeklyFilms('2027-01-01',rows)[0].story.badge).toBe('Exam practice')
 })
 it('has one unambiguous answer per quiz and 52 distinct prompts per exam',()=>{
   const questions=[new Set(),new Set(),new Set()]
   for(let w=0;w<160;w++){
     const date=new Date(Date.UTC(2027,0,1+7*w)).toISOString().slice(0,10)
     const films=weeklyFilms(date,[],[])
     expect(films.length).toBe(5)
     films.slice(0,3).forEach(({answer,story},i)=>{
       expect(new Set(story.choices).size).toBe(3)
       expect(story.choices![story.correct!]).toBe(answer)
       expect(story.solution!.endsWith(answer)).toBe(true)
       if(w<52) questions[i].add(story.lines[0])
     })
   }
   expect(questions.map(x=>x.size)).toEqual([52,52,52])
 })
 it('only uses the limited, approved testimonial window and role',()=>{
   expect(weeklyFilms('2027-01-02',[],[sample])[5].story.headline).toBe(sample.quote)
   expect(weeklyFilms('2027-01-04',[],[sample])).toHaveLength(5)
   expect(weeklyFilms('2026-12-31',[],[sample])).toHaveLength(5)
   expect(weeklyFilms('2027-01-02',[],[{...sample,role:'Learner'}])).toHaveLength(5)
 })
 it('verifies every weekly soundtrack and binds personal referral and disclosure',async()=>{
   const films=weeklyFilms('2027-01-01',baseline,[sample])
   for (const film of films){
     const promo=partnerPromo(film,{referralCode:'DEMO55',referralLink:'https://brillaprep.org/ref/DEMO55'},true)!
     expect(promo.caption).toContain('Paid partnership')
     expect(promo.caption).toContain('DEMO55')
     expect(promo.duration-promo.end).toBe(6)
     const source=new Blob([readFileSync('public'+promo.path+'.m4a')])
     expect(await checkedSource(source,promo)).toBe(source)
   }
 })
})
