// Local build or immutable Cloudflare preview only. All API calls are simulated.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
const origin=process.argv[2] || 'https://qa.invalid';
const remote=origin!=='https://qa.invalid';
if(remote)assert.match(origin,/^https:\/\/[a-f0-9]{8}\.brilla-study-platform\.pages\.dev$/);
const browser=await puppeteer.launch({channel:'chrome',headless:true});
try{
for(const width of [320,390,768]){
 const context=await browser.createBrowserContext();
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.name));
 await page.setViewport({width,height:780});
 await page.evaluateOnNewDocument(()=>{
   delete Navigator.prototype.serviceWorker;
   if(location.pathname==='/library')localStorage.brilla_token='fake-student';
   Object.defineProperty(navigator.connection,'saveData',{value:true});
 });
 await page.setRequestInterception(true);
 page.on('request',r=>{
   const u=new URL(r.url());
   if(u.pathname.startsWith('/api/')){
     const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS'};
     if(r.method()==='OPTIONS')return r.respond({status:204,headers});
     const auth=u.pathname==='/api/auth/me'&&r.headers().authorization==='Bearer fake-student';
     if(u.pathname.includes('/featured'))errors.push('featured download');
     return r.respond({headers,status:auth?200:503,contentType:'application/json',body:JSON.stringify(auth?{success:true,data:{id:'student',name:'TestLearner',role:'student',status:'approved',isActive:true,primaryExamTypeId:'bece'}}:{success:false,error:'offline'})});
   }
   if(u.origin!==origin||r.method()!=='GET')return r.abort();
   if(remote)return r.continue();
   const f=resolve('dist',r.isNavigationRequest()?'index.html':'.'+u.pathname);
   if(!f.startsWith(resolve('dist')+sep)||!existsSync(f))return r.abort();
   return r.respond({contentType:({'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[extname(f)]||'application/octet-stream',body:readFileSync(f)});
 });
 page.setDefaultTimeout(12000);
 await page.goto(origin+'/login');
 await page.waitForSelector('dialog[open] input[type=password]',{visible:true});
 assert.ok(await page.evaluate(()=>document.activeElement.closest('dialog')!==null));
 await page.keyboard.press('Escape');
 await page.waitForSelector('dialog[open]',{hidden:true});
 await page.goto(origin+'/library');
 await page.waitForFunction(()=>document.querySelectorAll('nav[aria-label="Quick navigation"] a').length===5);
 const boxes=await page.$$eval('nav[aria-label="Quick navigation"] a',els=>els.map(e=>e.getBoundingClientRect().toJSON()));
 assert.ok(boxes.every(b=>b.left>=0&&b.right<=width&&b.width>=48&&b.height>=48),JSON.stringify(boxes));
 await page.click('#site-navigation-toggle');
 await page.waitForFunction(()=>document.activeElement.id==='site-navigation');
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>document.activeElement.id==='site-navigation-toggle');
 assert.deepEqual(errors,[]);
 console.log('PASS',width,'dialog, five targets, drawer, Escape, simulated data saver');
 await context.close();
}
}finally{await browser.close()}
