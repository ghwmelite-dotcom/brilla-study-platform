import { Hono } from 'hono';
import type { CommunityContext } from './community-transport';

export const safety = new Hono<CommunityContext>();
export async function safeText(db: D1Database, text: string) {
  const value = text.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g, '');
  if (
    /https?:|www\.|\b[\w-]+\.(com|org|net|gh|me|io|ly|co)\b|\S+@\S+\.|(?:\d[\s().+-]*){9}/i.test(value)
  )
    return false;
  return !(await db
    .prepare(
      'SELECT 1 FROM chat_filtered_words WHERE is_active=1 AND length(word)>0 AND instr(lower(?),lower(word))>0 LIMIT 1',
    )
    .bind(value)
    .first());
}
safety.get('/subjects', async (c) => {
  const result = await c.env.DB.prepare(
    `SELECT s.id,s.name,e.name programme,e.slug exam,
    EXISTS(SELECT 1 FROM chat_room_members WHERE room_id='subject:'||s.id AND user_id=?) joined,
    (SELECT count(*) FROM chat_room_members WHERE room_id='subject:'||s.id) members
    FROM subjects s JOIN exam_types e ON s.exam_type_id=e.id WHERE s.is_active=1 ORDER BY e.name,s.name`,
  )
    .bind(c.get('userId'))
    .all();
  return c.json({ success: true, data: result.results });
});
safety.post('/subjects/:subject/join', async (c) => {
  const id = c.req.param('subject'),
    room = 'subject:' + id,
    uid = c.get('userId'),
    db = c.env.DB;
  if (!(await db.prepare('SELECT id FROM subjects WHERE id=? AND is_active=1').bind(id).first()))
    return c.json({ success: false, error: 'Inactive subject' }, 404);
  const [, member] = await db.batch([
    db
      .prepare(
        `INSERT INTO chat_rooms(id,name,type,subject_id,exam_type_id,created_by)
      SELECT ?,s.name||' — '||e.name,'subject',s.id,e.id,? FROM subjects s JOIN exam_types e ON e.id=s.exam_type_id WHERE s.id=? AND s.is_active=1
      ON CONFLICT(id) DO NOTHING`,
      )
      .bind(room, uid, id),
    db
      .prepare(
        `INSERT INTO chat_room_members(id,room_id,user_id,role)
      SELECT ?,r.id,?,'member' FROM chat_rooms r WHERE r.id=? AND r.subject_id=? AND r.is_archived=0
      AND NOT EXISTS(SELECT 1 FROM chat_moderation_actions WHERE user_id=? AND (room_id=r.id OR room_id IS NULL) AND is_active=1 AND action_type='ban' AND (expires_at IS NULL OR datetime(expires_at)>CURRENT_TIMESTAMP))
      AND (SELECT count(*) FROM chat_room_members WHERE room_id=r.id)<r.max_members
      ON CONFLICT(room_id,user_id) DO NOTHING`,
      )
      .bind(crypto.randomUUID(), uid, room, id, uid),
  ]);
  if (
    !member.meta.changes &&
    !(await db
      .prepare('SELECT 1 FROM chat_room_members WHERE room_id=? AND user_id=?')
      .bind(room, uid)
      .first())
  )
    return c.json({ success: false, error: 'Room unavailable' }, 403);
  return c.json({ success: true, data: room });
});
safety.post('/messages/:id/report', async (c) => {
  const uid = c.get('userId'),
    id = c.req.param('id');
  const { reason } = await c.req.json();
  if (!['spam', 'harassment', 'inappropriate', 'hate_speech', 'threats', 'other'].includes(reason))
    return c.json({ success: false }, 400);
  const r = await c.env.DB.prepare(
    `INSERT INTO chat_reports(id,reporter_id,reported_user_id,message_id,room_id,reason)
    SELECT ?,?,m.sender_id,m.id,m.room_id,? FROM chat_messages m JOIN chat_room_members a ON a.room_id=m.room_id
    WHERE m.id=? AND m.sender_id<>? AND a.user_id=? AND NOT EXISTS(SELECT 1 FROM chat_reports WHERE reporter_id=? AND message_id=m.id AND status='pending')`,
  )
    .bind(crypto.randomUUID(), uid, reason, id, uid, uid, uid)
    .run();
  return r.meta.changes
    ? c.json({ success: true })
    : c.json({ success: false, error: 'Unavailable or already reported' }, 409);
});
