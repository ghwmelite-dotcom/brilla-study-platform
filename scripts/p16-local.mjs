// Ephemeral Workers runtime. No .env, external services, crons or live bindings.
import { Miniflare, convertV4MiniflareOptions, Response as LocalResponse } from 'miniflare';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { sign } from 'hono/jwt';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const secret = randomUUID();
const result = await build({
  stdin: {
    contents:
      "import worker from './workers/api/index';import {chatApp} from './workers/api/chat';import {Hono} from 'hono';const app=new Hono();app.get('/client/:user',c=>c.html('<!doctype html><meta charset=utf-8><main></main>'));app.all('/api/chat/*',c=>worker.fetch(c.req.raw,c.env,c.executionCtx));app.route('/',chatApp);export default app; export {CommunityLive} from './workers/api/community-live'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  external: ['cloudflare:workers'],
  format: 'esm',
  write: false,
});
const mf = new Miniflare(
  convertV4MiniflareOptions({
    host: '127.0.0.1',
    port: 0,
    d1Persist: false,
    r2Persist: false,
    durableObjectsPersist: false,
    workers: [
      {
        name: 'chat',
        modules: true,
        script: result.outputFiles[0].text,
        compatibilityDate: '2026-05-12',
        bindings: { JWT_SECRET: secret, COUNSELOR_BRIE_ENABLED: 'true' },
        d1Databases: ['DB'],
        r2Buckets: ['COMMUNITY_FILES'],
        durableObjects: { COMMUNITY_LIVE: { className: 'CommunityLive', useSQLite: true } },
        outboundService: () => new LocalResponse(null, { status: 403 }),
      },
    ],
  }),
);
try {
  const db = await mf.getD1Database('DB');
  const schema = readFileSync('database/schema.sql', 'utf8').replaceAll('\r', '');
  const statements = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \([^]*?\n\);/g)].map((m) =>
    m[0].replace(/--.*/g, '').replace(/\s+/g, ' '),
  );
  await db.batch(statements.map((sql) => db.prepare(sql)));
  const apply = async (name) => {
    const migration = readFileSync('database/migrations/' + name + '.sql', 'utf8')
      .replace(/--.*/g, '')
      .replace(/\s+/g, ' ');
    for (const sql of migration.split(';').filter((v) => v.trim())) await db.prepare(sql).run();
  };
  for (const [file, stop] of [
    ['643_academic_studio', 'CREATE TABLE studio_events'],
    ['637_practice_question_versions', 'INSERT INTO practice_question_versions'],
  ]) {
    const prefix = readFileSync('database/migrations/' + file + '.sql', 'utf8')
      .split(stop)[0]
      .replace(/--.*/g, '')
      .replace(/\s+/g, ' ');
    for (const sql of prefix.split(';').filter((x) => x.trim())) await db.prepare(sql).run();
  }
  await apply('644_community');
  const scheduler = await build({
    entryPoints: ['workers/api/telegram-study-schedule.ts'],
    bundle: true,
    write: false,
    format: 'esm',
  });
  const { stageStudyPost } = await import(
    'data:text/javascript;base64,' + Buffer.from(scheduler.outputFiles[0].contents).toString('base64')
  );
  const staged = [];
  const capture = async (post) => {
    staged.push(post);
    return true;
  };
  assert.equal(await stageStudyPost(db, 0, capture), 'outside-window');
  for (let day = 0; day < 90; day++) {
    const time = Date.UTC(2026, 11, 29) + day * 86400000 + 16 * 3600000;
    assert.equal(await stageStudyPost(db, time, capture), 'confirmed');
    assert.equal(await stageStudyPost(db, time, capture), 'already-claimed');
  }
  assert.equal(new Set(staged.map((post) => post.text)).size, 90);
  const uncertain = Date.UTC(2026, 11, 29) + 90 * 86400000 + 16 * 3600000;
  assert.equal(
    await stageStudyPost(db, uncertain, async () => {
      throw Error('timeout');
    }),
    'review',
  );
  assert.equal(await stageStudyPost(db, uncertain, capture), 'already-claimed');
  assert.equal(staged.length, 90);
  console.log('PASS 90 simulated daily posts, replay suppression and uncertain delivery hold');
  const tokens = {};
  for (const id of ['one', 'two', 'outside', 'three', 'four', 'five', 'six']) {
    await db
      .prepare(
        "INSERT INTO users(id,name,email,status,subscription_tier_id) VALUES(?,?,?,'approved',NULL)",
      )
      .bind(id, id, id + '@example.invalid')
      .run();
    tokens[id] = await sign({ userId: id, exp: Math.floor(Date.now() / 1000) + 600 }, secret);
  }
  async function request(user, path, body, status = 200, method = body ? 'POST' : 'GET') {
    const headers = { Authorization: 'Bearer ' + tokens[user] };
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    if (body instanceof FormData) {
      const encoded = new Response(body);
      headers['Content-Type'] = encoded.headers.get('content-type');
      body = new Uint8Array(await encoded.arrayBuffer());
    }
    const res = await mf.dispatchFetch('http://local' + path, { method, headers, body });
    const json = await res.json();
    assert.equal(res.status, status, path + ': ' + JSON.stringify(json).slice(0, 180));
    return json.data;
  }
  await db.prepare("INSERT INTO exam_types(id,name,slug) VALUES('exam_wassce','WASSCE','wassce')").run();
  await db.batch(
    Array.from({ length: 69 }, (_, i) =>
      db
        .prepare(
          "INSERT INTO subjects(id,name,slug,icon,color,exam_type_id) VALUES(?,?,?,'book','green','exam_wassce')",
        )
        .bind('sub' + i, i ? 'Subject ' + i : 'Fractions', 's' + i),
    ),
  );
  await db.prepare("INSERT INTO exam_types(id,name,slug) VALUES('exam_bece','BECE','bece')").run();
  await db
    .prepare("UPDATE subjects SET name='Fractions',exam_type_id='exam_bece' WHERE id='sub68'")
    .run();
  const directory = await request('one', '/subjects');
  assert.equal(directory.length, 69);
  assert.deepEqual(
    directory
      .filter((s) => s.name === 'Fractions')
      .map((s) => s.programme)
      .sort(),
    ['BECE', 'WASSCE'],
  );
  for (const subject of directory.filter((s) => s.id !== 'sub0'))
    assert.equal(
      await request('outside', '/subjects/' + subject.id + '/join', {}),
      'subject:' + subject.id,
    );

  const room = await request('one', '/subjects/sub0/join', {});
  assert.equal(room, await request('two', '/subjects/sub0/join', {}));
  await request('one', '/dm', { targetUserId: 'outside' }, 403);
  await request('one', '/rooms/' + room + '/messages', { content: 'call 0240000000' }, 400);
  const base = '/rooms/' + room;

  await request('outside', base + '/messages', undefined, 403);
  await request('outside', base + '/ticket', {}, 403);
  const connect = async (user) => {
    const ticket = await request(user, base + '/ticket', {});
    const upgrade = () =>
      mf.dispatchFetch('http://local' + base + '/live', {
        headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': 'brilla, ' + ticket },
      });
    const res = await upgrade();
    assert.equal(res.status, 101);
    res.webSocket.accept();
    assert.equal((await upgrade()).status, 403);
    return res.webSocket;
  };
  const squad = base + '/squad';
  await request('outside', squad, {}, 403);
  assert.equal((await request('one', squad, {})).size, 1);
  assert.equal((await request('one', squad, {})).size, 1);
  for (const id of ['two', 'three', 'four', 'five', 'six']) {
    await request(id, '/subjects/sub0/join', {});
    assert.equal((await request(id, squad, {})).team, id === 'six' ? 2 : 1);
  }
  assert.equal((await request('one', squad)).size, 5);
  assert.equal(await request('two', squad, undefined, 200, 'DELETE'), null);
  assert.equal((await request('one', squad)).size, 4);
  console.log('PASS squad capacity, membership, repeat join and leave');
  const a = await connect('one'),
    b = await connect('two');
  const notice = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('No message refresh')), 4000);
    b.addEventListener('message', (e) => {
      const data = JSON.parse(e.data);
      if (data.kind === 'refresh') {
        clearTimeout(timer);
        resolve(data);
      }
    });
  });
  const data = { content: 'Explain fractions', clientId: randomUUID() };
  const sent = await request('one', base + '/messages', data);
  assert.deepEqual(await notice, { kind: 'refresh', online: 2 });
  assert.equal((await request('one', base + '/messages', data)).id, sent.id);
  const messages = () => request('two', base + '/messages');
  assert.equal((await messages()).filter((m) => m.id === sent.id).length, 1);
  await request('two', base + '/received', { ids: [sent.id] });
  await request('two', '/messages/' + sent.id + '/save', { save: true });
  assert.ok((await messages()).some((m) => m.id === sent.id && m.delivered && m.saved));
  const form = new FormData();
  form.append('content', '');
  form.append('clientId', randomUUID());
  form.append('attachment', new Blob(['%PDF-1.4\nsample']), 'sample.pdf');
  const media = await request('one', base + '/messages', form);
  for (const user of ['two', 'outside']) {
    const res = await mf.dispatchFetch('http://local/files/' + media.id, {
      headers: { Authorization: 'Bearer ' + tokens[user] },
    });
    assert.equal(res.status, user === 'two' ? 200 : 404);
    await res.text();
  }
  await request('two', '/messages/' + sent.id + '/report', { reason: 'spam' });
  await request('two', '/messages/' + sent.id + '/report', { reason: 'spam' }, 409);
  const execute = (sql) => db.prepare(sql).run();
  await execute(
    "INSERT INTO topics(id,subject_id,name,slug) VALUES('t','sub0','Fractions','fractions')",
  );
  await execute(
    "INSERT INTO questions(id,subject_id,topic_id,question_text,question_type,correct_answer,explanation) VALUES('q','sub0','t','Test only','direct_answer','secret-key','The denominator describes the number of equal parts that make a whole.')",
  );
  await execute(
    "INSERT INTO library_resources(id,title,resource_type,subject_id,uploaded_by,content_url) VALUES('book','Study fractions','pdf','sub0','one','private-location')",
  );
  const brie = (mode) => request('two', base + '/brie', { mode, topic: 'fraction' });
  assert.match((await brie('explain')).text, /cannot verify/);
  await execute(
    "INSERT INTO question_content_releases(question_id,batch_id,quality_assurance,release_channel,content_label,source_url) VALUES('q','test','human_reviewed','production','review','example.invalid')",
  );
  assert.match((await brie('simplify')).text, /denominator/);
  assert.match((await brie('quiz')).link, /topic=t/);
  assert.deepEqual((await brie('reading')).books, [{ id: 'book', title: 'Study fractions' }]);
  assert.deepEqual(await request('two', '/discussion/reading/book'), {
    subject: 'sub0',
    title: 'Study fractions',
  });
  await execute(
    "INSERT INTO question_attempts(id,user_id,question_id,user_answer,is_correct,time_taken) VALUES('a','two','q','private answer',0,10)",
  );
  await execute(
    "INSERT INTO practice_question_versions(attempt_id,question_id,subject_id,topic_id,question_type,question_text,correct_answer,origin) VALUES('a','q','sub0','t','direct_answer','old','secret-key','at_submission')",
  );
  await request('two', '/discussion/practice/a', undefined, 404);
  await execute(
    "INSERT INTO practice_sessions(id,user_id,mode,completed_at) VALUES('p','two','topic_drill',CURRENT_TIMESTAMP)",
  );
  await execute("INSERT INTO practice_session_attempts(session_id,attempt_id) VALUES('p','a')");
  assert.deepEqual(await request('two', '/discussion/practice/a'), {
    subject: 'sub0',
    title: 'Fractions',
  });
  await request('outside', '/discussion/practice/a', undefined, 404);
  await execute(
    "INSERT INTO paper_types(id,exam_type_id,name,slug,question_format) VALUES('pt','exam_wassce','Paper','paper','objective')",
  );
  await execute(
    "INSERT INTO past_papers(id,exam_type_id,subject_id,paper_type_id,year,title) VALUES('past','exam_wassce','sub0','pt',2025,'Test')",
  );
  await execute("UPDATE questions SET past_paper_id='past' WHERE id='q'");
  await execute("INSERT INTO paper_attempts(id,user_id,paper_id) VALUES('pa','two','past')");
  await execute(
    "INSERT INTO paper_attempt_answers(id,paper_attempt_id,question_id,user_answer) VALUES('paa','pa','q','private')",
  );
  await request('two', '/discussion/paper/paa', undefined, 404);
  await request('two', base + '/brie', { mode: 'quiz', topic: '' }, 403);
  await execute("UPDATE paper_attempts SET status='graded' WHERE id='pa'");
  assert.deepEqual(await request('two', '/discussion/paper/paa'), {
    subject: 'sub0',
    title: 'Fractions',
  });
  await request('outside', '/discussion/paper/paa', undefined, 404);
  await execute("UPDATE questions SET past_paper_id=NULL WHERE id='q'");
  await request('one', base + '/pin', { message: sent.id, pin: true }, 403);
  assert.equal((await request('two', base + '/messages?find=fractions')).length, 1);
  const review = '/messages/' + sent.id + '/review';
  await request('two', review, { verify: false });
  await request('one', review, { verify: true }, 403);
  await request('two', review, { verify: true }, 403);
  await execute("UPDATE users SET role='teacher',email_verified=1 WHERE id='two'");
  await request('two', review, { verify: true }, 403);
  await execute(
    "INSERT INTO studio_grants(subject,staff,duty,actor) VALUES('sub0','two','reviewer','outside')",
  );
  await request('two', review, { verify: true });
  await request('two', base + '/pin', { message: sent.id, pin: true });
  assert.equal((await request('two', base + '/messages?pinned=1'))[0].id, sent.id);
  assert.ok((await messages()).find((m) => m.id === sent.id).verified);
  await execute(
    "INSERT INTO studio_grants(subject,staff,duty,actor) VALUES('sub0','two','revoked','outside')",
  );
  assert.equal((await messages()).find((m) => m.id === sent.id).verified, false);
  assert.equal((await request('two', base + '/messages?pinned=1')).length, 0);
  console.log(
    'PASS subject routing, moderation reports, grounded Brie, private attempt ownership and revoked expert authority',
  );
  a.close();
  b.close();
  if (process.argv.includes('--browser')) {
    await execute("UPDATE users SET role='student' WHERE id='two'");
    await execute('DELETE FROM community_briefings');
    await (await import('./p16-browser.mjs')).runBrowser(mf, tokens);
  }
  console.log(
    'PASS two sockets, refresh, denial, single-use tickets, deduplication, receipts, bookmarks and private R2',
  );
} finally {
  await mf.dispose();
}
