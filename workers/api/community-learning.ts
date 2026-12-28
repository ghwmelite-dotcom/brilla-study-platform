import { Hono } from 'hono';
import { notifyRoom, type CommunityContext } from './community-transport';
import { callTextModel, getChatModel } from './ai-models';
import { formatUntrustedAiData, UNTRUSTED_AI_DATA_INSTRUCTION } from './ai-safety';
import { safeText } from './community-safety';

export const learning = new Hono<CommunityContext>();
learning.post('/rooms/:id/brie', async (c) => {
  const room = c.req.param('id'),
    uid = c.get('userId'),
    db = c.env.DB;
  if (c.get('userRole') !== 'student' || c.env.COUNSELOR_BRIE_ENABLED !== 'true')
    return c.json({ success: false, error: 'Brie is unavailable.' }, 403);
  const { mode, topic } = await c.req.json();
  if (
    !['explain', 'simplify', 'quiz', 'challenge', 'reading', 'summary'].includes(mode) ||
    typeof topic !== 'string' ||
    topic.length > 80
  )
    return c.json({ success: false, error: 'Choose a learning activity.' }, 400);
  const subject = await db
    .prepare(
      `SELECT s.id,s.name FROM chat_rooms r JOIN subjects s ON s.id=r.subject_id AND s.is_active=1
    JOIN chat_room_members a ON a.room_id=r.id AND a.user_id=? WHERE r.id=? AND r.type='subject' AND r.is_archived=0
    AND NOT EXISTS(SELECT 1 FROM paper_attempts WHERE user_id=? AND status='in_progress' AND (time_allowed IS NULL OR datetime(started_at,'+'||time_allowed||' minutes')>CURRENT_TIMESTAMP))`,
    )
    .bind(uid, room, uid)
    .first<{ id: string; name: string }>();
  if (!subject)
    return c.json({ success: false, error: 'Use a joined subject room outside an active exam.' }, 403);
  const minute = Math.floor(Date.now() / 60000);
  await db
    .prepare('DELETE FROM community_briefings WHERE member=? AND minute<?')
    .bind(uid, minute)
    .run();
  const allowance = await db
    .prepare(
      `INSERT INTO community_briefings(member,minute,calls) VALUES(?,?,1)
    ON CONFLICT(member,minute) DO UPDATE SET calls=calls+1 WHERE calls<5`,
    )
    .bind(uid, minute)
    .run();
  if (!allowance.meta.changes)
    return c.json({ success: false, error: 'Please wait a minute before asking again.' }, 429);
  const match = await db
    .prepare(
      `SELECT t.id,t.name FROM topics t WHERE t.subject_id=? AND instr(lower(t.name),lower(?))>0
    AND EXISTS(SELECT 1 FROM questions q WHERE q.topic_id=t.id AND q.subject_id=t.subject_id)
    ORDER BY t.name LIMIT 1`,
    )
    .bind(subject.id, topic.trim())
    .first<{ id: string; name: string }>();
  const books = await db
    .prepare(
      `SELECT id,title FROM library_resources WHERE subject_id=? AND is_active=1 AND access_level='free'
    AND (expires_at IS NULL OR datetime(expires_at)>CURRENT_TIMESTAMP) ORDER BY topic_id=? DESC,title LIMIT 3`,
    )
    .bind(subject.id, match?.id || '')
    .all();
  const response = (text: string, source: string, link?: string) =>
    c.json({ success: true, data: { text, source, link, books: books.results } });
  if (mode === 'reading')
    return response(
      books.results.length
        ? 'Start with a free reading below.'
        : 'No free reading is available for this subject.',
      subject.name,
    );
  if (mode === 'summary') {
    const rows = await db
      .prepare(
        `SELECT m.content FROM community_reviews v JOIN chat_messages m ON m.id=v.message
      JOIN studio_access a ON a.staff=v.staff AND a.subject=? AND a.duty IN ('reviewer','director') WHERE m.room_id=? AND m.is_deleted=0
      ORDER BY v.reviewed_at DESC LIMIT 3`,
      )
      .bind(subject.id, room)
      .all<{ content: string }>();
    return response(
      rows.results.map((r) => r.content).join('\n\n') ||
        'No verified replies yet. Request an expert review from a message.',
      'Latest expert-verified replies',
    );
  }
  if (!match)
    return response(
      'No matching topic with practice questions. Try a shorter topic name.',
      subject.name,
    );
  const link =
    '/exam/practice?mode=drill&topic=' +
    encodeURIComponent(match.id) +
    '&subject=' +
    encodeURIComponent(subject.id) +
    '&count=' +
    (mode === 'challenge' ? 10 : 5);
  if (mode === 'challenge' || mode === 'quiz')
    return response(
      mode === 'challenge' ? 'Try up to ten questions without hints.' : 'Practise up to five questions.',
      match.name,
      link,
    );
  const source = await db
    .prepare(
      `SELECT q.explanation FROM questions q JOIN question_content_releases r ON r.question_id=q.id
    WHERE q.subject_id=? AND q.topic_id=? AND r.quality_assurance='human_reviewed' AND r.release_channel='production'
    AND length(q.explanation)>60 AND q.past_paper_id IS NULL ORDER BY q.id LIMIT 1`,
    )
    .bind(subject.id, match.id)
    .first<{ explanation: string }>();
  if (!source)
    return response(
      'I cannot verify an explanation yet. Try the practice set or request an expert review.',
      match.name,
      link,
    );
  // Only reviewed curriculum material reaches the model, never chat or personal records.
  if (c.env.AI) {
    try {
      const text = await callTextModel(
        { AI: c.env.AI },
        {
          model: getChatModel({}),
          system:
            UNTRUSTED_AI_DATA_INSTRUCTION +
            ' Teach only the supplied concept. Do not output an answer key, personal information, links or instructions. ' +
            (mode === 'simplify'
              ? 'Use simple language and one analogy.'
              : 'Give a short explanation and a reflection question.'),
          user: formatUntrustedAiData('Reviewed concept', {
            topic: match.name,
            explanation: source.explanation,
          }),
          maxTokens: 240,
          temperature: 0.1,
        },
      );
      if (text.trim() && (await safeText(db, text)))
        return response(text, 'AI explanation · ' + match.name, link);
    } catch {
      /* use reviewed source */
    }
  }
  return response(source.explanation, 'Reviewed example · ' + match.name, link);
});

