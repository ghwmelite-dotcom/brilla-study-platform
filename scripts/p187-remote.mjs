import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sign } from 'hono/jwt';

const read = f => JSON.parse(readFileSync('.cache/p187/' + f + '.json', 'utf8'));
const { name, vars, d1_databases: databases, main } = read('wrangler');
assert.match(name, /^brilla-p187-qa-[a-f0-9]{12}$/);
assert.equal(main, '../../scripts/p187-edge.mjs');
assert.equal(vars.ENVIRONMENT, 'staging');
assert(Date.now() < Number(vars.EXPIRES));
assert.equal(databases.length, 1);
assert.equal(databases[0].database_name, name);
assert(!readFileSync('wrangler.toml','utf8').includes(databases[0].database_id));
const { QA_GATE, JWT_SECRET } = read('keys');
const host = 'https://' + name + '.ghwmelite.workers.dev';
const goal = '/api/growth/daily-goal';
const pulse = '/api/growth/study-pulse?exam=wassce';
async function request(userId, path, status = 200, body) {
  const headers = { 'X-QA-Gate': QA_GATE, 'Content-Type': 'application/json' };
  if (userId) headers.Authorization = 'Bearer ' + await sign({ userId, exp: Math.floor(Date.now()/1000)+120 }, JWT_SECRET);
  const res = await fetch(host + path, {
    method: body ? 'PUT' : 'GET', redirect: 'error', headers,
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  assert.equal(res.status, status, path + ': expected ' + status + ', got ' + res.status);
  if (status === 404) return;
  if (status === 200 && path.startsWith('/api/growth/')) assert.match(res.headers.get('cache-control') ?? '', /no-store/);
  const json = await res.json();
  assert.equal(json.success, status === 200);
  return json;
}

assert.equal((await fetch(host + pulse, { redirect:'error' })).status, 404);
await request('student','/api/health',404);
for (const path of [goal, pulse]) {
  await request(null, path, 401);
  await request('admin', path, 403);
  await request('reviewer', path, 403);
}
await request('student', '/api/growth/study-pulse?exam=invalid', 400);
const empty = { attempts: 0, correct: 0, days: 0 };
for (const [user, path] of [['peer', pulse], ['student', '/api/growth/study-pulse?exam=bece']]) {
  assert.deepEqual((await request(user, path)).data, { week: empty, previous: empty, subjects: [], recommendation: null });
}
console.log('PASS temporary gate, protected routes, role, account and exam isolation');

const { week, previous, subjects, recommendation } = (await request('student', pulse)).data;
assert.deepEqual(week, { attempts: 5, correct: 2, days: 1 });
assert.deepEqual(previous, { attempts: 1, correct: 1, days: 1 });
assert.deepEqual(subjects, [{subjectId:'s', subject:'Core Mathematics', attempts:5, correct:2, mastery:40, readiness:'practise'}]);
assert.deepEqual(recommendation, { subjectId:'s', subject:'Core Mathematics', topicId:'topic', topic:'Arithmetic', difficulty:'easy', count:5, dueInDays:0 });
const { subjectId, topicId, difficulty, count } = recommendation;
const query = new URLSearchParams({subject:subjectId,topic:topicId,difficulty,limit:String(count)});
const { data: draw } = await request('student', '/api/questions?' + query);
assert.equal(draw.length, count);
assert.equal(new Set(draw.map(q=>q.id)).size, count);
assert(draw.every(q => q.difficulty === difficulty && !q.correct_answer && !q.correctAnswer));
console.log('PASS snapshot mastery, weekly comparison and matching student practice draw');

const initial = await request('student', goal);
assert.equal(initial.account, 'student');
const change = {account:'student', goal:10, version:initial.data?.version ?? null};
await request('peer', goal, 403, change);
await request('reviewer', goal, 403, change);
await request('student', goal, 400, {...change,goal:7});
const first = (await request('student', goal, 200, change)).data;
assert.equal(first.goal, 10);
assert.equal((await request('student', goal, 409, change)).code, 'GOAL_CONFLICT');
const update = {...change, version:first.version, goal:5};
const second = (await request('student', goal, 200, update)).data;
assert.notEqual(second.version, first.version);
assert.equal(second.goal, 5);
const conflict = await request('student', goal, 409, {...update,goal:10});
assert.equal(conflict.code, 'GOAL_CONFLICT');
assert.deepEqual(conflict.data, second);
assert.deepEqual((await request('student', goal)).data, second);
assert.deepEqual((await request('peer', goal)).data, null);
console.log('PASS migration 648, goal persistence, invalid input, account boundary and stale write protection');
