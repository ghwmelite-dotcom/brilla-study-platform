import {readFileSync} from 'node:fs';
import Database from 'better-sqlite3';
import {sign} from 'hono/jwt';
import {expect,it} from 'vitest';
import worker from '../index';

it('limits goal changes to the current student and rejects stale edits across devices',async()=>{
  const sql=new Database(':memory:');
  sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY, role TEXT, status TEXT DEFAULT 'approved',
    is_active INTEGER DEFAULT 1, session_version INTEGER DEFAULT 0, email TEXT, name TEXT);
    INSERT INTO users(id,role) VALUES ('a','student'), ('b','student'), ('staff','teacher');`);
  sql.exec(readFileSync('database/migrations/648_student_daily_goals.sql','utf8'));
  const DB={prepare(query:string){
    return {bind(...args:unknown[]){
      return {
        first:()=>sql.prepare(query).get(...args)??null,
        run:()=>({meta:{changes:sql.prepare(query).run(...args).changes}}),
      };
    }};
  }} as unknown as D1Database;
  const JWT_SECRET='test-only';
  const call=async(userId:string,body?:object)=>worker.fetch(new Request('http://x/api/growth/daily-goal',{
    method:body?'PUT':'GET',body:JSON.stringify(body),
    headers:userId?{Authorization:'Bearer '+await sign({userId},JWT_SECRET),'Content-Type':'application/json'}:{},
  }),{DB,JWT_SECRET});
  const request={account:'a',goal:10,version:null};
  try {
    expect((await call('')).status).toBe(401);
    expect((await call('staff')).status).toBe(403);
    expect((await call('b',request)).status).toBe(403);
    expect((await call('a',{...request,goal:7})).status).toBe(400);
    expect((await call('a',{...request,pad:'x'.repeat(513)})).status).toBe(400);
    const first=await call('a',request);
    expect(first.status).toBe(200);
    expect(first.headers.get('cache-control')).toContain('no-store');
    const {data}=await first.json() as {data:{goal:number;version:string}};
    expect(data.goal).toBe(10);
    expect((await call('a',request)).status).toBe(409);
    expect(await (await call('b')).json()).toEqual({success:true,account:'b',data:null});
    expect((await call('a',{...request,goal:5,version:data.version})).status).toBe(200);
    const stale=await call('a',{...request,version:data.version});
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({code:'GOAL_CONFLICT',data:{goal:5}});
    expect(await (await call('a')).json()).toMatchObject({account:'a',data:{goal:5}});
  } finally {sql.close();}
});
