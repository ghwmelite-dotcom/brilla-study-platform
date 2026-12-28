import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  allowed,
  duties,
  kinds,
  transitions,
  type Action,
  type Item,
  type Manuscript,
} from '../../shared/studio';

type Context = {
  Bindings: { DB: D1Database };
  Variables: { userId: string; userRole: string };
};
export const studio = new Hono<Context>();
const error = (message: string) => ({ success: false, error: message });
const denied = error('An active academic assignment is required.');
const ok = (data: unknown) => ({ success: true, data });
function text(x: unknown, limit = 200) {
  return typeof x === 'string' && !!x.trim() && x.length <= limit;
}
function valid(p: Manuscript, complete: boolean) {
  if (
    !p ||
    !kinds.includes(p.kind) ||
    !text(p.title) ||
    typeof p.source !== 'string' ||
    p.source.length > 500 ||
    !Array.isArray(p.items) ||
    !p.items.length ||
    p.items.length > 80
  )
    return false;
  const paper = p.kind === 'mock' || p.kind === 'past paper';
  if (!paper && p.items.length !== 1) return false;
  if (complete && !text(p.source, 500)) return false;
  if (
    !Number.isInteger(p.year) ||
    p.year < 1950 ||
    p.year > new Date().getUTCFullYear() ||
    !Number.isInteger(p.minutes) ||
    p.minutes < 1 ||
    p.minutes > 360
  )
    return false;
  if (
    complete &&
    new Set(p.items.map((q) => String(q?.prompt).trim().toLowerCase())).size !==
      p.items.length
  )
    return false;
  return p.items.every((q) => {
    if (
      !q ||
      !text(q.topic) ||
      !Number.isInteger(q.marks) ||
      q.marks < 1 ||
      q.marks > 100 ||
      !['easy', 'medium', 'hard', 'expert'].includes(q.difficulty) ||
      !Array.isArray(q.options) ||
      q.options.length !== (p.kind === 'essay' ? 0 : 4)
    )
      return false;
    if (
      ![q.prompt, q.explanation, q.answer, ...q.options].every(
        (v) =>
          typeof v === 'string' && v.length <= 5000 && (!complete || v.trim()),
      )
    )
      return false;
    if (!complete || p.kind === 'essay') return true;
    return (
      /^[A-D]$/.test(q.answer) &&
      new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4
    );
  });
}

