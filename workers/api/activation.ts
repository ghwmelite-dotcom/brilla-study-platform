import { devices, entries, steps } from '../../shared/activation';
import { exams, subjectsFor } from '../../shared/readiness';
import {captureSearch} from './searchSessions';
import { recordVisit } from './growth';

const subjects = new Set(exams.flatMap(subjectsFor));

export async function recordStep(db:D1Database, raw:unknown, agent:string){
  if (!raw || typeof raw!=='object') return false;
  const b=raw as Record<string,unknown>;
  const {id,channel,step,entry,device,subject}=b;
  if (typeof id!=='string'||typeof channel!=='string'||!steps.some(x=>x===step)
    ||!entries.some(x=>x===entry)||!devices.some(x=>x===device)
    || (subject!==undefined && (typeof subject!=='string'||!subjects.has(subject)))) return false;
  if(!await recordVisit(db,{id,channel,stage:'visit'}))return false;
  if(step==='first_answer')await captureSearch(db,b.session,id,step,agent);
  await db.prepare(`INSERT INTO activation_steps(visit,step,entry,device,automated,subject)
    VALUES(?,?,?,?,?,?) ON CONFLICT(visit,step) DO NOTHING`)
    .bind(id,step,entry,device,Number(/bot\b|crawler|spider|headlesschrome|lighthouse|preview/i.test(agent)),subject??null).run();
  return true;
}

// A subsequent purchase is association, not proof of causation.
export async function activationReport(db:D1Database){
  const stages=await db.prepare(`WITH paid AS (
    SELECT user_id, min(datetime(settlement_applied_at)) paid FROM payment_transactions
    WHERE status='success' AND settlement_applied_at IS NOT NULL AND plan_type='student'
    AND reference GLOB 'SUB_*' AND CASE WHEN json_valid(metadata)
    THEN coalesce(json_extract(metadata,'$.oneOffLiveTest'),0)=0 ELSE 1 END GROUP BY user_id
  ), activity AS (
    SELECT user_id,min(datetime(completed_at)) first_play FROM practice_sessions
    WHERE questions_count>0 AND coalesce(is_demo_data,0)=0 GROUP BY user_id
  )
  SELECT s.step,s.entry,s.device,s.automated,s.subject,count(*) browsers,
    count(CASE WHEN datetime(u.created_at)>=s.recorded THEN 1 END) registered,
    count(CASE WHEN a.first_play>=s.recorded THEN 1 END) practiced,
    count(CASE WHEN p.paid>=s.recorded THEN 1 END) buyers
  FROM activation_steps s JOIN growth_visits v ON v.id=s.visit
  LEFT JOIN users u ON u.id=v.student AND u.role='student' AND coalesce(u.is_demo,0)=0
  LEFT JOIN paid p ON p.user_id=u.id LEFT JOIN activity a ON a.user_id=u.id
  WHERE s.recorded>=datetime('now','-30 days')
  GROUP BY s.step,s.entry,s.device,s.automated,s.subject`).all();
  const retention=await db.prepare(`WITH days(d) AS (VALUES(1),(7),(30)),
    played AS (SELECT DISTINCT user_id,date(completed_at) played_on FROM practice_sessions
      WHERE questions_count>0 AND coalesce(is_demo_data,0)=0 AND completed_at>=date('now','-60 days'))
    SELECT d,count(u.id) eligible,count(p.user_id) returned FROM days
    LEFT JOIN users u ON u.role='student' AND coalesce(u.is_demo,0)=0
      AND date(u.created_at)>=date('now','-60 days') AND date(u.created_at,'+'||d||' days')<date('now')
    LEFT JOIN played p ON p.user_id=u.id AND p.played_on=date(u.created_at,'+'||d||' days')
    GROUP BY d ORDER BY d`).all();
  return {stages:stages.results,retention:retention.results};
}
