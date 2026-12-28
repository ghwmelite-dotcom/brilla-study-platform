import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const folder = '.cache/p152/';
export const read = (name) => JSON.parse(readFileSync(folder + name + '.json'));
const cfg = read('wrangler');
assert(/^brilla-studio-qa-[0-9a-f]{12}$/.test(cfg.name));
export const base = 'https://' + cfg.name + '.ghwmelite.workers.dev';
export const home =
  'https://p152-' + cfg.name.slice(-12) + '.brilla-study-platform.pages.dev';
export const headers = { 'x-studio-gate': read('keys').QA_GATE };
export async function api(id, path, body, status = 200) {
  const res = await fetch(base + '/api/' + path, {
    redirect: 'error',
    method: body ? 'POST' : 'GET',
    headers: {
      ...headers,
      'content-type': 'application/json',
      ...(id ? { authorization: 'Bearer ' + read('sessions')[id] } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  assert.equal(
    res.status,
    status,
    path + ' ' + res.status + ' ' + String(data.error || '').slice(0, 90),
  );
  return data.data;
}
if (process.argv[1]?.endsWith('p151-session.mjs')) {
  assert.equal((await fetch(base + '/api/studio')).status, 404);
  const sessions = {};
  for (const [id, account] of Object.entries(read('accounts'))) {
    const auth = await api(null, 'auth/login', account);
    assert(auth.token && auth.user.id === id);
    sessions[id] = auth.token;
    console.log('Authenticated', id, auth.user.role);
  }
  writeFileSync(folder + 'sessions.json', JSON.stringify(sessions), {
    mode: 0o600,
  });
  await api('student', 'studio', null, 403);
  await api('specialist', 'studio/s/desk', null, 403);
  for (const staff of ['specialist', 'reviewer', 'director']) {
    for (const path of [
      'users',
      'subscriptions/list',
      'affiliates/payouts',
      'system/health',
    ])
      await api(staff, 'admin/' + path, null, 403);
  }
  console.log('Protected boundaries passed');
}
