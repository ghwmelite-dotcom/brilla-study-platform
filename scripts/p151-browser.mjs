import { api, base, headers, read, home } from './p151-session.mjs';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
let browser, page, stage;
const mark = (s) => {
  stage = s;
  console.log(s);
};
const title = process.argv[2] || 'Arithmetic ' + randomUUID().slice(0, 6);
assert(/^Arithmetic [a-f0-9]{6}$/.test(title));
const sessions = read('sessions');
async function open(id, width = 1366, path = '/academic-studio') {
  if (page) await page.browserContext().close();
  const context = await browser.createBrowserContext();
  page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.setBypassServiceWorker(true);
  page.on('response', (r) => {
    if (r.url().startsWith(base + '/api/studio'))
      console.log(r.url().split('?')[0], r.status());
  });
  page.on('pageerror', (e) =>
    console.log('Page error', e.message.slice(0, 90)),
  );
  page.on('response', (r) => {
    if (r.url().startsWith(base + '/api/auth'))
      console.log('Session', r.status());
  });
  await page.setViewport({
    width,
    height: width < 600 ? 844 : 900,
    isMobile: width < 600,
    hasTouch: width < 600,
  });
  await page.setRequestInterception(true);
  page.on('dialog', (d) => d.accept());
  page.on('request', async (req) => {
    const url = new URL(req.url());
    if (
      url.origin === home ||
      (req.method() === 'OPTIONS' && url.origin === base)
    )
      return req.continue().catch(() => {});
    if (url.origin !== base) return req.abort().catch(() => {});
    return req
      .continue({ headers: { ...req.headers(), ...headers } })
      .catch(() => {});
  });
  await page.evaluateOnNewDocument(
    (token) => {
      sessionStorage.setItem('brilla_splash_shown', 'true');
      if (location.origin === token.origin)
        localStorage.setItem('brilla_token', token.value);
      localStorage.setItem(
        'brilla-exam',
        JSON.stringify({
          state: { currentExamType: 'wassce', hasChosenExamType: true },
          version: 0,
        }),
      );
    },
    { origin: home, value: sessions[id] },
  );
  await page.goto(home + path, {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
}
async function wait(s) {
  await page.waitForFunction((s) => document.body.innerText.includes(s), {}, s);
}
async function click(label, selector = 'button') {
  const handle = await page.waitForFunction(
    (s, sel) =>
      Array.from(document.querySelectorAll(sel)).find(
        (b) =>
          b.innerText?.trim().includes(s) &&
          b.getClientRects().length &&
          !b.matches(':disabled'),
      ),
    {},
    label,
    selector,
  );
  await handle.asElement().click();
}
async function fill(label, value, n = 0) {
  const handle = await page.waitForFunction(
    (s, n) =>
      Array.from(document.querySelectorAll('label'))
        .filter((l) => l.textContent.trim().startsWith(s))
        [n]?.querySelector('input,textarea,select'),
    {},
    label,
    n,
  );
  const field = handle.asElement();
  if (await field.evaluate((el) => el.tagName === 'SELECT'))
    await field.select(value);
  else {
    await field.focus();
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await field.type(value);
  }
}
async function shot(name) {
  const width = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  assert(width <= 1, 'overflow ' + width);
  await page.screenshot({ path: '.cache/p152/' + name + '.png' });
}
async function grant(id, target) {
  const desk = await api(id, 'studio/s/desk');
  if (desk.staff.some((s) => s.id === target && s.duty === target)) return;
  if (!(await page.$('details[open]'))) await click('Subject team', 'summary');
  await fill('Verified teacher email', target + '@example.invalid');
  await fill('Role', target);
  assert(await page.$eval('input[name=email]', (e) => e.checkValidity()));
  const response = page.waitForResponse(
    (r) => r.request().method() !== 'OPTIONS' && r.url().endsWith('/assign'),
    { timeout: 20000 },
  );
  await click('Assign or replace');
  assert.equal((await response).status(), 200);
  await wait('Assignment updated');
}
async function act(label, stage) {
  const response = page.waitForResponse(
    (r) => r.request().method() !== 'OPTIONS' && r.url().endsWith('/edit'),
  );
  await click(label);
  const res = await response;
  assert.equal(res.status(), 200);
  await wait('Recorded: ' + stage);
}
async function student(width, expected) {
  mark('Student ' + width);
  await open('student', width, '/mock-exams');
  await click(title);
  await wait('Start Paper');
  await click('Start Paper');
  for (const [i, answer] of [
    'Four',
    expected === 100 ? 'Six' : 'Eight',
  ].entries()) {
    const saved = page.waitForResponse(
      (r) => r.request().method() !== 'OPTIONS' && r.url().endsWith('/answer'),
    );
    await click(answer);
    assert.equal((await saved).status(), 200);
    await shot('exam-' + width);
    await click(i ? 'Finish' : 'Next');
  }
  await wait('Submit Paper?');
  const submitted = page.waitForResponse(
    (r) => r.request().method() !== 'OPTIONS' && r.url().endsWith('/submit'),
  );
  await page.evaluate(() =>
    Array.from(document.querySelectorAll('button'))
      .filter((b) => b.innerText.trim() === 'Submit')
      .at(-1)
      .click(),
  );
  const res = await submitted;
  assert.equal(res.status(), 200);
  const result = (await res.json()).data;
  console.log('Grade', result.percentageScore, result.status);
  assert.equal(result.percentageScore, expected);
  await wait(expected + '%');
  await page.reload();
  await wait(expected + '%');
  await shot('score-' + width);
  await click(width === 390 ? 'Try Another Mock' : 'Back to Mock Exams');
  await page.waitForFunction(() => location.pathname === '/mock-exams');
}
try {
  browser = await puppeteer.launch({
    headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  mark(title);
  if (!process.argv[2]) {
    mark('Admin');
    await open('admin');
    await grant('admin', 'director');
    mark('Director');
    await open('director');
    await grant('director', 'specialist');
    await grant('director', 'reviewer');
    mark('Specialist');
    await open('specialist');
    await click('New manuscript');
    await fill('Manuscript type', 'mock');
    await fill('Title', title);
    await fill('Source', 'Original QA fixture only');
    for (const i of [0, 1]) {
      if (i) await click('Add question');
      await fill(
        'Prompt',
        i ? 'What is three plus three?' : 'What is two plus two?',
        i,
      );
      for (const [j, v] of ['Two', 'Four', 'Six', 'Eight'].entries())
        await fill('Option ' + 'ABCD'[j], v, i);
      await fill('Correct option', i ? 'C' : 'B', i);
      await fill(
        'Worked solution',
        i ? 'Two groups of three total six.' : 'A pair plus a pair makes four.',
        i,
      );
    }
    await act('Save draft', 'draft');
    await shot('specialist');
    await act('Submit for review', 'submitted');
    mark('Reviewer mobile');
    await open('reviewer', 390);
    await click(title);
    await fill(
      'Review note',
      'Arithmetic, level and marking checked against the fixture.',
    );
    await shot('review');
    await act('Endorse', 'reviewed');
    mark('Director approval');
    await open('director');
    await click(title);
    await fill('Review note', 'Approved for isolated testing only.');
    await act('Approve', 'approved');
    assert(
      !(await api('student', 'studio-mocks?exam=wassce')).some(
        (p) => p.title === title,
      ),
    );
    await act('Publish to students', 'published');
  }
  assert(
    (await api('student', 'studio-mocks?exam=wassce')).some(
      (p) => p.title === title,
    ),
  );
  await student(1366, 100);
  await student(390, 50);
  console.log('PASS both layouts');
} catch (e) {
  console.log('Failed', stage, String(e.message).slice(0, 115));
  if (page)
    console.log(
      (await page.evaluate(() => document.body.innerText)).slice(-480),
    );
  process.exitCode = 1;
} finally {
  await browser?.close();
}
