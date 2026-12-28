import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { runBrowser } from './p16-browser.mjs';
const read = (name) => JSON.parse(readFileSync('.cache/p16/' + name + '.json', 'utf8'));
const cfg = read('wrangler'),
  base = cfg.vars.APP_URL;
assert.match(base, /^https:\/\/brilla-p16-qa-[0-9a-f]{12}\.ghwmelite\.workers\.dev$/);
assert(Date.now() < Number(cfg.vars.EXPIRES));
const gate = read('keys').QA_GATE,
  tokens = {};
async function call(id, path, body, expected = 200) {
  const res = await fetch(base + '/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'x-p16-gate': gate,
      'Content-Type': 'application/json',
      ...(id ? { Authorization: 'Bearer ' + tokens[id] } : {}),
    },
    body: JSON.stringify(body),
    redirect: 'error',
  });
  assert.equal(res.status, expected, path + ' returned ' + res.status);
  return (await res.json()).data;
}
assert.equal((await fetch(base + '/api/chat/subjects')).status, 404);
await call(null, 'chat/subjects', undefined, 401);
for (const user of ['student', 'peer', 'reviewer', 'specialist']) {
  const auth = await call(null, 'auth/login', read('accounts')[user]);
  assert(auth.token && auth.user.id === user);
  tokens[user] = auth.token;
  assert.equal(await call(user, 'chat/subjects/s/join', {}), 'subject:s');
}
console.log('PASS gated staging and four real synthetic-account logins');
const room = 'chat/rooms/subject:s/';
const sent = await call('student', room + 'messages', {
  content: 'How do we find equal parts?',
  clientId: crypto.randomUUID(),
});
const review = 'chat/messages/' + sent.id + '/review';
await call('specialist', review, { verify: true }, 403);
await call('reviewer', review, { verify: true });
assert.ok((await call('peer', room + 'messages')).some((m) => m.id === sent.id && m.verified));
assert.equal((await call('peer', 'chat/discussion/reading/book')).subject, 's');
await call('specialist', room + 'brie', { mode: 'explain', topic: '' }, 403);
assert.ok((await call('student', room + 'squad', {})).size >= 1);
assert.equal((await call('peer', room + 'squad', {})).size, 2);
console.log('PASS role checks, expert verification, library discussion, squads');
const ai = await call('student', room + 'brie', { mode: 'simplify', topic: 'Arithmetic' });
console.log('Brie', ai.source, ai.text.slice(0, 260));
assert.match(ai.source, /^AI explanation/);
assert.match(ai.text, /denominator|equal parts/i);
await runBrowser({ ready: new URL(base) }, tokens, gate);
