import { Hono } from 'hono';
import type { CommunityContext } from './community-transport';

export const squads = new Hono<CommunityContext>();
// Weekly opt-in, no invitations, contact exchange or individual scores.
squads.on(['GET', 'POST', 'DELETE'], '/rooms/:id/squad', async (c) => {
  const room = c.req.param('id'),
    uid = c.get('userId'),
    db = c.env.DB;
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const week = monday.toISOString().slice(0, 10);
  if (
    c.get('userRole') !== 'student' ||
    !(await db
      .prepare(
        `SELECT 1 FROM chat_rooms r JOIN subjects s ON s.id=r.subject_id AND s.is_active=1
 JOIN chat_room_members m ON m.room_id=r.id WHERE r.id=? AND r.type='subject' AND m.user_id=?`,
      )
      .bind(room, uid)
      .first())
  )
    return c.json({ success: false }, 403);
  if (c.req.method === 'DELETE')
    await db
      .prepare('DELETE FROM community_squads WHERE room=? AND week=? AND member=?')
      .bind(room, week, uid)
      .run();
  if (c.req.method === 'POST')
    await db
      .prepare(
        `WITH RECURSIVE slots(n) AS (VALUES(0) UNION ALL SELECT n+1 FROM slots WHERE n<(SELECT count(*) FROM community_squads WHERE room=? AND week=?))
 INSERT OR IGNORE INTO community_squads(room,week,member,team,seat)
 SELECT ?,?,?,1+n/5,1+n%5 FROM slots WHERE NOT EXISTS(SELECT 1 FROM community_squads x WHERE x.room=? AND x.week=? AND x.team=1+n/5 AND x.seat=1+n%5)
 ORDER BY n LIMIT 1`,
      )
      .bind(room, week, room, week, uid, room, week)
      .run();
  const result = await db
    .prepare(
      `WITH members AS (
 SELECT x.team,x.member,min(5,count(DISTINCT q.id)) done FROM community_squads self
 JOIN community_squads x ON x.room=self.room AND x.week=self.week AND x.team=self.team
 JOIN chat_room_members m ON m.room_id=x.room AND m.user_id=x.member JOIN chat_rooms r ON r.id=m.room_id
 JOIN users u ON u.id=m.user_id AND u.is_active=1 AND u.status='approved' AND u.role='student'
 LEFT JOIN question_attempts a ON a.user_id=x.member AND a.is_demo_data=0 AND datetime(a.created_at)>=x.joined
 LEFT JOIN questions q ON q.id=a.question_id AND q.subject_id=r.subject_id
 WHERE self.member=? AND self.room=? AND self.week=? GROUP BY x.team,x.member)
 SELECT team,count(*) size,sum(done) progress,max(CASE WHEN member=? THEN done END) personal FROM members GROUP BY team`,
    )
    .bind(uid, room, week, uid)
    .first();
  return c.json({ success: true, data: result });
});
