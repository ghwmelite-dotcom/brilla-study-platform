import { execFileSync } from 'node:child_process';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
const exams = process.argv.includes('--exams');
const pulse = process.argv.includes('--pulse');
assert(!(pulse && exams));
const project = pulse ? 'p187' : exams ? 'p183' : 'p16';
const path = '.cache/' + project + '/';
const read = (f) => readFileSync(f, 'utf8');
const save = (f, x) => writeFileSync(path + f, JSON.stringify(x), { mode: 0o600 });
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' };
function run(...args) {
  try {
    return execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], {
      env,
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 120000,
    });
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
const accounts = JSON.parse(run('whoami', '--json')).accounts.filter((a) => /^ghwmelite@/i.test(a.name));
assert.equal(accounts.length, 1);
env.CLOUDFLARE_ACCOUNT_ID = accounts[0].id;
const phase = process.argv[2];
const token = () => randomBytes(32).toString('hex');
if (phase === 'init') {
  assert(!existsSync(path));
  mkdirSync(path, { recursive: true });
  const name = 'brilla-' + project + '-qa-' + token().slice(0, 12);
  const accounts = {};
  let sql = read('database/schema.sql') + '\n';
  for (const n of ['636', '637', '638', '639', '640', '641', '642', '643', '644',...(exams||pulse?['645','646','647']:[]),...(pulse?['648']:[])]) {
    const file = readdirSync('database/migrations').find((f) => f.startsWith(n + '_'));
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
  for (const id of ['admin', 'director', 'specialist', 'reviewer', 'student', 'peer']) {
    const password = token() + 'Aa1!',
      salt = randomBytes(16);
    accounts[id] = { email: id + '@example.invalid', password };
    const hash = Buffer.concat([salt, pbkdf2Sync(password, salt, 100000, 32, 'sha256')]).toString(
      'base64',
    );
    const values = [
      id,
      accounts[id].email,
      id,
      id === 'peer' ? 'student' : ['student', 'admin'].includes(id) ? id : 'teacher',
      hash,
    ];
    const command =
      "INSERT INTO users(id,email,name,role,password_hash,status,email_verified,is_active,primary_exam_type_id) VALUES(?,?,?,?,?,'approved',1,1,'exam_wassce');";
    db.prepare(command).run(...values);
    sql += command.replace(/\?/g, () => quote.get(values.shift()).value) + '\n';
  }
  const extra = `INSERT INTO questions(id,subject_id,topic_id,question_text,question_type,correct_answer,explanation) VALUES('q','s','topic','What does a denominator mean?','direct_answer','equal parts','The denominator describes the number of equal parts that make a whole.');
 INSERT INTO question_content_releases(question_id,batch_id,quality_assurance,release_channel,content_label,source_url) VALUES('q','test','human_reviewed','production','review','example.invalid');
 INSERT INTO studio_grants(subject,staff,duty,actor) VALUES('s','reviewer','reviewer','admin');
 INSERT INTO library_resources(id,title,resource_type,subject_id,uploaded_by,content_url) VALUES('book','Study fractions','pdf','s','admin','private-location');`;
  db.exec(extra);
  sql += extra;
  if(exams){
    const fixtures=`
INSERT INTO past_papers(id,exam_type_id,subject_id,paper_type_id,year,title,time_allowed,total_marks,total_questions,is_complete) VALUES('paper','exam_wassce','s','pt',2025,'Synthetic',30,1,1,1);
INSERT INTO questions(id,subject_id,topic_id,question_text,question_type,options,correct_answer,explanation,marks,past_paper_id) VALUES('mc','s','topic','Choose one','multiple_choice','[{"id":"A","text":"One"},{"id":"B","text":"Two"}]','A','One is the first positive integer.',1,'paper');
INSERT INTO paper_attempts(id,user_id,paper_id,started_at,time_allowed) VALUES('expired','student','paper',datetime('now','-1 hour'),30),('active','peer','paper',datetime('now'),30);
`;
    db.exec(fixtures);
    sql+=fixtures;
  }
  if (pulse) {
    const fixtures = `
WITH numbers(n) AS (VALUES(1),(2),(3),(4),(5))
INSERT INTO questions(id,exam_type_id,subject_id,topic_id,question_text,question_type,options,correct_answer,explanation,difficulty)
SELECT 'qa'||n,'exam_wassce','s','topic','Which is greater: '||n||' or 9?','multiple_choice',
  '[{"id":"A","text":"9"},{"id":"B","text":"'||n||'"}]','A','Nine is greater than '||n||'.','easy' FROM numbers;
INSERT INTO question_attempts(id,user_id,question_id,user_answer,is_correct,time_taken,created_at)
SELECT 'attempt-'||id,'student',id,CASE WHEN id IN ('qa1','qa2') THEN 'A' ELSE 'B' END,
  id IN ('qa1','qa2'),7,datetime('now','-1 day') FROM questions WHERE difficulty='easy';
INSERT INTO question_attempts(id,user_id,question_id,user_answer,is_correct,time_taken,created_at)
VALUES ('prior','student','qa3','A',1,6,datetime('now','-8 days'));
`;
    db.exec(fixtures);
    assert.equal(db.prepare('SELECT count(*) n FROM practice_question_versions').get().n,6);
    assert.equal(db.prepare('SELECT count(*) n FROM student_daily_goals').get().n,0);
    sql += fixtures;
  }
  db.close();
  const staging = JSON.parse(run('d1', 'info', 'brilla-db-staging', '--env', 'staging', '--json'));
  assert(
    staging.uuid && read('wrangler.toml').includes(staging.uuid) && !staging.uuid.startsWith('aa80'),
  );
  save('accounts.json', accounts);
  save('keys.json', { JWT_SECRET: token(), QA_GATE: token() });
  writeFileSync(path + 'fixture.sql', sql);
  const output = run('d1', 'create', name, '--no-update-config');
  const id = output.match(/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/i)?.[0];
  assert(id && !read('wrangler.toml').includes(id));
  save('wrangler.json', {
    name,
    main: '../../scripts/' + project + '-edge.mjs',
    compatibility_date: '2026-05-12',
    workers_dev: true,
    preview_urls: false,
    vars: {
      ENVIRONMENT: 'staging',
      COUNSELOR_BRIE_ENABLED: 'true',
      APP_URL: 'https://' + name + '.ghwmelite.workers.dev',
      EXPIRES: String(Date.now() + 7200000),
    },
    ...(exams||pulse?{}:{ai: { binding: 'AI' },
    r2_buckets: [{ binding: 'COMMUNITY_FILES', bucket_name: name }],
    durable_objects: { bindings: [{ name: 'COMMUNITY_LIVE', class_name: 'CommunityLive' }] },
    migrations: [{ tag: 'v1', new_sqlite_classes: ['CommunityLive'] }]}),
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
  new RegExp('^brilla-' + project + '-qa-[a-f0-9]{12}$').test(name) &&
    target.database_name === name &&
    !read('wrangler.toml').includes(target.database_id),
);
const info = JSON.parse(run('d1', 'info', name, '-c', config, '--json'));
assert((info.uuid ?? info.database_id) === target.database_id);
if (phase === 'bindings')
  console.log(JSON.parse(run('secret', 'list', '-c', config, '--format', 'json')).map((s) => s.name));
if (phase === 'seed') {
  assert.equal(Number(info.num_tables), 0);
  run('d1', 'execute', name, '--remote', '-c', config, '--file', path + 'fixture.sql', '--yes');
  console.log('Fixture imported');
}

if (phase === 'bucket' && project === 'p16') run('r2', 'bucket', 'create', name, '-c', config);
if (phase === 'deploy') {
  const args = ['deploy', '-c', config, '--secrets-file', path + 'keys.json'];
  run(...args, '--dry-run');
  const out = run(...args);
  assert(out.includes(name + '.ghwmelite.workers.dev'));
  console.log('QA deployment verified');
}
