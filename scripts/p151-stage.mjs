import { execFileSync } from 'node:child_process';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
} from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const path = '.cache/p152/';
const read = (f) => readFileSync(f, 'utf8');
const save = (f, x) =>
  writeFileSync(path + f, JSON.stringify(x), { mode: 0o600 });
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' };
function run(...args) {
  try {
    return execFileSync(
      process.execPath,
      ['node_modules/wrangler/bin/wrangler.js', ...args],
      { env, encoding: 'utf8', stdio: 'pipe', timeout: 120000 },
    );
  } catch (e) {
    console.error(
      String(e.stdout)
        .split('\n')
        .filter((s) => /error|code:|failed/i.test(s))
        .slice(-4)
        .map((s) => s.replace(/[\w+\/=.-]{30,}/g, '…').slice(0, 170)),
    );
    throw Error('Stopped at ' + args.slice(0, 2).join(' '));
  }
}
const accounts = JSON.parse(run('whoami', '--json')).accounts.filter((a) =>
  /^ghwmelite@/i.test(a.name),
);
assert.equal(accounts.length, 1);
env.CLOUDFLARE_ACCOUNT_ID = accounts[0].id;
const phase = process.argv[2];
const token = () => randomBytes(32).toString('hex');
if (phase === 'init') {
  assert(!existsSync(path));
  mkdirSync(path, { recursive: true });
  const name = 'brilla-studio-qa-' + token().slice(0, 12);
  const accounts = {};
  let sql = read('database/schema.sql') + '\n';
  for (const n of ['636', '637', '638', '639', '640', '641', '642', '643']) {
    const file = readdirSync('database/migrations').find((f) =>
      f.startsWith(n + '_'),
    );
    sql += read('database/migrations/' + file) + '\n';
  }
  sql += `INSERT INTO subscription_tiers(id,name,slug) VALUES('tier_free','Free','free');
INSERT INTO exam_types(id,name,slug) VALUES('exam_wassce','WASSCE','wassce');
INSERT INTO paper_types(id,name,slug,exam_type_id,question_format) VALUES('pt','Paper 1','p1','exam_wassce','objective');
INSERT INTO subjects(id,name,slug,icon,color,exam_type_id) VALUES('s','Core Mathematics','core-mathematics','m','green','exam_wassce'),('t','Physics','physics','p','green','exam_wassce');
INSERT INTO topics(id,subject_id,name,slug) VALUES('topic','s','Arithmetic','arithmetic');\n`;
  const db = new DatabaseSync(':memory:');
  db.exec(sql);
  const quote = db.prepare('SELECT quote(?) value');
  for (const id of ['admin', 'director', 'specialist', 'reviewer', 'student']) {
    const password = token() + 'Aa1!',
      salt = randomBytes(16);
    accounts[id] = { email: id + '@example.invalid', password };
    const hash = Buffer.concat([
      salt,
      pbkdf2Sync(password, salt, 100000, 32, 'sha256'),
    ]).toString('base64');
    const values = [
      id,
      accounts[id].email,
      id,
      ['student', 'admin'].includes(id) ? id : 'teacher',
      hash,
    ];
    const command =
      "INSERT INTO users(id,email,name,role,password_hash,status,email_verified,is_active,primary_exam_type_id) VALUES(?,?,?,?,?,'approved',1,1,'exam_wassce');";
    db.prepare(command).run(...values);
    sql += command.replace(/\?/g, () => quote.get(values.shift()).value) + '\n';
  }
  db.close();
  save('accounts.json', accounts);
  save('keys.json', { JWT_SECRET: token(), QA_GATE: token() });
  writeFileSync(path + 'fixture.sql', sql);
  const output = run('d1', 'create', name, '--no-update-config');
  const id = output.match(/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/i)?.[0];
  assert(id && !read('wrangler.toml').includes(id));
  save('wrangler.json', {
    name,
    main: '../../scripts/p151-edge.mjs',
    compatibility_date: '2026-05-12',
    workers_dev: true,
    preview_urls: false,
    vars: { ENVIRONMENT: 'staging', EXPIRES: String(Date.now() + 3600000) },
    d1_databases: [{ binding: 'DB', database_name: name, database_id: id }],
  });
  console.log('Dedicated D1 created', name);
}
const config = path + 'wrangler.json';
const {
  name,
  d1_databases: [target],
} = JSON.parse(read(config));
assert(
  /^brilla-studio-qa-[a-f0-9]{12}$/.test(name) &&
    target.database_name === name &&
    !read('wrangler.toml').includes(target.database_id),
);
const info = JSON.parse(run('d1', 'info', name, '-c', config, '--json'));
assert((info.uuid ?? info.database_id) === target.database_id);
if (phase === 'bindings')
  console.log(
    JSON.parse(run('secret', 'list', '-c', config, '--format', 'json')).map(
      (s) => s.name,
    ),
  );
if (phase === 'seed') {
  assert.equal(Number(info.num_tables), 0);
  run(
    'd1',
    'execute',
    name,
    '--remote',
    '-c',
    config,
    '--file',
    path + 'fixture.sql',
    '--yes',
  );
  console.log('Fixture imported');
}
const alias = 'p152-' + name.slice(-12);
const project = 'brilla-study-platform';
const origin = 'https://' + alias + '.' + project + '.pages.dev';
if (phase === 'pages') {
  const app = path + 'app/';
  const worker = 'https://' + name + '.ghwmelite.workers.dev';
  const assets = readdirSync(app + 'assets').filter((f) => f.endsWith('.js'));
  assert(
    assets.some((f) => read(app + 'assets/' + f).includes(worker + '/api')),
  );
  writeFileSync(
    app + '_headers',
    read('public/_headers').replaceAll(
      'https://brilla-api.ghwmelite.workers.dev',
      worker,
    ),
  );
  const out = run(
    'pages',
    'deploy',
    app,
    '--project-name',
    project,
    '--branch',
    alias,
    '--commit-dirty=true',
  );
  assert(out.includes('.pages.dev'));
  console.log(origin);
}
if (phase === 'deploy') {
  const cfg = JSON.parse(read(config));
  cfg.vars.APP_URL = origin;
  save('wrangler.json', cfg);
  const args = ['deploy', '-c', config, '--secrets-file', path + 'keys.json'];
  run(...args, '--dry-run');
  const out = run(...args);
  assert(out.includes(name + '.ghwmelite.workers.dev'));
  console.log(
    'QA deployment verified',
    out.match(/Current Version ID: .+/)?.[0],
  );
}
if (phase === 'report') {
  const data = JSON.parse(
    run(
      'd1',
      'execute',
      name,
      '--remote',
      '-c',
      config,
      '--json',
      '--command',
      `SELECT (SELECT count(*) FROM studio_events) events,(SELECT count(*) FROM studio_latest WHERE stage='published') published,(SELECT count(*) FROM questions) questions,(SELECT count(*) FROM paper_attempts WHERE status='graded') graded,(SELECT group_concat(percentage) FROM paper_attempts) scores,(SELECT count(DISTINCT actor) FROM studio_events) editorial_staff,(SELECT count(*) FROM paper_attempt_answers) answers, (SELECT count(*) FROM users WHERE subscription_tier_id<>'tier_free') upgraded`,
    ),
  );
  console.log(data[0].results);
}
