import {daily, dayIndex} from '../../shared/community-daily';
import {recommend,type History} from '../../shared/minute';

export const isoDay=(now:number)=>new Date(now).toISOString().slice(0,10);
export async function studentForChat(db:D1Database,chat:string) {
  return (await db.prepare(`SELECT u.id FROM telegram_links l JOIN users u ON u.id=l.user_id
    WHERE l.chat_id=? AND l.stale=0 AND u.is_active=1 AND u.status='approved'
    AND u.role='student' AND coalesce(u.is_demo,0)=0`).bind(chat).first<{id:string}>())?.id;
}

async function sign(key:BufferSource,message:string) {
  const h=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return crypto.subtle.sign('HMAC',h,new TextEncoder().encode(message));
}
export async function miniChat(raw:unknown,token?:string,now=Date.now()) {
  if(typeof raw!=='string'||!token||raw.length>8192)return;
  const params=new URLSearchParams(raw);
  const fields:string[]=[];
  let duplicate=false;
  params.forEach((v,k)=>{
    if(params.getAll(k).length!==1)duplicate=true;
    if(k!=='hash') fields.push(k+'='+v);
  });
  const hash=params.get('hash')||'';
  const age=now/1000-Number(params.get('auth_date'));
  if(duplicate||!Number.isFinite(age)||age>900||age< -30||!/^[0-9a-f]{64}$/.test(hash))return;
  const key=await sign(new TextEncoder().encode('WebAppData'),token);
  const h=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('HMAC',h,Uint8Array.from(hash.match(/../g)!,v=>parseInt(v,16)),new TextEncoder().encode(fields.sort().join('\n'))))return;
  try {
    const user=JSON.parse(params.get('user')||'null');
    if(Number.isSafeInteger(user?.id)&&user.id>0&&!user.is_bot)return String(user.id);
  } catch { return; }
}

export async function plan(db:D1Database,id:string,now=Date.now()){
  const row=await db.prepare(`SELECT coalesce(p.exam,upper(e.slug),'') exam,u.xp_points xp,u.streak_days streak,
    p.compete,p.remind,l.chat_id IS NOT NULL linked,u.subscription_tier_id tier
    FROM users u LEFT JOIN exam_types e ON e.id=u.primary_exam_type_id
    LEFT JOIN minute_preferences p ON p.student=u.id LEFT JOIN telegram_links l ON l.user_id=u.id AND l.stale=0
    WHERE u.id=? AND u.is_active=1 AND u.status='approved' AND u.role='student' AND coalesce(u.is_demo,0)=0`)
    .bind(id).first<{exam:string;xp:number;streak:number;compete:number;remind:number;linked:number;tier:string}>();
  if(!row)return;
  const history=(await db.prepare('SELECT exercise,correct,day FROM minute_attempts WHERE student=? ORDER BY day DESC LIMIT 14')
    .bind(id).all<History & {day:string}>()).results;
  const today=history.find(h=>h.day===isoDay(now));
  return {exam:row.exam,xp:row.xp,streak:row.streak,linked:!!row.linked,compete:!!row.compete,remind:!!row.remind,
    index:today?.exercise??recommend(row.exam,history,now),done:!!today,correct:!!today?.correct,
    suggest:row.tier==='tier_free'&&history.filter(h=>!h.correct).length>=2};
}

