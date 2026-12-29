import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import { readFileSync } from 'node:fs';

export async function runBrowser(mf, tokens, gate) {
  const script = (
    await build({
      stdin: {
        contents: `
 import {BrowserRouter} from 'react-router-dom';
 import StudyMinute from './src/pages/StudyMinute';
 import {createRoot} from 'react-dom/client';
 import {useAuthStore} from './src/stores/authStore';
 import {ChatSidebar} from './src/components/chat/ChatSidebar';
 import {Subjects} from './src/components/chat/Subjects';
 import {useChatStore} from './src/stores/chatStore';
 const id=location.pathname.split('/').pop();
 useAuthStore.setState({user:{id,name:id,status:'approved',role:'student'},isAuthenticated:true});
 createRoot(document.querySelector('main')).render(id==='minute'?<BrowserRouter><StudyMinute/></BrowserRouter>:<><Subjects embedded/><ChatSidebar/></>);
 `,
        resolveDir: process.cwd(),
        loader: 'tsx',
      },
      alias: { '@': resolve('src') },
      bundle: true,
      write: false,
      jsx: 'automatic',
      define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' },
    })
  ).outputFiles[0].text;
  const css = (
    await postcss([tailwind('./tailwind.config.js')]).process(readFileSync('src/index.css', 'utf8'), {
      from: 'src/index.css',
    })
  ).css;
  const origin = (await mf.ready).origin;
  if (gate) assert.match(origin, /^https:\/\/brilla-p16-qa-[0-9a-f]{12}\.ghwmelite\.workers\.dev$/);
  else assert.match(origin, /^http:\/\/127\.0\.0\.1:/);
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  try {
    async function open(user, width) {
      const ctx = await browser.createBrowserContext(),
        page = await ctx.newPage();
      page.setDefaultTimeout(gate ? 35000 : 10000);
      await page.setViewport({ width, height: 844 });
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        const url = new URL(req.url());
        if (url.origin !== origin && url.origin !== origin.replace(/^http/, 'ws'))
          return void req.abort();
        if (url.pathname.startsWith('/client/')) return void req.continue();
        if (url.pathname.startsWith('/api/chat/'))
          return void req.continue(gate ? { headers: { ...req.headers(), 'x-p16-gate': gate } } : {});
        void req.respond({ contentType: 'application/json', body: '{"success":true,"data":[]}' });
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error') console.log(msg.text().slice(0, 240));
      });
      page.on('response', (res) => {
        if (res.status() >= 400) console.log(new URL(res.url()).pathname, res.status());
      });
      page.on('pageerror', (err) => console.error(err.message.slice(0, 140)));
      await page.goto(origin + '/client/' + user);
      await page.evaluate((value) => localStorage.setItem('brilla_token', value), tokens[user]);
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ content: script });
      await page.waitForFunction(
        (n) => document.body.innerText.includes(n + ' subjects'),
        {},
        gate ? 2 : 69,
      );
      await page.type(
        'input[aria-label="Search subjects or programmes"]',
        gate ? 'mathematics wassce' : 'fractions wassce',
      );
      await page.waitForFunction(() => document.querySelectorAll('main section button').length === 1);
      await page.click('main section button');
      await page.waitForSelector('textarea');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      return page;
    }
    const first = await open(gate ? 'student' : 'one', 1366),
      second = await open(gate ? 'peer' : 'two', 390);
    await first.bringToFront();
    await first
      .waitForFunction(() => document.body.innerText.includes('2 connected'))
      .catch(async (e) => {
        for (const p of [first, second])
          console.log(await p.evaluate(() => document.body.innerText.slice(-360)));
        throw e;
      });
    await first.type('textarea', 'How do we compare fractions?');
    await first.keyboard.press('Enter');
    await second.bringToFront();
    await second.waitForFunction(() => document.body.innerText.includes('How do we compare fractions?'));
    await first.bringToFront();
    await first.waitForFunction(() =>
      [...document.querySelectorAll('.group')].some(
        (el) =>
          el.innerText.includes('How do we compare fractions?') && el.innerText.includes('Delivered'),
      ),
    );
    await second.bringToFront();
    await first.bringToFront();
    await first.click('[aria-label="Record a voice note"]');
    await first.waitForSelector('[aria-label="Stop recording"]');
    await new Promise((resolve) => setTimeout(resolve, 550));
    await first.click('[aria-label="Stop recording"]');
    await first.waitForSelector('[aria-label="Remove attachment"]');
    await first.focus('textarea');
    await first.keyboard.press('Enter');
    await second.bringToFront();
    await second.waitForFunction(() => document.body.innerText.includes('Download voice note'));
    await second.click('summary');
    await second.waitForSelector('input[aria-label="Study topic"]', { visible: true });
    await second.click('details button');
    await second.waitForFunction(() => /denominator/i.test(document.body.innerText));
    await first.bringToFront();
    if (gate)
      assert.ok(
        await second.evaluate(() => document.body.innerText.includes('AI explanation')),
        'Expected real inference',
      );
    await first.setOfflineMode(true);
    await first.type('textarea', 'Offline draft');
    await first.keyboard.press('Enter');
    await first.waitForFunction(() => document.body.innerText.includes('queued in this tab'));
    await first.setOfflineMode(false);
    await second.bringToFront();
    await second.waitForFunction(() => document.body.innerText.includes('Offline draft'));
    await second.goto(origin + '/client/minute?q=0');
    await second.addStyleTag({ content: css });
    await second.addScriptTag({ content: script });
    await second.waitForSelector('article button');
    await second.click('article button:nth-of-type(2)');
    await second.waitForFunction(() => document.body.innerText.includes('Correct'));
    await second.click('article section button');
    await second.waitForFunction(() => document.body.innerText.includes('Quadratics'));
    console.log('PASS mobile Study Minute, worked answer and next exercise');
    console.log(
      'PASS isolated desktop/mobile subject search, two-account chat, delivered receipt, Brie and offline resume',
    );
  } finally {
    await browser.close();
  }
}
