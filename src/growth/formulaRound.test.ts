// @vitest-environment jsdom
import {expect,it,vi} from 'vitest'
import {calculate,display,formulas,keys,working} from '../../shared/formulaBank'
import {selectRound,question} from '../../shared/formulaRound'
import {mountRound} from './formulaChallenge'
import {formulaPages} from '../../scripts/formulaPages'

it('rotates daily while keeping choices distinct and answers accurate',()=>{
 const date='2027-01-01'
 for(const track of [...keys,'mixed' as const]){
  const set=selectRound(track,date)
  expect(new Set(set).size).toBe(5)
  expect(set).toEqual(selectRound(track,date))
  expect(set).not.toEqual(selectRound(track,'2027-01-02'))
  expect(new Set(set.map(f=>f.subject))).toEqual(new Set(track==='mixed'?keys:[track]))
 }
 for(const f of formulas){
  const q=question(f,date)
  expect(q.choices).toHaveLength(4)
  expect(new Set(q.choices).size).toBe(4)
  expect(q.choices.every(x=>Number.isFinite(Number(x)))).toBe(true)
  expect(q.choices).toContain(display(calculate(f,q.values)))
  expect(working(f,q.values)).not.toMatch(/undefined|NaN|Infinity/)
 }
})

it('rejects invalid physical and mathematical inputs',()=>{
 for(const [id,values] of Object.entries({
  lens:[12,12],kelvin:[-280],choose:[3,4],permutations:[3,3.5],
  'quadratic-plus':[1,0,1],'gp-infinite':[4,-1],union:[0.5,0.7,0.1],
  'sine-rule':[5,90,100],mitosis:[21,20],'mole-fraction':[0,0],isotopes:[10,11,105]
 }))expect(calculate(formulas.find(f=>f.id===id)!,values),id).toBeNaN()
})

it('scores a deadline once, allows untimed retries and keeps a daily best',()=>{
 vi.useFakeTimers()
 vi.setSystemTime(new Date('2027-01-01T09:00:00Z'))
 try{
  localStorage.clear()
  document.body.innerHTML=formulaPages(false,[])[1].markup!
  const get=(s:string)=>document.querySelector<HTMLElement>(s)!
  const dialog=get('[data-round]') as HTMLDialogElement
  dialog.showModal=()=>{dialog.open=true}
  dialog.close=()=>{dialog.open=false;dialog.dispatchEvent(new Event('close'))}
  mountRound(get('.fb'))
  get('[data-launch]').click()
  get('[data-start]').click()
  const deck=selectRound('mixed','2027-01-01')
  const correct=(i:number)=>{
   const {correct,f}=question(deck[i],'test')
   const el=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-choices] button')).find(b=>b.textContent===(correct+' '+f.unit).trim())
   expect(el).toBeDefined()
   el!.click()
  }
  correct(0)
  get('[data-submit]').click()
  correct(1)
  vi.advanceTimersByTime(90000)
  expect(get('#fr-title').textContent).toContain('2 / 5')
  expect(get('[data-report]').textContent).toContain('Time’s up')
  expect(document.querySelectorAll('[data-solutions] details[open]')).toHaveLength(3)
  get('[data-retry]').click()
  vi.advanceTimersByTime(95000)
  expect(get('[data-time]').textContent).toBe('Untimed')
  for(let i=2;i<5;i++){correct(i);get('[data-submit]').click()}
  expect(get('#fr-title').textContent).toContain('3 / 3')
  get('[data-again]').click()
  expect(get('[data-best]').textContent).toContain('2/5')
  get('[data-start]').click()
  get('[data-exit]').click()
  expect(vi.getTimerCount()).toBe(0)
 }finally{vi.useRealTimers()}
},20000)