export async function saveMinute(db:D1Database,id:string,i:number,choice:number,source:'web'|'bot'|'mini',now=Date.now()){
  if(!Number.isInteger(i)||!daily[i]||!Number.isInteger(choice)||choice<0||choice>2)return;
  const state=await plan(db,id,now);
  if(!state||state.done||![state.index,dayIndex(now)].includes(i))return;
  const receipt=crypto.randomUUID(),day=isoDay(now),correct=Number(daily[i].key===choice);
  const result=await db.batch([
    db.prepare(`INSERT INTO minute_attempts(student,day,exercise,correct,source,receipt)
      VALUES(?,?,?,?,?,?) ON CONFLICT(student,day) DO NOTHING`).bind(id,day,i,correct,source,receipt),
    db.prepare(`UPDATE users SET xp_points=coalesce(xp_points,0)+?,
      streak_days=CASE WHEN date(streak_last_activity)=? THEN streak_days
        WHEN date(streak_last_activity)=date(?,'-1 day') OR streak_freeze_active=1 THEN coalesce(streak_days,0)+1 ELSE 1 END,
      streak_freeze_active=CASE WHEN date(streak_last_activity)=? THEN streak_freeze_active ELSE 0 END,
      streak_last_activity=? WHERE id=? AND EXISTS(SELECT 1 FROM minute_attempts WHERE receipt=?)`)
      .bind(correct?5:1,day,day,day,day,id,receipt),
    db.prepare('UPDATE users SET longest_streak=max(coalesce(longest_streak,0),streak_days) WHERE id=? AND EXISTS(SELECT 1 FROM minute_attempts WHERE receipt=?)').bind(id,receipt)
  ]);
  return result[0].meta.changes ? (correct?5:1) : 0;
}
export async function preferences(db:D1Database,id:string,body:{exam?:string;compete?:boolean;remind?:boolean}){
  if(!body||typeof body!=='object'||Array.isArray(body))return false;
  const {exam,compete,remind}=body;
  if(exam!==undefined&&!['BECE','WASSCE'].includes(exam))return false;
  if([compete,remind].some(b=>b!==undefined&&typeof b!=='boolean'))return false;
  if(remind&&!(await plan(db,id))?.linked)return false;
  await db.prepare(`INSERT INTO minute_preferences(student,exam,compete,remind) VALUES(?,?,coalesce(?,0),coalesce(?,0))
    ON CONFLICT(student) DO UPDATE SET exam=coalesce(excluded.exam,exam),compete=coalesce(?,compete),remind=coalesce(?,remind)`)
    .bind(id,exam??null,compete??null,remind??null,compete??null,remind??null).run();
  return true;
}
export async function summary(db:D1Database,id:string,now=Date.now()){
  const state=await plan(db,id,now);
  if(!state)return;
  const monday=isoDay(now-((new Date(now).getUTCDay()+6)%7)*86400000);
  const week=await db.prepare('SELECT count(*) days,coalesce(sum(correct),0) score FROM minute_attempts WHERE student=? AND day BETWEEN ? AND ?')
    .bind(id,monday,isoDay(now)).first<{days:number;score:number}>();
  const leaders=state.compete?(await db.prepare(`SELECT score,count(*) players FROM (
    SELECT sum(a.correct) score FROM minute_attempts a JOIN minute_preferences p ON p.student=a.student
    JOIN users u ON u.id=a.student WHERE p.compete=1 AND a.day BETWEEN ? AND ? AND u.status='approved'
    AND u.is_active=1 AND u.role='student' AND coalesce(u.is_demo,0)=0 GROUP BY a.student
  ) GROUP BY score ORDER BY score DESC`).bind(monday,isoDay(now)).all<{score:number;players:number}>()).results:[];
  const rank=state.compete&&week?.days?1+leaders.reduce((n,l)=>n+(l.score>week.score?l.players:0),0):null;
  return {...state,week:week?.days??0,leaders,rank};
}

// Dedicated trigger only. Never invoked by payment or growth monitoring.
export async function reminders(db:D1Database,now:number,send:(id:string,text:string)=>Promise<boolean>){
  if(new Date(now).getUTCHours()!==18)return 0;
  const day=isoDay(now);
  const {results}=await db.prepare(`SELECT p.student FROM minute_preferences p JOIN telegram_links l ON l.user_id=p.student
    JOIN users u ON u.id=p.student WHERE p.remind=1 AND l.stale=0 AND u.status='approved' AND u.is_active=1
    AND u.role='student' AND coalesce(u.is_demo,0)=0 AND p.last_reminder IS NOT ?
    AND NOT EXISTS (SELECT 1 FROM minute_attempts WHERE student=p.student AND day=?)
    ORDER BY p.last_reminder,p.student LIMIT 10`).bind(day,day).all<{student:string}>();
  let count=0;
  for(const {student} of results){
    const state=await plan(db,student,now);
    if(!state?.linked||!state.remind||state.done)continue;
    const claim=await db.prepare(`UPDATE minute_preferences SET last_reminder=? WHERE student=? AND remind=1 AND last_reminder IS NOT ?
      AND NOT EXISTS(SELECT 1 FROM minute_attempts WHERE student=? AND day=?)`).bind(day,student,day,student,day).run();
    if(!claim.meta.changes)continue;
    const {exam,topic}=daily[state.index];
    if(await send(student,`Study Minute · ${exam}\n\nReady for ${topic}? Send /quiz to practise.\n\nTurn reminders off in your BrillaPrep dashboard.`))count++;
  }
  return count;
}

export async function minuteReport(db:D1Database){
  const rows=await db.prepare(`WITH activity AS (
    SELECT a.student,a.source,min(a.created_at) first_seen,count(*) attempts,sum(a.correct) correct
    FROM minute_attempts a JOIN users u ON a.student=u.id WHERE a.created_at>=datetime('now','-30 days')
    AND u.role='student' AND coalesce(u.is_demo,0)=0 GROUP BY a.student,a.source
  ), buyers AS (
    SELECT user_id,min(datetime(settlement_applied_at)) paid FROM payment_transactions
    WHERE plan_type='student' AND reference GLOB 'SUB_*' AND status='success' AND settlement_applied_at IS NOT NULL
    AND refunded_at IS NULL AND CASE WHEN json_valid(metadata) THEN coalesce(json_extract(metadata,'$.oneOffLiveTest'),0)=0 ELSE 1 END
    GROUP BY user_id
  ) SELECT source,count(*) students,sum(attempts) attempts,sum(correct) correct,
    sum(CASE WHEN nullif(u.referred_by,'') IS NOT NULL THEN 1 ELSE 0 END) referred,
    sum(CASE WHEN paid>=first_seen THEN 1 ELSE 0 END) converted
    FROM activity a JOIN users u ON a.student=u.id LEFT JOIN buyers b ON b.user_id=a.student GROUP BY source`).all();
  return rows.results;
}
