import {DatabaseSync} from 'node:sqlite'
import {expect,it} from 'vitest'
import {dailySet,grade,subjectsFor} from '../../../shared/readiness'
import {warsDay,warsExams,warsWeeks,targetScore} from '../../../shared/wars'
import {videoDestination} from '../../../shared/videoGrowth'
import {warsSQL} from '../studyWeek'

it('offers 30 dated sets per subject, with days outside the campaign excluded',()=>{
  expect(['2026-12-31','2027-01-01','2027-01-30','2027-01-31'].map(warsDay)).toEqual([0,1,30,0])
  expect(warsWeeks('2026-12-31')).toEqual([])
  expect(warsWeeks('2027-01-04').map(r=>r.closed)).toEqual([false,true])
  expect(warsWeeks('2027-02-01').map(r=>r.end.slice(-2))).toEqual(['30','24','17','10','03'])
  for(const exam of warsExams)for(const subject of subjectsFor(exam)){
    const sets=new Set<string>()
    for(let i=1;i<=30;i++){
      const dayKey='2027-01-'+String(i).padStart(2,'0')
      const set=dailySet(exam,subject,dayKey)
      expect(set).toHaveLength(5)
      sets.add(JSON.stringify(set))
      expect(grade({exam,subject,dayKey,answers:set.map(q=>q.key)})?.total).toBe(5)
    }
    expect(sets.size).toBe(30)
  }
})
it('preserves old links, attribution and invitations without trusting target scores',()=>{
  const path='/q/cy2701052nc'
  const url=videoDestination(path,'?ref=aa',true,'2027-01-05')!
  expect(url).toMatch(/^\/challenge\/nsmq\/chemistry\?/)
  for(const pair of ['ref=aa','day=2027-01-05','utm_source=youtube','utm_content=y2701052nc'])expect(url).toContain(pair)
  expect(videoDestination(path,'',false,'2027-01-05')).toMatch(/^\/readiness/)
  expect(videoDestination(path,'',true,'2027-01-04')).toMatch(/^\/readiness/)
  expect(videoDestination('/q/y2701052nc','',true,'2027-01-05')).toMatch(/^\/readiness/)
  expect(['0','5','6','01','-1',null].map(targetScore)).toEqual([0,5,undefined,undefined,undefined,undefined])
})
it('limits points to eligible learner days inside a round and shares tied places',()=>{
  const db=new DatabaseSync(':memory:')
  db.exec(`CREATE TABLE schools(id,name,status);
    CREATE TABLE users(id,school_id,role,is_demo,status,is_active);
    CREATE TABLE practice_sessions(user_id,completed_at,is_demo_data,questions_count);
    INSERT INTO schools VALUES(1,'A','active'),(2,'B','active');
    INSERT INTO users SELECT value,1+(value>5),'student',0,'approved',1 FROM json_each('[1,2,3,4,5,6,7,8,9,10]');
    INSERT INTO practice_sessions SELECT id,'2025-01-01 12:30',0,3 FROM users;
    INSERT INTO practice_sessions SELECT * FROM practice_sessions;
    INSERT INTO practice_sessions SELECT id,'2025-01-02 00:00',0,5 FROM users;
    INSERT INTO practice_sessions SELECT id,'2024-12-31 23:59',0,5 FROM users;`)
  const board=()=>db.prepare(warsSQL).all('2025-01-01','2025-01-01')
  expect(board()).toEqual([{school:'A',points:5,position:1},{school:'B',points:5,position:1}])
  db.exec('UPDATE users SET is_demo=1 WHERE id=1')
  expect(board()).toEqual([{school:'B',points:5,position:1}])
  db.close()
})
