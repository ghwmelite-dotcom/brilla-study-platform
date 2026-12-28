import { Hono } from 'hono';
import type { CommunityLive } from './community-live';
export interface CommunityEnv {
  DB: D1Database;
  COUNSELOR_BRIE_ENABLED?: string;
  AI?: Ai;
  JWT_SECRET: string;
  COMMUNITY_LIVE?: DurableObjectNamespace<CommunityLive>;
  COMMUNITY_FILES?: R2Bucket;
}
export type CommunityContext = {
  Bindings: CommunityEnv;
  Variables: { userId: string; userRole: string };
};
export const socketApp = new Hono<CommunityContext>();
socketApp.get('/rooms/:id/live', async (c) => {
  const room = c.req.param('id');
  const binding = c.env.COMMUNITY_LIVE;
  if (!binding || c.req.header('Upgrade') !== 'websocket') return c.body(null, 426);
  const ticket = c.req.header('Sec-WebSocket-Protocol')?.match(/^brilla,\s*([a-f0-9-]{36})$/)?.[1];
  if (!ticket) return c.body(null, 403);
  const grant = await c.env.DB.prepare(
    `DELETE FROM community_tickets WHERE ticket=? AND room=? AND expires>?
    AND EXISTS(SELECT 1 FROM chat_room_members m JOIN chat_rooms r ON r.id=m.room_id JOIN users u ON u.id=m.user_id
      WHERE m.room_id=community_tickets.room AND m.user_id=community_tickets.member AND r.is_archived=0 AND u.is_active=1 AND u.status='approved')
    RETURNING member`,
  )
    .bind(ticket, room, Date.now())
    .first<{ member: string }>();
  if (!grant) return c.body(null, 403);
  return binding
    .getByName(room)
    .fetch('https://room.internal/', {
      headers: { Upgrade: 'websocket', 'X-Member': grant.member, 'Sec-WebSocket-Protocol': 'brilla' },
    });
});
export const transport = new Hono<CommunityContext>();
export async function notifyRoom(env: CommunityEnv, room: string) {
  try {
    await env.COMMUNITY_LIVE?.getByName(room).broadcast('refresh');
  } catch {
    /* clients periodically reconcile via HTTPS */
  }
}
transport.post('/rooms/:id/ticket', async (c) => {
  if (!c.env.COMMUNITY_LIVE) return c.json({ success: false }, 503);
  const ticket = crypto.randomUUID();
  const [, issued] = await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM community_tickets WHERE expires<=?').bind(Date.now()),
    c.env.DB.prepare(
      `INSERT INTO community_tickets SELECT ?,room_id,user_id,? FROM chat_room_members
      WHERE room_id=? AND user_id=?`,
    ).bind(ticket, Date.now() + 30000, c.req.param('id'), c.get('userId')),
  ]);
  return issued.meta.changes ? c.json({ success: true, data: ticket }) : c.json({ success: false }, 403);
});
transport.post('/rooms/:id/received', async (c) => {
  const { ids } = await c.req.json();
  if (!Array.isArray(ids) || ids.length > 50 || ids.some((x) => typeof x !== 'string'))
    return c.json({ success: false }, 400);
  const uid = c.get('userId'),
    room = c.req.param('id');
  const result = await c.env.DB.prepare(
    `INSERT OR IGNORE INTO community_receipts SELECT id,? FROM chat_messages
    WHERE room_id=? AND sender_id<>? AND id IN (SELECT value FROM json_each(?))
    AND EXISTS(SELECT 1 FROM chat_room_members WHERE room_id=? AND user_id=?)`,
  )
    .bind(uid, room, uid, JSON.stringify(ids), room, uid)
    .run();
  if (result.meta.changes) await notifyRoom(c.env, room);
  return c.json({ success: true });
});
transport.get('/files/:message', async (c) => {
  const file = await c.env.DB.prepare(
    `SELECT f.* FROM community_files f JOIN chat_messages m ON m.id=f.message
    JOIN chat_room_members a ON a.room_id=m.room_id JOIN chat_rooms r ON r.id=m.room_id
    WHERE f.message=? AND a.user_id=? AND m.is_deleted=0 AND r.is_archived=0
    AND NOT EXISTS(SELECT 1 FROM chat_moderation_actions b WHERE b.user_id=a.user_id AND (b.room_id=r.id OR b.room_id IS NULL) AND b.is_active=1 AND b.action_type='ban' AND (b.expires_at IS NULL OR datetime(b.expires_at)>CURRENT_TIMESTAMP))
    AND (r.type!='dm' OR NOT EXISTS(SELECT 1 FROM chat_room_members peer JOIN chat_user_blocks b ON (b.blocker_id=a.user_id AND b.blocked_id=peer.user_id) OR (b.blocked_id=a.user_id AND b.blocker_id=peer.user_id) WHERE peer.room_id=r.id))`,
  )
    .bind(c.req.param('message'), c.get('userId'))
    .first<{ mime: string; object_key: string }>();
  const object = file && (await c.env.COMMUNITY_FILES?.get(file.object_key));
  if (!object || !file) return c.body(null, 404);
  return c.body(object.body, 200, {
    'Content-Type': file.mime,
    'Content-Disposition': 'attachment',
    'Cache-Control': 'private,no-store',
    'X-Content-Type-Options': 'nosniff',
  });
});
export function fileType(bytes: Uint8Array) {
  const head = Array.from(bytes.subarray(0, 8), (v) => v.toString(16).padStart(2, '0')).join('');
  if (head.startsWith('ffd8ff')) return 'image/jpeg';
  if (head === '89504e470d0a1a0a') return 'image/png';
  if (head.startsWith('255044462d')) return 'application/pdf';
  if (head.startsWith('1a45dfa3')) return 'audio/webm';
  return null;
}
transport.post('/messages/:id/save', async (c) => {
  const id = c.req.param('id'),
    user = c.get('userId');
  const { save } = await c.req.json();
  if (typeof save !== 'boolean') return c.json({ success: false }, 400);
  if (save)
    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO community_marks SELECT ?,m.id FROM chat_messages m JOIN chat_room_members a ON a.room_id=m.room_id WHERE m.id=? AND a.user_id=? AND m.is_deleted=0`,
    )
      .bind(user, id, user)
      .run();
  else
    await c.env.DB.prepare('DELETE FROM community_marks WHERE member=? AND message=?')
      .bind(user, id)
      .run();
  return c.json({ success: true });
});
