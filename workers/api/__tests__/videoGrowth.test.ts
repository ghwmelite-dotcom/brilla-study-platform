import {it,expect} from 'vitest';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {videoVisit,videoReport} from '../videoGrowth';
import {recordVisit} from '../growth';
import {videoDestination,decodeVideo,videoCode} from '../../../shared/videoGrowth';
import {questions,subjectsFor} from '../../../shared/readiness';

it('maps every generated track to ten questions, validates the date and keeps referral priority',()=>{
 for(const t of 'bm bs be bc bd nm nc np nb wm ws we wd'.split(' ')){
  const code='y2701051'+t;
  const link=decodeVideo(code)!;
  expect(subjectsFor(link.exam)).toContain(link.subject);
  expect(questions(link.exam,link.subject)).toHaveLength(10);
  const url=new URL(videoDestination('/q/'+code,'?ref=A_01')!,'https://www.brillaprep.org');
  expect(url.searchParams.get('ref')).toBe('A_01');
  expect(url.searchParams.get('utm_source')).toBe('youtube');
  expect(url.searchParams.get('subject')).toBe(link.subject);
 }
 expect(videoCode('2026-12-31-1300','NSMQ','Chemistry')).toBe('2612312nc');
 for(const path of ['/q/t2602311bm','/q/f2612311bc','/q/v2612314wm','/q/y2612311zzz','/q/../../admin'])expect(videoDestination(path,'')).toBeUndefined();
});
it('counts unique link visits, matches first video before signup and excludes unsettled and test payments',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,created_at TEXT,is_demo INTEGER);
 CREATE TABLE payment_transactions(user_id TEXT,status TEXT,plan_type TEXT,reference TEXT,metadata TEXT,settlement_applied_at TEXT);
 INSERT INTO users VALUES('s','student',datetime('now','+2 minutes'),0);
 INSERT INTO payment_transactions VALUES ('s','pending','student','SUB_1','{}',CURRENT_TIMESTAMP),
 ('s','success','student','SUB_2','{"oneOffLiveTest":true}',datetime('now','+4 minutes')),
 ('s','success','student','SUB_3','{}',datetime('now','-1 day'));`);
 for(const f of ['636_growth_engine','652_video_growth'])sql.exec(readFileSync('database/migrations/'+f+'.sql','utf8'));
 const db={prepare:(s:string)=>({bind:(...a:string[])=>({run:()=>sql.prepare(s).run(...a),all:()=>({results:sql.prepare(s).all(...a)})})})} as unknown as D1Database;
 const id=crypto.randomUUID(),channel='direct';
 const send=(video:string,stage:string,ua='Browser')=>videoVisit(db,{id,channel,stage,video},ua);
 const report=async()=>{
   const r=await videoReport(db,new URLSearchParams({day:'2026-12-31-0900',exam:'BECE',subject:'Maths'}));
   const data=await r.json();expect(JSON.stringify(data)).not.toContain(id);return data.channels;
 };
 expect(await send('invalid','visit')).toBe(false);
 await send('v2612311bm','visit','Googlebot');
 await recordVisit(db,{id,channel,stage:'visit'});
 await send('y2612311bm','finish');
 await send('y2612311bm','start');
 await send('y2612311bm','finish');
 await send('t2612311bm','visit');
 await recordVisit(db,{id},'s');
 const rows=await report();
 expect(rows[0]).toMatchObject({visits:1,starts:0,registrations:0});
 expect(rows[1]).toMatchObject({visits:1,starts:1,finishes:1,registrations:1,buyers:0});
 expect(rows[3].visits).toBe(0);
 expect(sql.prepare('SELECT channel FROM growth_visits').get()?.channel).toBe('direct');
 sql.exec("UPDATE payment_transactions SET status='success',settlement_applied_at=datetime('now','+3 minutes')");
 expect((await report())[1].buyers).toBe(1);
 expect(await videoVisit(db,{id:crypto.randomUUID(),channel:'youtube',stage:'visit'},'')).toBe(true);
});