studio.use('*', async (c, next) => {
  c.header('Cache-Control', 'private, no-store');
  if (!c.get('userId') || !['admin', 'teacher'].includes(c.get('userRole')))
    return c.json(denied, 403);
  await next();
});
studio.use(
  '*',
  bodyLimit({
    maxSize: 90000,
    onError: (c) =>
      c.json(error('Split this submission into smaller papers.'), 413),
  }),
);
studio.get('/', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT s.id,s.name,CASE WHEN ?='admin' THEN 'admin' ELSE a.duty END duty
    FROM subjects s LEFT JOIN studio_access a ON s.id=a.subject AND a.staff=?
    WHERE s.is_active=1 AND (a.staff IS NOT NULL OR ?='admin') ORDER BY s.name`,
  )
    .bind(c.get('userRole'), c.get('userId'), c.get('userRole'))
    .all();
  return c.json(ok(rows.results));
});

interface Existing {
  id: string;
  topic: string;
  prompt: string;
  options: string;
  answer: string;
  explanation: string;
  difficulty: Item['difficulty'];
  marks: number;
}
function convert(row: Existing) {
  const opts: unknown = JSON.parse(row.options || '[]');
  if (
    !Array.isArray(opts) ||
    opts.length !== 4 ||
    !opts.every((o) => typeof o === 'string')
  )
    return null;
  return {
    id: row.id,
    rawOptions: row.options,
    item: {
      topic: row.topic,
      prompt: row.prompt,
      options: opts.map((o, i) =>
        o.replace(new RegExp('^' + 'ABCD'[i] + '[.)]\\s+'), ''),
      ),
      answer: row.answer,
      explanation: row.explanation || '',
      difficulty: row.difficulty,
      marks: row.marks,
    },
  };
}

studio.all('/:subject/:op', async (c) => {
  const db = c.env.DB,
    uid = c.get('userId'),
    subject = c.req.param('subject'),
    op = c.req.param('op');
  const admin = c.get('userRole') === 'admin';
  const access = await db
    .prepare(
      `SELECT s.exam_type_id exam,a.duty FROM subjects s LEFT JOIN studio_access a
    ON a.subject=s.id AND a.staff=? WHERE s.id=? AND s.is_active=1`,
    )
    .bind(uid, subject)
    .first<{ exam: string; duty: string }>();
  if (!access || (!admin && !access.duty)) return c.json(denied, 403);
  const duty = admin ? 'admin' : access.duty;
  const manages = admin || duty === 'director';
  const req = c.req;
  const bad = () =>
    c.json(
      error('Check required fields, marks, year, distinct choices and source.'),
      400,
    );
  const conflict = () =>
    c.json(
      error('This version or assignment changed. Reload before continuing.'),
      409,
    );
  if (req.method === 'GET') {
    if (op === 'desk') {
      const staff = manages
        ? (
            await db
              .prepare(
                `SELECT u.id,u.name,a.duty FROM studio_access a JOIN users u ON u.id=a.staff
        WHERE a.subject=? ORDER BY u.name`,
              )
              .bind(subject)
              .all()
          ).results
        : [];
      const topics = (
        await db
          .prepare(
            'SELECT id,name FROM topics WHERE subject_id=? ORDER BY name',
          )
          .bind(subject)
          .all()
      ).results;
      const queue = (
        await db
          .prepare(
            `SELECT doc,revision,stage,author=? mine,json_extract(payload,'$.title') title
        FROM studio_latest WHERE subject=? AND (?<>'specialist' OR author=?) ORDER BY at DESC,doc`,
          )
          .bind(uid, subject, duty, uid)
          .all()
      ).results;
      return c.json(ok({ staff, topics, queue }));
    }
    if (op === 'history') {
      const rows = await db
        .prepare(
          `SELECT e.doc,e.revision,e.stage,e.author=? mine,e.at,e.note,e.payload,u.name actor
        FROM studio_events e JOIN users u ON e.actor=u.id WHERE e.subject=? AND e.doc=?
        AND (?<>'specialist' OR e.author=?) ORDER BY e.revision DESC`,
        )
        .bind(uid, subject, req.query('doc') || '', duty, uid)
        .all();
      return c.json(
        ok(
          rows.results.map((r) => ({
            ...r,
            mine: Boolean(r.mine),
            payload: JSON.parse(String(r.payload)),
          })),
        ),
      );
    }
    if (op === 'bank') {
      const term = (req.query('q') || '').trim().slice(0, 120);
      const offset = Number(req.query('offset') || 0);
      if (!Number.isSafeInteger(offset) || offset < 0) return bad();
      const rows = await db
        .prepare(
          `SELECT id,topic_id topic,question_type kind,question_text prompt,options,
        correct_answer answer,explanation,difficulty,marks,past_paper_id paper,image_url image FROM questions
        WHERE subject_id=? AND (instr(lower(question_text),lower(?))>0 OR id=?) ORDER BY id LIMIT 20 OFFSET ?`,
        )
        .bind(subject, term, term, offset)
        .all();
      return c.json(ok(rows.results));
    }
    return bad();
  }
  if (
    req.method !== 'POST' ||
    !req.header('content-type')?.startsWith('application/json')
  )
    return bad();
  const body = await req.json<Record<string, unknown>>().catch(() => null);
  if (!body) return bad();
  if (op === 'assign') {
    const target = body.duty;
    if (
      !manages ||
      ![...duties, 'revoked'].some((d) => d === target) ||
      (!admin && target === 'director')
    )
      return c.json(denied, 403);
    if (target === 'revoked' ? !text(body.staff) : !text(body.email, 254))
      return bad();
    const result = await db
      .prepare(
        `INSERT INTO studio_grants(subject,staff,duty,actor)
      SELECT ?,u.id,?,? FROM users u WHERE u.role='teacher' AND u.id<>?
      AND ((?='revoked' AND u.id=?) OR (?<>'revoked' AND u.email=? COLLATE NOCASE AND u.email_verified=1 AND u.is_active=1 AND u.status='approved'))
      AND (?=1 OR (EXISTS(SELECT 1 FROM studio_access WHERE staff=? AND subject=? AND duty='director')
        AND coalesce((SELECT duty FROM studio_grants WHERE subject=? AND staff=u.id ORDER BY seq DESC LIMIT 1),'')<>'director'))
      AND (?<>'revoked' OR EXISTS(SELECT 1 FROM studio_access WHERE staff=u.id AND subject=?))`,
      )
      .bind(
        subject,
        target,
        uid,
        uid,
        target,
        String(body.staff || ''),
        target,
        String(body.email || '').trim(),
        Number(admin),
        uid,
        subject,
        subject,
        target,
        subject,
      )
      .run();
    return result.meta.changes === 1
      ? c.json(ok(true))
      : c.json(error('No eligible verified teacher for this assignment.'), 400);
  }
  if (
    op !== 'edit' ||
    admin ||
    typeof body.action !== 'string' ||
    !Object.hasOwn(transitions, body.action)
  )
    return c.json(denied, 403);
  const action = body.action as Action;
  const doc =
    body.doc === undefined ? 'studio_' + crypto.randomUUID() : String(body.doc);
  const old = await db
    .prepare('SELECT * FROM studio_latest WHERE doc=? AND subject=?')
    .bind(doc, subject)
    .first<{
      author: string;
      revision: number;
      stage: string;
      reviewer: string | null;
      payload: string;
    }>();
  if (
    (!old && (body.doc !== undefined || action !== 'save')) ||
    body.revision !== (old?.revision ?? 0)
  )
    return conflict();
  const author = old?.author ?? uid;
  if (
    !allowed(duty, old?.stage ?? 'draft', author === uid, action) ||
    (duty === 'director' && old?.reviewer === uid)
  )
    return c.json(denied, 403);
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (
    note.length > 1200 ||
    (['return', 'revise', 'endorse', 'approve'].includes(action) && !note)
  )
    return c.json(error('Provide a review note (1–1200 characters).'), 400);
  const previous: Manuscript | undefined = old
    ? JSON.parse(old.payload)
    : undefined;
  const p = action === 'save' ? (body.payload as Manuscript) : previous;
  if (!p || !valid(p, action !== 'save')) return bad();
  if (action === 'save') {
    delete p.original;
    if (previous?.original) p.original = previous.original;
    if (!old && text(body.correct)) {
      const row = await db
        .prepare(
          `SELECT id,topic_id topic,question_text prompt,options,correct_answer answer,
        explanation,difficulty,marks FROM questions WHERE id=? AND subject_id=? AND question_type='multiple_choice'
        AND past_paper_id IS NULL AND image_url IS NULL`,
        )
        .bind(body.correct, subject)
        .first<Existing>();
      if (!row) return bad();
      const original = convert(row);
      if (!original) return bad();
      const snapshot = body.baseline as Item;
      if (
        !snapshot ||
        Object.entries(original.item).some(
          ([key, value]) =>
            JSON.stringify(value) !==
            JSON.stringify(snapshot[key as keyof Item]),
        )
      )
        return conflict();
      p.original = original;
    }
    if (p.original && p.kind !== 'question') return bad();
  }
  const topics = new Set(
    (
      await db
        .prepare('SELECT id FROM topics WHERE subject_id=?')
        .bind(subject)
        .all<{ id: string }>()
    ).results.map((t) => t.id),
  );
  if (p.items.some((q) => !topics.has(q.topic))) return bad();
  const stage = transitions[action].to;
  const reviewer =
    action === 'endorse'
      ? uid
      : stage === 'returned'
        ? null
        : (old?.reviewer ?? null);
  const revision = (old?.revision ?? 0) + 1;
  const writes = [
    db
      .prepare(
        `INSERT INTO studio_events(doc,revision,subject,author,actor,reviewer,stage,payload,note)
    VALUES(?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        doc,
        revision,
        subject,
        author,
        uid,
        reviewer,
        stage,
        JSON.stringify(p),
        note,
      ),
  ];
  if (stage === 'published') {
    const paper = p.kind === 'mock' || p.kind === 'past paper';
    let paperType: string | null = null;
    if (paper) {
      const pt = await db
        .prepare(
          "SELECT id FROM paper_types WHERE exam_type_id=? AND question_format='objective' ORDER BY id LIMIT 1",
        )
        .bind(access.exam)
        .first<{ id: string }>();
      if (!pt || !['exam_bece', 'exam_wassce'].includes(access.exam))
        return c.json(
          error('Only BECE and WASSCE objective papers are supported.'),
          400,
        );
      paperType = pt.id;
      writes.push(
        db
          .prepare(
            `INSERT INTO past_papers(id,subject_id,exam_type_id,paper_type_id,year,title,series,
        total_questions,total_marks,time_allowed,is_complete) VALUES(?,?,?,?,?,?,?,?,?,?,1)`,
          )
          .bind(
            doc,
            subject,
            access.exam,
            pt.id,
            p.year,
            p.title,
            p.kind === 'mock' ? 'studio_mock' : 'studio_past',
            p.items.length,
            p.items.reduce((s, q) => s + q.marks, 0),
            p.minutes,
          ),
      );
    }
    for (const [i, q] of p.items.entries()) {
      const id = doc + '_' + (i + 1);
      const options = q.options.length
        ? JSON.stringify(q.options.map((s, j) => 'ABCD'[j] + '. ' + s.trim()))
        : null;
      if (p.original) {
        writes.push(
          db
            .prepare(
              `UPDATE questions SET topic_id=?,question_text=?,options=?,correct_answer=?,
          explanation=?,difficulty=?,marks=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND subject_id=?`,
            )
            .bind(
              q.topic,
              q.prompt,
              options,
              q.answer,
              q.explanation,
              q.difficulty,
              q.marks,
              p.original.id,
              subject,
            ),
        );
        continue;
      }
      writes.push(
        db
          .prepare(
            `INSERT INTO questions(id,subject_id,exam_type_id,topic_id,question_type,
        question_text,options,correct_answer,explanation,difficulty,marks,past_paper_id,paper_type_id,question_number)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .bind(
            id,
            subject,
            access.exam,
            q.topic,
            p.kind === 'essay' ? 'essay' : 'multiple_choice',
            q.prompt,
            options,
            q.answer,
            q.explanation,
            q.difficulty,
            q.marks,
            paper ? doc : null,
            paperType,
            paper ? i + 1 : null,
          ),
      );
      if (p.kind === 'essay')
        writes.push(
          db
            .prepare(
              `INSERT INTO essay_questions(id,question_id,model_answer,marking_scheme)
        VALUES(?,?,?,?)`,
            )
            .bind(
              doc,
              id,
              q.answer,
              JSON.stringify([
                {
                  name: 'Marking guide',
                  description: q.explanation,
                  maxMarks: q.marks,
                },
              ]),
            ),
        );
    }
  }
  try {
    await db.batch(writes);
  } catch (err) {
    if (/constraint|studio access changed|studio stale/i.test(String(err)))
      return conflict();
    throw err;
  }
  return c.json(ok({ doc, revision, stage }));
});