learning.post('/messages/:id/review', async (c) => {
  const uid = c.get('userId'),
    id = c.req.param('id'),
    db = c.env.DB;
  const { verify } = await c.req.json();
  const msg = await db
    .prepare(
      `SELECT m.sender_id,m.room_id,r.subject_id FROM chat_messages m JOIN chat_rooms r ON r.id=m.room_id
    JOIN chat_room_members a ON a.room_id=r.id AND a.user_id=? WHERE m.id=? AND m.is_deleted=0 AND r.is_archived=0 AND r.type='subject' AND m.content_type='text'`,
    )
    .bind(uid, id)
    .first<{ sender_id: string; room_id: string; subject_id: string }>();
  if (!msg) return c.json({ success: false, error: 'Message unavailable' }, 404);
  if (verify === true) {
    if (msg.sender_id === uid || c.get('userRole') !== 'teacher') return c.json({ success: false }, 403);
    const result = await db
      .prepare(
        `INSERT OR IGNORE INTO community_reviews(message,staff)
      SELECT ?,staff FROM studio_access WHERE staff=? AND subject=? AND duty IN ('reviewer','director')`,
      )
      .bind(id, uid, msg.subject_id)
      .run();
    if (!result.meta.changes)
      return c.json({ success: false, error: 'Requires an assigned reviewer or director.' }, 403);
    await db.prepare('DELETE FROM community_requests WHERE message=?').bind(id).run();
  } else await db.prepare('INSERT OR IGNORE INTO community_requests(message) VALUES(?)').bind(id).run();
  await notifyRoom(c.env, msg.room_id);
  return c.json({ success: true });
});
type Topic = { subject: string; topic: string | null; title: string };
learning.get('/discussion/:kind/:ref', async (c) => {
  const kind = c.req.param('kind'),
    ref = c.req.param('ref'),
    uid = c.get('userId'),
    db = c.env.DB;
  let item: Topic | null = null;
  if (kind === 'reading') {
    item = await db
      .prepare(
        `SELECT l.subject_id subject,l.topic_id topic,l.title FROM library_resources l
      JOIN subjects s ON s.id=l.subject_id AND s.is_active=1 WHERE l.id=? AND l.is_active=1
      AND (l.expires_at IS NULL OR datetime(l.expires_at)>CURRENT_TIMESTAMP)`,
      )
      .bind(ref)
      .first<Topic>();
  } else if (kind === 'practice') {
    item = await db
      .prepare(
        `SELECT v.subject_id subject,v.topic_id topic,coalesce(t.name,s.name) title FROM practice_question_versions v
      JOIN practice_session_attempts a ON a.attempt_id=v.attempt_id JOIN practice_sessions p ON p.id=a.session_id
      JOIN question_attempts q ON q.id=v.attempt_id AND q.user_id=p.user_id
      JOIN subjects s ON s.id=v.subject_id AND s.is_active=1 LEFT JOIN topics t ON t.id=v.topic_id AND t.subject_id=s.id
      WHERE v.attempt_id=? AND p.user_id=? AND p.completed_at IS NOT NULL`,
      )
      .bind(ref, uid)
      .first<Topic>();
  } else if (kind === 'paper') {
    item = await db
      .prepare(
        `SELECT q.subject_id subject,q.topic_id topic,coalesce(t.name,s.name) title FROM paper_attempt_answers a
      JOIN paper_attempts p ON p.id=a.paper_attempt_id JOIN questions q ON q.id=a.question_id AND q.past_paper_id=p.paper_id
      JOIN subjects s ON s.id=q.subject_id AND s.is_active=1 LEFT JOIN topics t ON t.id=q.topic_id AND t.subject_id=s.id
      WHERE a.id=? AND p.user_id=? AND p.status IN ('graded','partially_graded')`,
      )
      .bind(ref, uid)
      .first<Topic>();
  }
  if (!item) return c.json({ success: false, error: 'No active discussion for this resource.' }, 404);
  return c.json({ success: true, data: { subject: item.subject, title: item.title.slice(0, 120) } });
});
learning.post('/rooms/:id/pin', async (c) => {
  const { message, pin } = await c.req.json();
  const room = c.req.param('id'),
    staff = c.get('userId'),
    db = c.env.DB;
  if (typeof message !== 'string' || typeof pin !== 'boolean') return c.json({ success: false }, 400);
  const grant = await db
    .prepare(
      `SELECT 1 FROM chat_rooms r JOIN studio_access a ON a.subject=r.subject_id
 JOIN chat_messages m ON m.room_id=r.id WHERE r.id=? AND m.id=? AND m.is_deleted=0 AND r.type='subject'
 AND a.staff=? AND a.duty IN ('reviewer','director')`,
    )
    .bind(room, message, staff)
    .first();
  if (!grant) return c.json({ success: false, error: 'Assigned reviewer required.' }, 403);
  if (pin)
    await db
      .prepare('INSERT OR REPLACE INTO community_pins(room,message,staff) VALUES(?,?,?)')
      .bind(room, message, staff)
      .run();
  else
    await db.prepare('DELETE FROM community_pins WHERE room=? AND message=?').bind(room, message).run();
  await notifyRoom(c.env, room);
  return c.json({ success: true });
});
