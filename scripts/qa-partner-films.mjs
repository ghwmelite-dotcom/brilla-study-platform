// Browser QA. Run on a local build, immutable preview or production shell. All API calls are simulated.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
const origin=process.argv[2] || 'https://qa.invalid';
const weekly=process.argv.includes('--weekly')
const remote=origin!=='https://qa.invalid';
if(remote)assert.match(origin,/^https:\/\/(?:[a-f0-9]{8}\.brilla-study-platform\.pages\.dev|brillaprep\.org)$/);
const browser=await puppeteer.launch({channel:'chrome',headless:true});
try{
for(const width of [1280,390,320]){
 const context=await browser.createBrowserContext();
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setViewport({width,height:780});
 await page.evaluateOnNewDocument((width)=>{
   delete Navigator.prototype.serviceWorker;
   if(location.pathname==='/affiliate')localStorage.brilla_token='fake-student';
   Object.defineProperty(navigator.connection,'saveData',{value:width===320});
   if(width===390) Object.defineProperty(window,'VideoEncoder',{value:undefined});
 },width);
 await page.setRequestInterception(true);
 page.on('request',r=>{
   const u=new URL(r.url());
   if(u.pathname.startsWith('/api/')){
     const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS'};
     if(r.method()==='OPTIONS')return r.respond({status:204,headers});
     const auth=u.pathname==='/api/auth/me'&&r.headers().authorization==='Bearer fake-student';
     const mock={
     '/api/partner-hub/videos':r.method()==='POST'?JSON.parse(r.postData()):{enabled:true,emailEligible:true,emailEnabled:false,rows:[{video:'bece-2026-12-28',visits:30,signups:12,paid:5},{video:'practice',visits:14,signups:3,paid:1}],untagged:4},
     '/api/exam-calendar':{schedules:[{exam:'bece',confirmed:true,start:'2027-05-05',end:'2027-05-12',source:'https://waecgh.org/',papers:[]}],subjects:[]},
     '/api/affiliates/profile':{id:'aff',userId:'student',referralCode:'QUIZDEMO',referralLink:'https://brillaprep.org/ref/QUIZDEMO',tier:{title:'Scout',commissionRate:0.2},stats:{successfulConversions:1,effectiveReferrals:1},nextTier:{title:'Explorer',minReferrals:5}},
     '/api/partner-hub/me':{verified:true,preference:'official',pilots:[{id:'one',state:width===390?'accepted':'offered',creator:'Demo Academy',channel:'Demo channel',fee_ghs:200,pay_days:2,claimed:0}],activity:[]},
     '/api/affiliates/challenges':[]
   }[u.pathname];
   if(mock)return r.respond({headers,contentType:'application/json',body:JSON.stringify({success:true,data:mock})})
   const plans=[{id:'tier_student_yearly',name:'Student Yearly',priceYearly:480,isActive:true},{id:'tier_student_monthly',name:'Student Monthly',priceMonthly:50,isActive:true}];
     if (r.method()==='GET' && ['/api/subscriptions/plans','/api/progress'].includes(u.pathname)){
       const data=u.pathname.endsWith('plans')?plans:{userId:'student',topicProgress:[],totalAttempted:0};
       return r.respond({headers,contentType:'application/json',body:JSON.stringify({success:true,data})});
     }
     if(r.method()!=='GET' && /subscriptions|payments|auth/.test(u.pathname)) errors.push('unexpected write');
     return r.respond({headers,status:auth?200:503,contentType:'application/json',body:JSON.stringify(auth?{success:true,data:{id:'student',name:'TestLearner',role:'student',status:'approved',isActive:true,primaryExamTypeId:'bece'}}:{success:false,error:'offline'})});
   }
   if(u.protocol==='blob:')return r.continue();
   if(u.origin!==origin||r.method()!=='GET')return r.abort();
   if(remote)return r.continue();
   const f=resolve('dist',r.isNavigationRequest()?'index.html':'.'+u.pathname);
   if(!f.startsWith(resolve('dist')+sep)||!existsSync(f))return r.abort();
   return r.respond({contentType:({'.m4a':'audio/mp4','.mp4':'video/mp4','.webp':'image/webp','.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[extname(f)]||'application/octet-stream',body:readFileSync(f)});
 });
 page.setDefaultTimeout(12000);

 const choose=async(label)=>{
 const el=await page.waitForFunction(s=>Array.from(document.querySelectorAll('dialog[open] button,.ph button')).find(b=>b.textContent.trim().startsWith(s)),{},label)
 await el.asElement().click()
 }
 try{
 await page.goto(origin+'/affiliate',{waitUntil:'domcontentloaded'})
 await choose('Marketing studio')
 await page.waitForSelector('.bpAlerts button')
 assert.match(await page.$eval('.bpResults summary',e=>e.innerText), /6 paid signups/)
 await page.click('.bpResults summary')
 await page.click('.bpAlerts button[aria-label="Monday email"]')
 await page.waitForSelector('.bpAlerts button[aria-label="Monday email"][aria-pressed=true]')
 const control='.bpAlerts button[aria-label="Monday video alerts"]'
 await page.click(control)
 await page.waitForSelector(control+'[aria-pressed=false]')
 assert.equal(await page.$eval('.bpResults',e=>e.scrollWidth<=e.clientWidth+1), true)
 await page.$eval('.bpResults',e=>e.scrollIntoView())
 await page.screenshot({path:'dist/insights-'+width+'.png'})
 await page.click('.bpResults summary')
 await page.waitForSelector('.bpFilms')
 if (!weekly)await choose('Year-round')
 if(width===390)assert.equal(await page.$eval('.bpShelf [aria-pressed=true]',e=>e.innerText),'Year-round')
 if(width===320) {
   await page.waitForSelector('.bpFilmCopy button')
   assert.match(await page.$eval('.bpFilmCopy',e=>e.innerText),/Prepare video/)
   await choose('Prepare video')
 }
 for (let i=0;i<(width===1280?(weekly?5:4):1);i++){
   if(i) await (await page.$$('.bpFilmList button'))[i].click()
   await page.waitForSelector('.bpDownload,.bpFilmCopy [role=alert]',{timeout:65000})
   assert.ok(await page.$('.bpDownload'))
   await page.waitForFunction(()=>document.querySelector('.bpScreen video')?.readyState>=1)
   const stats=await page.evaluate(async()=>{
     const v=document.querySelector('.bpScreen video'),a=document.querySelector('.bpDownload')
     return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,name:a.download,
       caption:document.querySelector('.bpFilmCopy textarea').value,
       overflow:[...document.querySelectorAll('.bpFilms,.bpFilmList,.bpFilmCopy,.ph,main')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)}
   })
   console.log(width,i,stats.name,stats.duration,stats.overflow,errors)
   assert.equal(stats.width,720)
   assert.equal(stats.height,1280)
   assert.equal(stats.overflow.length,0)
   assert.ok(stats.caption.includes('https://brillaprep.org/ref/QUIZDEMO'))
   assert.equal(stats.caption.includes('Paid partnership'),width===390)
   await page.$eval('.bpFilms',e=>e.scrollIntoView())
   if(!i)await page.screenshot({path:'dist/'+(weekly?'week-':'film-')+width+'.png'})
   if(width===390){assert.ok(stats.name.includes('standard'));continue}
   assert.ok(stats.name.includes('QUIZDEMO'))
   const key = weekly ? ['bece','wassce','nsmq','tour','season'][i]+'-'+stats.name.slice(7,17):['practice','soil','turn','bond'][i]
   assert.ok(stats.caption.includes('https://brillaprep.org/ref/QUIZDEMO?v='+key+'.') || stats.caption.includes('https://brillaprep.org/ref/QUIZDEMO?v='+key+' '))
   if(width===1280){
     const path=resolve('dist',weekly?'weekly-review':'studio-review')
     const fs=await import('node:fs')
     fs.mkdirSync(path,{recursive:true})
     const client=await page.createCDPSession()
     await client.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:path})
     if(fs.existsSync(resolve(path,stats.name)))throw Error('Use an empty output folder for '+stats.name)
     await page.click('.bpDownload')
     for(let n=0;n<80&&!fs.existsSync(resolve(path,stats.name));n++)await new Promise(done=>setTimeout(done,100))
     await new Promise(done=>setTimeout(done,500))
     assert.ok(fs.statSync(resolve(path,stats.name)).size>100000)
     await client.detach()
   }
 }
 await page.click('.bpExtras summary')
 await page.waitForSelector('.phStudio canvas')
 assert.deepEqual(errors,[])
 } catch(e){console.log(e.message,errors,(await page.evaluate(()=>document.querySelector('.bpFilmCopy')?.innerText||document.body.innerText)).slice(0,420)); throw e}
 finally{await context.close()}
}
}finally{await browser.close()}
