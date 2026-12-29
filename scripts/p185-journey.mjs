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
for(const width of [320,390,1280]){
 const context=await browser.createBrowserContext();
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.name));
 await page.setViewport({width,height:780});
 await page.evaluateOnNewDocument(()=>{
   delete Navigator.prototype.serviceWorker;
   if(location.pathname==='/dashboard')localStorage.brilla_token='fake-student';
   Object.defineProperty(navigator.connection,'saveData',{value:true});
 });
 await page.setRequestInterception(true);
 page.on('request',r=>{
   const u=new URL(r.url());
   if(u.pathname.startsWith('/api/')){
     const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS'};
     if(r.method()==='OPTIONS')return r.respond({status:204,headers});
     const auth=u.pathname==='/api/auth/me'&&r.headers().authorization==='Bearer fake-student';
     const plans=[{id:'tier_student_yearly',name:'Student Yearly',priceYearly:480,isActive:true},{id:'tier_student_monthly',name:'Student Monthly',priceMonthly:50,isActive:true}];
     if (r.method()==='GET' && ['/api/subscriptions/plans','/api/progress'].includes(u.pathname)){
       const data=u.pathname.endsWith('plans')?plans:{userId:'student',topicProgress:[],totalAttempted:0};
       return r.respond({headers,contentType:'application/json',body:JSON.stringify({success:true,data})});
     }
     if(r.method()!=='GET' && /subscriptions|payments|auth/.test(u.pathname)) errors.push('unexpected write');
     return r.respond({headers,status:auth?200:503,contentType:'application/json',body:JSON.stringify(auth?{success:true,data:{id:'student',name:'TestLearner',role:'student',status:'approved',isActive:true,primaryExamTypeId:'bece'}}:{success:false,error:'offline'})});
   }
   if(u.origin!==origin||r.method()!=='GET')return r.abort();
   if(remote)return r.continue();
   const f=resolve('dist',r.isNavigationRequest()?'index.html':'.'+u.pathname);
   if(!f.startsWith(resolve('dist')+sep)||!existsSync(f))return r.abort();
   return r.respond({contentType:({'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[extname(f)]||'application/octet-stream',body:readFileSync(f)});
 });
 page.setDefaultTimeout(12000);
 const click=async text=>{
   const button=await page.waitForFunction(label=>Array.from(document.querySelectorAll(label==='Register to choose'?'button':'dialog[open] button')).find(b=>!b.disabled&&b.offsetWidth&&b.textContent.trim().startsWith(label)),{},text);
   await button.asElement().click();
   console.log(width,text);
 };
 await page.goto(origin+'/pricing');
 await click('Register to choose');
 await click('Student');
 await click('Junior High');
 await page.waitForSelector('dialog button[aria-pressed="true"]');
 assert.equal(await page.evaluate(()=>document.querySelector('dialog button[aria-pressed="true"]').textContent.trim().startsWith('Yearly')),true);
 await click('Free');
 await click('Continue');
 await page.waitForSelector('dialog input[type="password"]',{visible:true});
 assert.ok(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=innerWidth));
 await page.goto(origin+'/dashboard');
 await page.waitForSelector('#practice-next',{visible:true});
 await page.click('a[href="/practice?mode=drill&count=5"]');
 await page.waitForFunction(()=>document.body.innerText.includes('Ready to practice 5 questions'));
 assert.deepEqual(errors,[]);
 console.log('PASS',width,'yearly discovery, explicit free selection, registration form, synthetic dashboard and five-question start');
 await context.close();
}
}finally{await browser.close()}
