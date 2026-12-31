import {decodeVideo,sources,videoCode} from '../../shared/videoGrowth';
import {captureSearch} from './searchSessions';
import {recordVisit} from './growth';

export async function videoVisit(db:D1Database,body:unknown,agent:string){
  if(!body||typeof body!=='object')return false;
  const {id,stage,channel,video}=body as Record<string,unknown>;
  if(typeof id!=='string'||typeof stage!=='string'||typeof channel!=='string')return false;
  const link=decodeVideo(video);
  if(video!==undefined && !link)return false;
  if(link && /bot\b|crawler|spider|headlesschrome|lighthouse|preview/i.test(agent))return true;
  if(!await recordVisit(db,{id,stage,channel}))return false;
  await captureSearch(db,(body as Record<string,unknown>).session,id,stage,agent);
  if(link){
    // A returning browser can open multiple campaign links without overwriting its acquisition channel.
    await db.prepare(`INSERT INTO video_growth(visit,code,started,finished) VALUES(?,?,?,?)
      ON CONFLICT(visit,code) DO UPDATE SET started=max(started,excluded.started),finished=max(finished,excluded.finished)
      WHERE started<excluded.started OR finished<excluded.finished`)
      .bind(id,link.code,Number(stage!=='visit'),Number(stage==='finish')).run();
  }
  return true;
}

// Accessible only over a private Worker service binding. Never return individual visitors or payment details.
export async function videoReport(db:D1Database,params:URLSearchParams){
  const suffix=videoCode(params.get('day')??'',params.get('exam')??'',params.get('subject')??'');
  const track=suffix&&decodeVideo('v'+suffix);
  if(!track)return Response.json({error:'Unknown edition'},{status:400});
  const codes=Object.keys(sources).map(prefix=>prefix+suffix);
  const result=await db.prepare(`WITH stats AS (
    SELECT g.code,g.started,g.finished,u.id AS learner,u.created_at AS joined FROM video_growth g
    JOIN growth_visits v ON v.id=g.visit
    LEFT JOIN users u ON u.id=v.student AND u.role='student' AND coalesce(u.is_demo,0)=0
     AND datetime(u.created_at) BETWEEN datetime(g.entered) AND datetime(g.entered,'+30 days')
     AND g.code=(SELECT f.code FROM video_growth f WHERE f.visit=g.visit ORDER BY f.entered,f.rowid LIMIT 1)
    WHERE g.code IN (?,?,?,?)
  )
  SELECT code,count(*) AS visits,sum(started) AS starts,sum(finished) AS finishes,
    count(learner) AS registrations,
    sum(CASE WHEN learner IS NOT NULL AND EXISTS (
      SELECT 1 FROM payment_transactions p WHERE p.user_id=stats.learner AND p.status='success'
      AND p.plan_type='student' AND p.reference GLOB 'SUB_*' AND datetime(p.settlement_applied_at)>=datetime(stats.joined)
      AND CASE WHEN json_valid(p.metadata) THEN coalesce(json_extract(p.metadata,'$.oneOffLiveTest'),0)=0 ELSE 1 END
    ) THEN 1 ELSE 0 END) AS buyers FROM stats GROUP BY code`).bind(...codes)
    .all<{code:string,visits:number,starts:number,finishes:number,registrations:number,buyers:number}>();
  const channels=codes.map(code=>({
    source:decodeVideo(code)!.source,code,visits:0,starts:0,finishes:0,registrations:0,buyers:0,
    ...result.results.find(row=>row.code===code)
  }));
  return Response.json({subject:track.subject,edition:track.edition,channels},{headers:{'Cache-Control':'private, no-store'}});
}
