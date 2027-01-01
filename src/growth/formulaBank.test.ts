// @vitest-environment jsdom
import {expect,it} from 'vitest'
import {calculate,formulas} from '../../shared/formulaBank'
import {formulaPages} from '../../scripts/formulaPages'
import {validLanding} from '../../shared/searchSession'
import {subjectsFor} from '../../shared/readiness'

it('checks all worked answers and independent exercises',()=>{
 const results=[
  [12,9],[5,8],[18,75],[36,28],[24,4.5],[2,3],[200,300],[400,1200],[2000,2000],[6,16],[2,4],[42000,12000],
  [5,13],[25*Math.PI,9*Math.PI],[25,-25],[20,42],[7,12],[23,28],[3,-2],[60,120],[200,240],[90*Math.PI,20*Math.PI],[1,9],[720,1080],
  [1,.5],[.25,.5],[4,5.85],[3,4],[80,75],[.4,.25],[12,18],[48,5.6],[40,30],[4,3],[240,300],[90,70],
  [200,500],[400,150],[20,-10],[4,12],[70,75],[200,150],[10,8],[400,540],[.5,.3],[180,160],[90,90],[2,3]
 ]
 expect(new Set(formulas.map(f=>f.id)).size).toBe(results.length)
 formulas.forEach((f,i)=>results[i].forEach((answer,n)=>expect(calculate(f,f.fields.map(row=>row[n+1] as number)),f.id).toBeCloseTo(answer,7)))
})
it('rejects invalid units, denominators and counts',()=>{
 for(const [id,values] of Object.entries({speed:[50,0],ph:[-1],polygon:[2],mean:[22,2.5],capture:[40,30,31],dilution:[1,2,1],purity:[10,5],force:[1,Infinity]}))
  expect(calculate(formulas.find(f=>f.id===id)!,values)).toBeNaN()
})
it('keeps public routes narrow, covers subjects and supports keyboard study',async()=>{
 const pages=formulaPages(false,[])
 expect(pages).toHaveLength(6)
 expect(pages.every(p=>validLanding(p.path))).toBe(true)
 expect(validLanding('/formulas/student-id/')).toBe(false)
 expect(pages[0].markup).not.toContain('waterlogging-and-drainage')
 document.body.innerHTML=pages[1].markup!
 for(const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="/readiness?"]')){
  const q=new URL(a.href).searchParams
  expect(subjectsFor(q.get('exam')!)).toContain(q.get('subject'))
 }
 await import('./formulaTools')
 const get=(s:string)=>document.querySelector<HTMLElement>(s)!
 const search=get('input[type=search]') as HTMLInputElement
 search.value='ohms law'
 search.dispatchEvent(new Event('input'))
 expect(document.querySelectorAll('[data-item]:not([hidden])')).toHaveLength(1)
 get('#ohms-law [data-save]').click()
 get('[data-clear]').click()
 get('[data-saved]').click()
 expect(get('[data-item]:not([hidden])').id).toBe('ohms-law')
 const detail=get('#ohms-law details') as HTMLDetailsElement
 detail.open=true
 detail.dispatchEvent(new Event('toggle'))
 get('#ohms-law form button').click()
 expect(get('#ohms-law form [role=status]').textContent).toContain('12 V')
 get('#ohms-law [data-tools]>button').click()
 const answer=get('#ohms-law input:not([readonly])') as HTMLInputElement
 answer.value='9'
 get('#ohms-law form button').click()
 expect(get('#ohms-law form [role=status]').textContent).toContain('Correct')
})
