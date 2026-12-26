import Database from 'better-sqlite3';
import { expect,it,vi } from 'vitest';
import { runGrowthWatch, start, watchKey } from '../growth-watch';

function setup(){
  const sql=new Database(':memory:');
  sql.exec(`
    CREATE TABLE users(id,role,is_demo,created_at);
    CREATE TABLE growth_visits(first_seen,started,finished,student);
    CREATE TABLE practice_sessions(user_id,completed_at,questions_count,is_demo_data);
    CREATE TABLE user_trials(user_id,started_at);
    CREATE TABLE payment_transactions(user_id,reference,plan_type,status,metadata,settlement_applied_at);
    INSERT INTO users VALUES ('private','student',0,'2026-12-26 14:00'),('demo','student',1,'2026-12-26 14:00');
    INSERT INTO growth_visits VALUES ('2026-12-26 13:20:00','2026-12-26 13:25','2026-12-26 13:30','private');
    INSERT INTO practice_sessions VALUES ('private','2026-12-26 14:10',2,0),('private','2026-12-27 13:20',1,0),
      ('demo','2026-12-26 14:10',1,0),('private','2027-01-02 13:20',2,0);
    INSERT INTO user_trials VALUES ('private','2026-12-26 14:20');
    INSERT INTO payment_transactions VALUES
      ('private','SUB_1','student','pending',NULL,'2026-12-26 14:30'),
      ('private','SUB_2','student','success','{"oneOffLiveTest":1}','2026-12-26 14:30'),
      ('private','SUB_3','student','refunded',NULL,'2026-12-26 14:30'),
      ('private','SUB_4','student','success',NULL,'2026-12-28 14:30');
  `);
  const db={prepare(q:string){
    const stmt=sql.prepare(q);
    expect(stmt.readonly).toBe(true);
    return {bind:(from:string,to:string)=>({first:()=>stmt.get({'1':from,'2':to})})};
  }} as unknown as D1Database;
  let saved='';
  const kv={get:async()=>saved?JSON.parse(saved):null,put:vi.fn(async(k:string,v:string)=>{
    expect(k).toBe(watchKey);saved=v;
  })};
  const send=vi.fn(async (_subject:string,_body:string,_key:string)=>true);
  const tick=(hours:number)=>runGrowthWatch(db,kv as unknown as KVNamespace,start+hours*3600000,send);
  return {sql,kv,tick,send};
}
it('writes only aggregate checkpoints, respects boundaries and finishes once',async()=>{
  const {sql,kv,tick,send}=setup();
  await tick(-1);
  expect(kv.put).not.toHaveBeenCalled();
  await tick(0);
  await tick(0.5);
  expect(kv.put).toHaveBeenCalledTimes(1);
  for(let i=1;i<=7;i++)await tick(i*24);
  await tick(169);
  await tick(193);
  expect(send).toHaveBeenCalledTimes(7);
  expect(send.mock.calls[0][1]).toContain('Settled buyers: 0');
  expect(send.mock.calls[0][1]).toContain('sessions: 1');
  expect(send.mock.calls[6][1]).toContain('sessions: 2');
  expect(send.mock.calls[6][1]).toContain('converted: 1/1');
  expect(send.mock.calls[6][1]).toContain('Previous 7 days');
  expect(JSON.stringify(kv.put.mock.calls)).not.toContain('private');
  sql.close();
});
it('recovers missed periods and retries a failed report with the same delivery key',async()=>{
  const {sql,tick,send}=setup();
  send.mockResolvedValueOnce(false);
  await expect(tick(49)).rejects.toThrow('not accepted');
  await tick(50);
  await tick(51);
  expect(send.mock.calls[0]).toEqual(send.mock.calls[1]);
  expect(send.mock.calls[2][0]).toContain('2/7');
  sql.close();
});
