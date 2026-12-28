import { isPremiumUser } from './usage-limits';

const original = /^bp12-[a-z_]+-\d{2}-[1-5]$/;
const active = "is_active=1 AND resource_type='document' AND is_downloadable=0 AND (expires_at IS NULL OR datetime(expires_at)>CURRENT_TIMESTAMP)";
type Card = {title:string; content_url:string; access_level:string; freeId:string|null};

export function sample(id:string, text:string) {
  const b = text.trim().split(/\r?\n\r?\n/);
  if (b.length !== 12 || !b[0].startsWith('# BrillaPrep Originals') ||
      b[2] !== '## Key idea' || b[4] !== '## Worked example' || b[7] !== '## Your turn' ||
      b[9] !== '## Check your reasoning' || b[11] !== 'Original · '+id ||
      ![b[3],b[8]].every(s=>s.trim() && s.length<=600 && !/[\r\n]/.test(s))) return null;
  return { idea:b[3], exercise:b[8] };
}

async function record(db:D1Database, uid:string, id:string, action:string) {
  const write = db.prepare(`INSERT INTO library_engagement(student,resource,action)
    SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE id=? AND role='student' AND coalesce(is_demo,0)=0)
    AND (?!='pricing' OR EXISTS(SELECT 1 FROM library_engagement WHERE student=? AND resource=?
      AND action='preview' AND recorded>=datetime('now','-1 day')))
    ON CONFLICT DO UPDATE SET recorded=excluded.recorded,
      event_id=excluded.event_id WHERE excluded.action='pricing'`)
    .bind(uid,id,action,uid,action,uid,id);
  await db.batch([write,db.prepare("DELETE FROM library_engagement WHERE rowid IN (SELECT rowid FROM library_engagement WHERE recorded<datetime('now','-37 days') LIMIT 50)")]);
}

export async function preview(db:D1Database,bucket:R2Bucket,origin:string,uid:string,id:string) {
  if (!original.test(id) || !/[45]$/.test(id)) return null;
  const row = await db.prepare(`SELECT title,content_url,access_level,
    (SELECT id FROM library_resources WHERE id=? AND subject_id=r.subject_id AND topic_id=r.topic_id
      AND access_level='free' AND ${active}) freeId
    FROM library_resources r WHERE id=? AND access_level='premium' AND ${active}`)
    .bind(id.slice(0,-1)+'1',id).first<Card>();
  const prefix=origin+'/api/library/files/';
  if (!row?.content_url.startsWith(prefix)) return null;
  const key=row.content_url.slice(prefix.length);
  if (!/^resources\/p127-[\w.-]+\.md$/.test(key) || !key.endsWith('-'+id+'.md') || await isPremiumUser(uid,db)) return null;
  const file=await bucket.get(key);
  if (!file || file.size>65536) return null;
  const data=sample(id,await file.text());
  if (!data) return null;
  await record(db,uid,id,'preview').catch(()=>undefined);
  return {id,title:row.title,freeId:row.freeId,...data};
}

export async function libraryEvent(db:D1Database,uid:string,body:unknown) {
  if (!body || typeof body!=='object' || Object.keys(body).length!==2) return false;
  const {id,action}=body as Record<string,unknown>;
  if (typeof id!=='string'||!original.test(id)||typeof action!=='string'||!['pricing','read','answer','practice','brie'].includes(action)) return false;
  const row=await db.prepare(`SELECT access_level FROM library_resources WHERE id=? AND ${active}`).bind(id).first<Card>();
  if (!row || !['free','premium'].includes(row.access_level)) return false;
  const locked=row.access_level==='premium' && !await isPremiumUser(uid,db);
  if (locked!==(action==='pricing')) return false;
  await record(db,uid,id,action);
  return true;
}

export async function libraryReport(db:D1Database) {
  const {results}=await db.prepare(`WITH events AS (
    SELECT e.*,r.title FROM library_engagement e JOIN users u ON u.id=e.student
    JOIN library_resources r ON r.id=e.resource
    WHERE u.role='student' AND coalesce(u.is_demo,0)=0 AND coalesce(r.is_demo_data,0)=0
      AND recorded>=date('now','-29 days')
  ), paid AS (
    SELECT user_id,min(datetime(settlement_applied_at)) settled FROM payment_transactions
    WHERE user_id IN (SELECT student FROM events WHERE action='pricing')
      AND reference GLOB 'SUB_*' AND plan_type='student' AND status='success' AND currency='GHS'
      AND refunded_at IS NULL AND amount>0 AND datetime(settlement_applied_at)<=CURRENT_TIMESTAMP
      AND CASE WHEN json_valid(metadata) THEN coalesce(json_extract(metadata,'$.oneOffLiveTest'),0)=0 ELSE metadata IS NULL END
    GROUP BY user_id
  ), eligible AS (
    SELECT e.*,row_number() OVER(PARTITION BY student ORDER BY recorded DESC,event_id DESC) priority
    FROM events e JOIN paid ON paid.user_id=e.student
    WHERE action='pricing' AND recorded BETWEEN datetime(settled,'-7 days') AND settled
      AND EXISTS(SELECT 1 FROM events p WHERE p.student=e.student AND p.resource=e.resource AND p.action='preview' AND p.recorded<=e.recorded)
  ), actions AS (
    SELECT student,resource,title,action FROM events e WHERE action!='pricing' OR EXISTS(
      SELECT 1 FROM events p WHERE p.student=e.student AND p.resource=e.resource AND p.action='preview' AND p.recorded<=e.recorded)
    UNION ALL SELECT student,resource,title,'paid' FROM eligible WHERE priority=1
  )
  SELECT CASE WHEN total=0 THEN resource END id,CASE WHEN total=0 THEN title END title,
    count(distinct CASE WHEN action='preview' THEN student END) previews,
    count(distinct CASE WHEN action='pricing' THEN student END) plans,
    count(distinct CASE WHEN action='paid' THEN student END) paid,
    count(distinct CASE WHEN action='read' THEN student END) readers,
    count(distinct CASE WHEN action='answer' THEN student END) answers,
    count(distinct CASE WHEN action='practice' THEN student END) practice,
    count(distinct CASE WHEN action='brie' THEN student END) brie
  FROM actions CROSS JOIN (SELECT 0 total UNION ALL SELECT 1)
  GROUP BY total,CASE WHEN total=0 THEN resource END
  ORDER BY total DESC,paid DESC,previews DESC,readers DESC,id`).all();
  return results;
}
