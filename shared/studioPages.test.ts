import {createHash} from 'node:crypto'
import {expect,it} from 'vitest'
import {createStudioPages} from '../scripts/studioPages'
import {structured} from './searchPages'

const question={topic:'Fractions',prompt:'What is one quarter of 20?',answer:'5',choices:['4','5','6','7'],reason:'Divide 20 by four. Each equal group has five items.'}
const entry={exam:'BECE',subject:'Maths',format:'short',date:'2025-12-20',seconds:24,video:'abcdefghijk',
  path:'/revision/videos/bece-maths-fractions/',examples:[question]}
const release=(articles:unknown[])=>({schema:1,version:createHash('sha256').update(JSON.stringify(articles)).digest('hex'),articles})

it('groups related Shorts without multiplying topic URLs',()=>{
  const second={...entry,video:'ABCDEFGHJKL',examples:[{...question,prompt:'What is one quarter of 24?',answer:'6',reason:'Divide 24 into four groups, giving six items per group.'}]}
  const [index,lesson]=createStudioPages(release([entry,second])).pages
  expect(index.markup).toContain(entry.path)
  expect(lesson.markup).toContain(question.reason)
  expect(lesson.markup).toContain('exam=BECE&amp;subject=Mathematics')
  expect(lesson.videoLinks).toEqual([entry,second].map(e=>'https://www.youtube.com/shorts/'+e.video))
  expect(JSON.stringify(structured(lesson))).toContain('LearningResource')
  expect((lesson.markup.match(/<details/g)||[]).length).toBe(2)
})

it('exposes a navigable lesson directory and stable question references',()=>{
  const [hub,page]=createStudioPages(release([entry])).pages
  expect(hub.markup).toContain(question.prompt)
  expect(hub.markup).toContain('href="/telegram/"')
  expect(page.markup).toContain('href="/telegram/"')
  expect(hub.markup).toContain('Basic Education Certificate Examination')
  expect(hub.markup).not.toContain(question.reason)
  expect(hub.lessons).toHaveLength(5)
  expect(JSON.stringify(structured(hub))).toContain('https://brillaprep.org'+entry.path)
  expect(page.markup).toContain('href="#question-abcdefghijk-1"')
  expect(page.markup).toContain('id="question-abcdefghijk-1"')
  expect(structured(page)['@graph']).toContainEqual(expect.objectContaining({
    '@type':'LearningResource',teaches:['Fractions'],description:page.description,
  }))
})

it('produces one eight-question workshop with escaped text',()=>{
  const workshop={...entry,format:'workshop',path:'/revision/videos/bece-maths-workshop-2025-12-01/',seconds:350,
    examples:Array.from({length:8},(_,i)=>({...question,prompt:'Is '+i+' < 10? <script>test</script>',choices:[],answer:'Yes'}))}
  const [,page]=createStudioPages(release([workshop])).pages
  expect(page.markup).not.toContain('<script>')
  expect(page.markup).toContain('Question 8')
  expect(page.markup).toContain('https://www.youtube.com/watch?v=abcdefghijk')
})

it('rejects bad releases, mismatched paths, duplicates and accidental edits to the four existing lessons',()=>{
  for(const invalid of [null,{}, {...release([entry]),articles:[]},release([entry,entry]),
    ...[{video:'9swjCsH5qvc'},{path:'/../index'},{exam:'FAKE'},{path:'/revision/videos/other/'},{examples:[]},
      {date:'2099-01-01'},{seconds:0}].map(patch=>release([{...entry,...patch}]))]){
    expect(()=>createStudioPages(invalid)).toThrow()
  }
  expect(createStudioPages(release([])).pages[0].markup).toContain('/revision/nsmq-chemistry/chemical-bonding-in-water/')
})
