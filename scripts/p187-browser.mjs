import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
import {sign} from 'hono/jwt';
import puppeteer from 'puppeteer-core';

const read = file => JSON.parse(readFileSync('.cache/p187/'+file+'.json','utf8'));
const {name,vars}=read('wrangler');
assert.match(name,/^brilla-p187-qa-[a-f0-9]{12}$/);
assert.equal(vars.ENVIRONMENT,'staging');
const {QA_GATE,JWT_SECRET}=read('keys');
const host='https://'+name+'.ghwmelite.workers.dev';
const origin=process.argv[2] || 'https://qa.invalid';
const remote=origin!=='https://qa.invalid';
if(remote)assert.match(origin,/^https:\/\/[a-f0-9]{8}\.brilla-study-platform\.pages\.dev$/);
const browser=await puppeteer.launch({channel:'chrome',headless:true});
try{
  for(const width of [320,390,1280]){
    const context=await browser.createBrowserContext();
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.name));
    await page.setViewport({width,height:800});
    await page.evaluateOnNewDocument(()=>{
      delete Navigator.prototype.serviceWorker;
      localStorage.brilla_token='test-student';
      localStorage['brilla-exam']=JSON.stringify({state:{currentExamType:'wassce',hasChosenExamType:true},version:0});
    });
    const token=await sign({userId:'student',exp:Math.floor(Date.now()/1000)+180},JWT_SECRET);
    await page.setRequestInterception(true);
    page.on('request',async r=>{
      const u=new URL(r.url());
      if(u.pathname.startsWith('/api/')){
        const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,PUT,OPTIONS'};
        if(r.method()==='OPTIONS')return r.respond({status:204,headers});
        if((r.method()==='GET'&&['/api/auth/me','/api/growth/daily-goal','/api/growth/study-pulse','/api/progress','/api/questions'].includes(u.pathname))||
          (r.method()==='PUT'&&u.pathname==='/api/growth/daily-goal')){
          try{
            assert.equal(r.headers().authorization,'Bearer test-student');
            const res=await fetch(host+u.pathname+u.search,{method:r.method(),headers:{'X-QA-Gate':QA_GATE,Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',body:r.postData()});
            console.log(width,u.pathname,res.status);
            assert.equal(res.status,200);
            return r.respond({headers,contentType:'application/json',body:await res.text()});
          }catch{errors.push(u.pathname)}
        }
        const free=r.method()==='GET'&&u.pathname==='/api/subscriptions/status';
        if(r.method()!=='GET'&&/payments|subscriptions/.test(u.pathname)) errors.push('unexpected billing write');
        return r.respond({headers,status:free?200:503,contentType:'application/json',body:JSON.stringify(free?{success:true,data:{status:'free',isActive:false,currentPlan:{id:'tier_free'}}}:{success:false})});
      }
      if(u.origin!==origin||r.method()!=='GET')return r.abort();
      if(remote)return r.continue();
      const f=resolve('dist',r.isNavigationRequest()?'index.html':'.'+u.pathname);
      if(!f.startsWith(resolve('dist')+sep)||!existsSync(f))return r.abort();
      return r.respond({contentType:({'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[extname(f)]||'application/octet-stream',body:readFileSync(f)});
    });
    page.setDefaultTimeout(20000);
    await page.goto(origin+'/dashboard');
    const panel='section[aria-labelledby="practice-next"]';
    await page.waitForSelector(panel+' aside summary');
    await page.waitForFunction(()=>document.body.innerText.includes('Saved to your account.'));
    await page.click(panel+' > details > summary');
    const text=await page.$eval(panel,e=>e.innerText);
    assert(text.includes('Arithmetic')&&text.includes('40%')&&text.includes('Core Mathematics'));
    const href=await page.$eval(panel+' a[href^="/exam/practice"]',e=>e.href);
    assert.equal(new URL(href).searchParams.get('difficulty'),'easy');
    assert(await page.$(panel+' a[href="/counselor"]'));
    await page.click(panel+' aside summary');
    assert(await page.$eval(panel,e=>e.scrollWidth<=e.clientWidth));
    await page.click(panel+' aside button');
    const buttons='[aria-label="Daily question goal"] button';
    const expected=width===390?'10 questions':'5 questions';
    assert.equal(await page.$eval(buttons+'[aria-pressed="true"]',e=>e.textContent),expected);
    if(width!==1280){
      await page.click(buttons+'[aria-pressed="false"]');
      await page.waitForFunction(()=>document.body.innerText.includes('Saved to your account.'));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'scoped mission, report, free preview, Brie link and account goal');
    await context.close();
  }
}finally{await browser.close()}
