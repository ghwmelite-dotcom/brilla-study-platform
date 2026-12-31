import {validLanding,searchSources} from '../../shared/searchSession'
function isSession(s:unknown):s is {id:string;landing:string;source:string;device:string}{
 if(!s||typeof s!=='object')return false
 const {id,landing,source,device}=s as Record<string,unknown>
 return typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)&&
  validLanding(landing)&&searchSources.some(x=>source===x)&&(device==='mobile'||device==='desktop')
}
export async function captureSearch(db:D1Database,session:unknown,visit:string,stage:string,agent:string){
 if(!isSession(session)||/bot\b|crawler|spider|headlesschrome|lighthouse|preview/i.test(agent))return
 const {id,landing,source,device}=session
 const finish=Number(stage==='finish')
 const answer=Number(stage==='first_answer'||finish===1)
 await db.prepare(`INSERT INTO search_sessions(id,visit,landing,source,device,started,answered,finished)
 VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET started=max(started,excluded.started),
 answered=max(answered,excluded.answered),finished=max(finished,excluded.finished)
 WHERE visit=excluded.visit AND (started<excluded.started OR answered<excluded.answered OR finished<excluded.finished)`)
 .bind(id,visit,landing,source,device,Number(stage==='start'||answer===1),answer,finish).run()
}
export async function linkRegistration(db:D1Database,session:unknown,visit:string,student:string){
 if(!isSession(session))return
 await db.prepare(`UPDATE OR IGNORE search_sessions SET registered=1 WHERE id=? AND visit=? AND registered=0
 AND EXISTS(SELECT 1 FROM growth_visits v JOIN users u ON v.student=u.id WHERE v.id=search_sessions.visit
 AND u.id=? AND u.role='student' AND coalesce(u.is_demo,0)=0 AND datetime(u.created_at) BETWEEN
 search_sessions.entered AND CURRENT_TIMESTAMP)`).bind(session.id,visit,student).run()
}
export async function searchReport(db:D1Database){
 const data=await db.prepare(`WITH sessions AS (
 SELECT s.*,v.student FROM search_sessions s JOIN growth_visits v ON v.id=s.visit
 WHERE s.entered>=datetime('now','-28 days'))
 SELECT landing,source,device,count(*) sessions,sum(started) starts,sum(answered) answers,sum(finished) finishes,
 sum(registered) registrations,
 sum(CASE WHEN registered=1 AND EXISTS(
  SELECT 1 FROM payment_transactions p WHERE p.user_id=sessions.student AND p.status='success'
  AND p.plan_type='student' AND p.reference GLOB 'SUB_*' AND datetime(p.settlement_applied_at)>=sessions.entered
  AND CASE WHEN json_valid(p.metadata) THEN coalesce(json_extract(p.metadata,'$.oneOffLiveTest'),0)=0 ELSE 1 END
 ) THEN 1 ELSE 0 END) buyers
 FROM sessions GROUP BY landing,source,device ORDER BY sessions DESC LIMIT 1000`).all()
 return Response.json({days:28,rows:data.results})
}
