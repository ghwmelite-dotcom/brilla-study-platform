// Local-only UI smoke test. No external traffic, persisted browser profile or real credentials.
import puppeteer from 'puppeteer-core';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';

const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));
assert(executablePath,'Set CHROME_PATH');
process.env.VITE_API_URL='/api';
process.env.VITE_SPONSOR_CHECKOUT_ENABLED='true';
const server=await createServer({server:{host:'127.0.0.1',port:5179,strictPort:true,proxy:{},open:false},logLevel:'error'});
let browser;
try{
  await server.listen();
  browser=await puppeteer.launch({executablePath,headless:true});
  const page=await browser.newPage();
  page.setDefaultNavigationTimeout(120000);
  page.setDefaultTimeout(15000);
  const origin='http://127.0.0.1:5179';
  const errors=[];
  const visits=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.setRequestInterception(true);
  page.on('request',request=>{
    const url=new URL(request.url());
    if(url.origin!==origin)return request.abort();
    if(!url.pathname.startsWith('/api/'))return request.continue();
    if(url.pathname==='/api/growth/visit')visits.push(JSON.parse(request.postData()));
    const data=url.pathname.endsWith('/sponsor/preview')?{name:'Student Monthly',cycle:'monthly',pesewas:5000}:null;
    return request.respond({status:200,contentType:'application/json',body:JSON.stringify({success:true,data})});
  });
  const fits=async()=>{
    const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert(size[0]<=size[1], 'Horizontal overflow '+size);
  };
  for(const width of [360,390,1280]){
    await page.setViewport({width,height:800});
    await page.goto(origin+'/readiness?ref=QA',{waitUntil:'domcontentloaded'});
    console.log(width,'loaded');
    await page.waitForSelector('main select');
    await page.select('main label:nth-of-type(2) select','English Language');
    await fits();
    await page.click('main button');
    for(let i=0;i<10;i++){
      await page.waitForSelector('fieldset input');
      await fits();
      await page.click('fieldset label');
      await page.waitForSelector('main button:enabled');
      await page.click('main button');
    }
    await page.waitForSelector('main a[href="/register?ref=QA"]');
    await fits();
    await page.click('main a[href="/register?ref=QA"]');
    console.log(width,'finished assessment');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('button h3')).some(el=>el.textContent==='Student'));
    assert.equal(new URL(page.url()).searchParams.get('ref'),'QA');
    await page.goto(origin+'/sponsor#'+'a'.repeat(64),{waitUntil:'domcontentloaded'});
    await page.waitForSelector('main input[type=email]');
    assert.equal(new URL(page.url()).hash,'');
    await fits();
    console.log(width,'px: assessment, registration handoff and simulated sponsor preview passed');
  }
  await page.setViewport({width:360,height:800});
  for(const [code,exam,subject] of [['t2612311bc','BECE','Computing'],['y2612312nc','NSMQ','Chemistry'],['i2612313wd','WASSCE','Social Studies'],['v2612313we','WASSCE','English Language']]){
    await page.goto(origin+'/q/'+code,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('main select');
    assert.deepEqual(await page.$$eval('main select',items=>items.map(el=>el.value)),[exam,subject]);
    await fits();
    await page.click('main button');
    for(let i=0;i<10;i++){
      await page.waitForSelector('fieldset input');
      await fits();
      await page.click('fieldset label');
      await page.waitForSelector('main button:enabled');
      await page.click('main button');
    }
    await page.waitForSelector('main a[href="/register"]');
    await fits();
    assert.deepEqual([...new Set(visits.filter(x=>x.video===code).map(x=>x.stage))].sort(),['finish','start','visit']);
    console.log('Video link',code,'passed through to registration');
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  await server.close();
}
