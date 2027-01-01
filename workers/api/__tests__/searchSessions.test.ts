import {it,expect} from 'vitest'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {captureSearch,linkRegistration,searchReport} from '../searchSessions'
import {searchSource,validLanding} from '../../../shared/searchSession'

it('allows public landing IDs only and isolates paid and campaign clicks',()=>{
 for(const p of ['/','/science-practicals/biology/','/science-practicals/chemistry/','/science-practicals/physics/','/nsmq','/about','/schools','/contact','/editorial-standards','/study-planner','/telegram/','/revision/videos/','/revision/nsmq-chemistry/chemical-bonding-in-water/','/revision/videos/wassce-physics-heat/'])expect(validLanding(p)).toBe(true)
 for(const p of ['/register','/science-practicals/student-id/','/virtual-lab/food-tests','/contact?name=private','/telegram/private/','/schools/id','/oauth/callback','/auth','/q/code','/payment/callback','/revision/../','/?email=x','/admin'])expect(validLanding(p)).toBe(false)
 const source=(s:string)=>searchSource(new URLSearchParams(s),'https://www.google.com.gh/')
 expect(source('')).toBe('organic')
 expect(source('utm_source=google')).toBe('campaign')
 expect(source('utm_source=google&utm_medium=organic')).toBe('organic')
 expect(source('gclid=ad')).toBe('paid')
 expect(source('ref=a')).toBe('other')
})
it('reports deduplicated practice, new authenticated sign-ups and settled buyers without personal data',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,created_at TEXT,is_demo INTEGER);
 CREATE TABLE payment_transactions(user_id TEXT,status TEXT,plan_type TEXT,reference TEXT,metadata TEXT,settlement_applied_at TEXT);
 INSERT INTO users VALUES('student-x','student',CURRENT_TIMESTAMP,0);`)
 for(const file of ['636_growth_engine','653_search_sessions'])db.exec(readFileSync('database/migrations/'+file+'.sql','utf8'))
 db.exec("INSERT INTO growth_visits(id,channel,student) VALUES('v','google','student-x')")
 const d1={prepare:(sql:string)=>({bind:(...args:string[])=>({run:()=>db.prepare(sql).run(...args)}),all:()=>({results:db.prepare(sql).all()})})} as unknown as D1Database
 const s={id:crypto.randomUUID(),landing:'/nsmq',device:'mobile',source:'organic'}
 await captureSearch(d1,{...s,id:crypto.randomUUID()},'v','visit','Googlebot')
 await captureSearch(d1,{...s,landing:'/admin'},'v','visit','')
 for(const stage of ['visit','first_answer','finish','finish'])await captureSearch(d1,s,'v',stage,'')
 await linkRegistration(d1,s,'v','wrong')
 const read=async()=>JSON.parse(await (await searchReport(d1)).text()).rows
 expect(await read()).toEqual([{landing:'/nsmq',source:'organic',device:'mobile',sessions:1,starts:1,answers:1,finishes:1,registrations:0,buyers:0}])
 db.exec("UPDATE users SET created_at=CURRENT_TIMESTAMP")
 await linkRegistration(d1,s,'v','student-x')
 db.exec("INSERT INTO payment_transactions VALUES('student-x','pending','student','SUB_x','{}',CURRENT_TIMESTAMP)")
 expect((await read())[0]).toMatchObject({registrations:1,buyers:0})
 db.exec("UPDATE payment_transactions SET status='success'")
 expect((await read())[0].buyers).toBe(1)
 db.close()
})
