// Exercise Chrome's real module loader, CacheStorage and service worker on loopback.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const worker = readFileSync('dist/sw.js');
const requests = [];
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('Cache-Control','no-store');
  if (url.pathname === '/sw.js') {
    res.setHeader('Content-Type','text/javascript');
    return res.end(worker);
  }
  if (url.pathname.startsWith('/assets/')) {
    requests.push(url.pathname + url.search);
    if (url.pathname === '/assets/test.js' && url.searchParams.get('__brilla_retry') === '1') {
      res.setHeader('Content-Type','text/javascript');
      return res.end('export default 42;');
    }
  }
  res.setHeader('Content-Type','text/html');
  res.end('<!doctype html><title>Fallback</title>');
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser;
try {
  browser = await puppeteer.launch({channel:'chrome',headless:true});
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(async()=>{
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:10000});
  assert.equal(await page.evaluate(async()=>(await import('/assets/test.js')).default),42);
  assert.equal(await page.evaluate(async()=>{
    try { await import('/assets/missing.js'); return false; }
    catch { return !(await caches.match('/assets/missing.js')); }
  }),true);
  await page.setOfflineMode(true);
  assert.equal(await page.evaluate(async()=> (await fetch('/assets/test.js')).text()),'export default 42;');
  assert.deepEqual(requests,['/assets/test.js','/assets/test.js?__brilla_retry=1','/assets/missing.js','/assets/missing.js?__brilla_retry=1']);
  console.log('PASS browser chunk recovery, bounded retries, HTML rejection and offline reuse');
} finally {
  await browser?.close();
  server.close();
}
