// Offline by default. --public checks only public documents and static files.
import puppeteer from 'puppeteer-core';
import {readFileSync,existsSync} from 'node:fs';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import {checkBoth,runMonitor} from './journey-target.mjs';
import {appendFileSync} from 'node:fs';

const live=process.argv.includes('--public');
const root=resolve('dist');
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.woff2':'font/woff2'};
async function check(origin){
const browser=await puppeteer.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
const failures=[];
try {
  for(const width of [320,360,1280]){
    const page=await browser.newPage();
    await page.setViewport({width,height:800});
    await page.setBypassServiceWorker(true);
    await page.evaluateOnNewDocument(()=>{
      delete Navigator.prototype.serviceWorker;
    });
    await page.setRequestInterception(true);
    page.on('request',req=>{
      const url=new URL(req.url());
      if(url.origin!==origin || req.method()!=='GET' || url.pathname.startsWith('/api/'))return req.abort();
      if(live){
        if(!['document','script','stylesheet','image','font','manifest'].includes(req.resourceType()))return req.abort();
        return req.continue();
      }
      const path=resolve(root,'.'+url.pathname);
      if(!path.startsWith(root+sep) && path!==root)return req.abort();
      if(req.isNavigationRequest())return req.respond({status:200,contentType:'text/html',body:readFileSync('dist/index.html')});
      if(!existsSync(path)||path===root){
        failures.push([width,url.pathname,'missing asset']);
        return req.abort();
      }
      return req.respond({status:200,contentType:types[extname(path)]||'application/octet-stream',body:readFileSync(path)});
    });
    page.on('response',response=>{
      const path=new URL(response.url()).pathname;
      const type=response.headers()['content-type']?.split(';')[0].trim().toLowerCase();
      if(response.status()===304)return;
      if(response.status()>=400 || (/\.m?js$/.test(path) && !['application/javascript','text/javascript'].includes(type)) ||
         (path.endsWith('.css') && type!=='text/css')){
        failures.push([width,path,response.status(),type]);
      }
    });
    page.on('pageerror',err=> failures.push([width,new URL(page.url()).pathname,err.name]));
    for(const route of ['/','/login','/register','/reset-password','/terms','/privacy','/readiness','/study-minute','/exam-countdown','/pricing','/library']){
      if(width===320 && !['/pricing','/library'].includes(route))continue;
      const response=await page.goto(origin+route,{waitUntil:'networkidle2',timeout:20000});
      // Chrome may revalidate a document already loaded at a different width.
      // A 304 must still pass every DOM, route and layout check below.
      if(!response?.ok() && response?.status()!==304){
        const status=response?.status();
        const mitigation=response?.headers()['cf-mitigated'];
        const error=new Error(`${origin}${route} HTTP ${status}, mitigation: ${mitigation??'none'}`);
        // Only the initial document can select another host. Never discard earlier failures.
        if(width===320 && route==='/pricing')Object.assign(error,{status,mitigation});
        throw error;
      }
      try {
        await page.waitForFunction(()=>sessionStorage.getItem('brilla_splash_shown')==='true' && !document.querySelector('#initial-loader') && document.body.innerText.trim().length>70,{timeout:10000});
      } catch (error) {
        const headers=response?.headers() ?? {};
        console.error('Page readiness failure', {
          route,width,status:response?.status(),type:headers['content-type'],
          edge:headers['cf-ray'],mitigation:headers['cf-mitigated'],
          ...await page.evaluate(()=>({
            root:!!document.querySelector('#root'),loader:!!document.querySelector('#initial-loader'),
            splash:sessionStorage.getItem('brilla_splash_shown')==='true',
            textLength:document.body.innerText.trim().length,
            scripts:document.scripts.length,
          })), failures:failures.slice(-8)
        });
        throw error;
      }
      const state=await page.evaluate(()=>[location.pathname,document.body.innerText.trim().length,document.documentElement.scrollWidth,document.body.innerText.trim().slice(0,45).replaceAll('\n',' ')]);
      const modal = route==='/login' || route==='/register';
      const fallback = await page.evaluate(()=>document.body.innerText.includes('Something went wrong'));
      if(fallback) failures.push([width,route,'error boundary']);
      if(route==='/reset-password'||route==='/terms'){
        await page.waitForSelector('main[tabindex="-1"] h1',{visible:true,timeout:3000});
      }
      if(modal) await page.waitForSelector(route==='/login'?'input[type=password]':'button h3',{visible:true,timeout:5000});
      if(state[0]!== (modal?'/':route)||state[2]>width)failures.push([width,route,state]);
      if(route==='/pricing'||route==='/library'){
        for(const href of ['/login','/register']){
          const fits=await page.evaluate(path=>{
            const box=document.querySelector('header a[href="'+path+'"]')?.getBoundingClientRect();
            return box && box.width>0 && box.left>=0 && box.right<=innerWidth;
          },href);
          if(!fits)failures.push([width,route,href,'header action outside viewport']);
        }
      }
      if (!modal) {
        const skip = await page.evaluate(()=>{
          const links = [...document.querySelectorAll('a')].filter(a=>a.textContent.trim()==='Skip to main content');
          if (links.length!==1) return 'links: '+links.length;
          links[0].focus();
          links[0].click();
          return document.activeElement === (document.querySelector('main') || document.getElementById('root'));
        });
        if(skip!==true)failures.push([width,route,'skip',skip]);
      }
      console.log(width,route,...state);
    }
    await page.close();
  }
} finally {await browser.close();}
assert.deepEqual(failures,[]);
}

function summarize(target,failure){
  const report=(failure??'All 24 public checks passed')+' on '+target;
  console.log(report);
  if(process.env.GITHUB_STEP_SUMMARY){
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,'- '+report+'\n');
  }
}
if(live){
  if(process.env.GITHUB_EVENT_NAME==='workflow_dispatch'||process.argv.includes('--both')){
    await checkBoth(check,summarize);
  }else{
    const target=await runMonitor(check);
    if(target.endsWith('.pages.dev'))summarize('https://brillaprep.org','Cloudflare challenge; unverified');
    summarize(target);
  }
}else await check('https://qa.invalid');
