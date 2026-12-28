import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { Hono } from 'hono';
import { beforeEach, afterEach, expect, it } from 'vitest';
import { studio } from '../studio';
import worker from '../index';
import { sign } from 'hono/jwt';

let db: DatabaseSync;
function prepare(sql: string) {
  const stmt = db.prepare(sql);
  return {
    bind(...values: string[]) {
      return {
        first: () => stmt.get(...values),
        all: () => ({ results: stmt.all(...values) }),
        run: () => ({ meta: stmt.run(...values) }),
      };
    },
  };
}
const binding = {
  prepare,
  batch: (writes: { run: () => unknown }[]) => {
    db.exec('BEGIN');
    try {
      writes.forEach((s) => s.run());
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  },
};
const app = new Hono<{
  Bindings: { DB: D1Database };
  Variables: { userId: string; userRole: string };
}>();
// Synthetic identity replaces requireAuth at the mount point, never in production.
app.use('*', async (c, next) => {
  const id = c.req.header('fixture')!;
  c.set('userId', id);
  c.set(
    'userRole',
    id === 'admin' ? 'admin' : id === 'kid' ? 'student' : 'teacher',
  );
  await next();
});
app.route('/api/studio', studio);
const call = async (id: string, path: string, body?: unknown, status = 200) => {
  const response = await app.request(
    '/api/studio' + path,
    {
      headers: { fixture: id, 'Content-Type': 'application/json' },
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    },
    { DB: binding as unknown as D1Database },
  );
  const result = await response.json();
  expect(response.status, JSON.stringify(result)).toBe(status);
  return result.data;
};
const grant = (staff: string, duty: string, by = 'admin', status = 200) =>
  call(by, '/s/assign', { email: staff + '@example.org', staff, duty }, status);
beforeEach(async () => {
  db = new DatabaseSync(':memory:');
  for (const file of [
    'schema.sql',
    'migrations/637_practice_question_versions.sql',
    'migrations/643_academic_studio.sql',
  ])
    db.exec(readFileSync('database/' + file, 'utf8'));
  db.exec(`PRAGMA foreign_keys=ON;
    INSERT INTO subscription_tiers(id,name,slug) VALUES('tier_free','Free','free');
    INSERT INTO exam_types(id,name,slug) VALUES('exam_bece','BECE','bece');
    INSERT INTO paper_types(id,name,slug,exam_type_id,question_format) VALUES('pt','Paper 1','p1','exam_bece','objective');
    INSERT INTO subjects(id,name,slug,icon,color,exam_type_id) VALUES('s','Math','math','m','green','exam_bece'),('t','Science','science','s','green','exam_bece');
    INSERT INTO topics(id,subject_id,name,slug) VALUES('topic','s','Arithmetic','arithmetic'),('other','t','Plants','plants');`);
  for (const name of ['a', 'r', 'd', 'x', 'admin', 'kid'])
    db.prepare(
      `INSERT INTO users(id,email,name,role,status,email_verified,is_active)
    VALUES(?,?,?,?,'approved',1,1)`,
    ).run(
      name,
      name + '@example.org',
      name,
      name === 'kid' ? 'student' : name === 'admin' ? 'admin' : 'teacher',
    );
  await grant('d', 'director');
  await grant('a', 'specialist', 'd');
  await grant('r', 'reviewer', 'd');
});
afterEach(() => db.close());
async function requestAs(id: string, path: string) {
  const secret = 'studio-isolation-fixture';
  const token = await sign(
    {
      userId: id,
      role: 'teacher',
      email: id + '@example.org',
      exp: Math.floor(Date.now() / 1000) + 300,
    },
    secret,
  );
  return worker.fetch(
    new Request('http://localhost/api/' + path, {
      headers: { Authorization: 'Bearer ' + token },
    }),
    { DB: binding, JWT_SECRET: secret },
  );
}
it('enforces real session boundaries on the mounted routes', async () => {
  const anonymous = await worker.fetch(
    new Request('http://localhost/api/studio'),
    { DB: binding, JWT_SECRET: 'fixture' },
  );
  expect(anonymous.status).toBe(401);
  expect((await requestAs('kid', 'studio/s/desk')).status).toBe(403);
  for (const id of ['a', 'r', 'd']) {
    expect((await requestAs(id, 'studio')).status).toBe(200);
    expect((await requestAs(id, 'studio/s/desk')).status).toBe(200);
    for (const path of [
      'users',
      'subscriptions/list',
      'affiliates/payouts',
      'system/health',
    ]) {
      expect((await requestAs(id, 'admin/' + path)).status, path).toBe(403);
    }
  }
  db.exec("UPDATE users SET status='suspended' WHERE id='a'");
  expect([401, 403]).toContain((await requestAs('a', 'studio/s/desk')).status);
});
it('gives students only published mocks', async () => {
  const { doc } = await call('a', '/s/edit', {
    action: 'save',
    revision: 0,
    payload: { ...payload, kind: 'mock' },
  });
  await approve(doc);
  const list = async () =>
    (await (await requestAs('kid', 'studio-mocks?exam=bece')).json()).data;
  expect(await list()).toEqual([]);
  await edit('d', doc, 4, 'publish');
  expect(await list()).toEqual([
    {
      id: doc,
      subject: 'Math',
      time_allowed: 30,
      total_questions: 1,
      title: 'Sums',
    },
  ]);
});
const item = {
  topic: 'topic',
  prompt: 'Two plus two?',
  options: ['1', '2', '3', '4'],
  answer: 'D',
  explanation: 'Two pairs make four.',
  marks: 1,
  difficulty: 'easy',
};
const payload = {
  title: 'Sums',
  kind: 'question',
  source: 'Original',
  year: 2025,
  minutes: 30,
  items: [item],
};
const edit = (
  id: string,
  doc: string,
  revision: number,
  action: string,
  status = 200,
  extra = {},
) =>
  call(
    id,
    '/s/edit',
    {
      doc,
      revision,
      action,
      note: 'Checked arithmetic, level and source',
      ...extra,
    },
    status,
  );
async function approve(doc: string) {
  await edit('a', doc, 1, 'submit');
  await edit('r', doc, 2, 'endorse');
  await edit('d', doc, 3, 'approve');
}
it('scopes roles, grants, revocations and subject access', async () => {
  expect(await call('a', '')).toHaveLength(1);
  await call('kid', '/s/desk', undefined, 403);
  await call('a', '/t/bank', undefined, 403);
  await grant('kid', 'reviewer', 'admin', 400);
  await grant('x', 'director', 'd', 403);
  await grant('x', 'reviewer', 'a', 403);
  await grant('d', 'revoked', 'd', 400);
  await grant('a', 'revoked', 'd');
  await call('a', '/s/desk', undefined, 403);
});
it('guards resubmission, identity separation, cross-topic and stale versions', async () => {
  const draft = { action: 'save', revision: 0, payload };
  await call(
    'a',
    '/s/edit',
    { ...draft, payload: { ...payload, items: [{ ...item, topic: 'other' }] } },
    400,
  );
  const { doc } = await call('a', '/s/edit', draft);
  await edit('a', doc, 1, 'publish', 403);
  await edit('a', doc, 1, 'submit');
  await edit('a', doc, 1, 'submit', 409);
  await grant('a', 'reviewer');
  await edit('a', doc, 2, 'endorse', 403);
  await grant('a', 'specialist');
  await edit('r', doc, 2, 'return', 400, { note: '' });
  await edit('r', doc, 2, 'return');
  await edit('a', doc, 3, 'save', 200, { payload });
  await edit('a', doc, 4, 'submit');
  await edit('r', doc, 5, 'endorse');
  await grant('r', 'director');
  await edit('r', doc, 6, 'approve', 403);
  await edit('d', doc, 6, 'revise');
  expect(await call('a', '/s/history?doc=' + doc)).toHaveLength(7);
  expect(() => db.exec('DELETE FROM studio_events')).toThrow(
    'immutable history',
  );
});
it.each(['question', 'mock', 'past paper', 'essay'])(
  'publishes %s once, after approval only',
  async (kind) => {
    const items =
      kind === 'essay' ? [{ ...item, options: [], answer: 'Four' }] : [item];
    const { doc } = await call('a', '/s/edit', {
      action: 'save',
      revision: 0,
      payload: { ...payload, kind, items },
    });
    await approve(doc);
    expect(db.prepare('SELECT * FROM questions').all()).toHaveLength(0);
    await edit('d', doc, 4, 'publish');
    await edit('d', doc, 4, 'publish', 409);
    expect(db.prepare('SELECT * FROM questions').all()).toHaveLength(1);
    if (kind === 'essay')
      expect(
        db.prepare('SELECT model_answer FROM essay_questions').get()
          ?.model_answer,
      ).toBe('Four');
    if (kind === 'mock' || kind === 'past paper')
      expect(db.prepare('SELECT series FROM past_papers').get()?.series).toBe(
        kind === 'mock' ? 'studio_mock' : 'studio_past',
      );
    expect(db.prepare('PRAGMA foreign_key_check').all()).toHaveLength(0);
  },
);
it('rolls back an entire paper on a failed second item', async () => {
  const { doc } = await call('a', '/s/edit', {
    action: 'save',
    revision: 0,
    payload: {
      ...payload,
      kind: 'mock',
      items: [item, { ...item, prompt: 'Three plus one?' }],
    },
  });
  await approve(doc);
  db.exec(
    "CREATE TRIGGER fail_second BEFORE INSERT ON questions WHEN NEW.question_number=2 BEGIN SELECT RAISE(ABORT,'constraint'); END;",
  );
  await edit('d', doc, 4, 'publish', 409);
  expect(db.prepare('SELECT * FROM past_papers').all()).toHaveLength(0);
  expect(db.prepare('SELECT * FROM questions').all()).toHaveLength(0);
  expect(db.prepare('SELECT stage FROM studio_latest').get()?.stage).toBe(
    'approved',
  );
});
it('rejects conflicting corrections', async () => {
  const { doc } = await call('a', '/s/edit', {
    action: 'save',
    revision: 0,
    payload,
  });
  await approve(doc);
  await edit('d', doc, 4, 'publish');
  const correction = {
    action: 'save',
    revision: 0,
    payload: { ...payload, items: [{ ...item, prompt: 'One plus three?' }] },
    correct: doc + '_1',
    baseline: {
      topic: item.topic,
      prompt: item.prompt,
      options: item.options,
      answer: item.answer,
      explanation: item.explanation,
      difficulty: item.difficulty,
      marks: item.marks,
    },
  };
  await call('a', '/s/edit', { ...correction, baseline: {} }, 409);
  const first = await call('a', '/s/edit', correction);
  const second = await call('a', '/s/edit', correction);
  await approve(first.doc);
  await approve(second.doc);
  await edit('d', first.doc, 4, 'publish');
  await edit('d', second.doc, 4, 'publish', 409);
  expect(
    db.prepare('SELECT question_text FROM questions').get()?.question_text,
  ).toBe('One plus three?');
});
