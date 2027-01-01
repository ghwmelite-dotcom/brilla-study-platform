import puppeteer from 'puppeteer-core'
import {strict as assert} from 'node:assert'
import {readFileSync,existsSync} from 'node:fs'
import {resolve,sep,extname} from 'node:path'

// Isolated browser, local bundle, synthetic identity. All external requests are blocked.
const origin='https://qa.invalid'
const browser=await puppeteer.launch({channel:'chrome',headless:true})
const assets={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp'}
try {
 for(const width of [390,1280]){
  const context=await browser.createBrowserContext()
  const page=await context.newPage()
  page.setDefaultTimeout(15000)
  await page.setViewport({width,height:800})
  const errors=[],writes=[]
  const user={id:'test',email:'test@example.org',name:'Test Partner',role:'student',status:'approved',isActive:true,partnerHome:true}
  const offer={id:'preview',creator:user.name,channel:'Test channel',state:'offered',fee_ghs:200,pay_days:2,claimed:0}
  let verified=false, profileUnavailable=false
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>d.accept())
  await page.evaluateOnNewDocument(()=>{
   delete Navigator.prototype.serviceWorker
   window.turnstile={render:(_,opts)=>{queueMicrotask(()=>opts.callback('offline'));return 'widget'},remove:()=>{},reset:()=>{}}
  })
  await page.setRequestInterception(true)
  page.on('request',r=>{
   const u=new URL(r.url())
   if(u.pathname.startsWith('/api/')){
    const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS'}
    if(r.method()==='OPTIONS')return r.respond({status:204,headers})
    const reply=(data,status=200)=>r.respond({headers,contentType:'application/json',status,body:JSON.stringify({success:status===200,data})})
    const path=u.pathname.slice(4)
    if(r.method()==='POST'){
     const body=JSON.parse(r.postData()||'{}')
     if(path==='/auth/register'||path==='/auth/login'){
      if(path==='/auth/register')writes.push(body.partnerEntry)
      return reply({status:'approved',user,token:'offline'})
     }
     if(path==='/partner-hub/me'){
      writes.push(body.action)
      if(body.action==='claim')offer.claimed=1
      if(body.action==='start')offer.trial_end=new Date(Date.now()+14*86400000).toISOString(),offer.trial_start=new Date().toISOString()
      return reply({})
     }
    }
    if(path==='/auth/me')return reply(user)
    if(path==='/affiliates/profile')return profileUnavailable?reply({},503):reply({userId:user.id,referralCode:'DEMO',referralLink:'https://qa.invalid/ref/DEMO',tier:{title:'Scout',commissionRate:.2},stats:{successfulConversions:0,effectiveReferrals:0},nextTier:{title:'Explorer',minReferrals:5}})
    if(path==='/partner-hub/me')return reply({verified,preference:'official',pilots:verified?[offer]:[],activity:[]})
    if(path==='/partner-hub/videos')return reply({enabled:true,emailEligible:true,emailEnabled:false,rows:[],untagged:0})
    if(path==='/affiliates/challenges')return reply([])
    return reply({},503)
   }
   if(u.origin!==origin||r.method()!=='GET')return r.abort()
   const file=resolve('dist',r.isNavigationRequest()?'index.html':'.'+u.pathname)
   if(!file.startsWith(resolve('dist')+sep)||!existsSync(file))return r.abort()
   return r.respond({contentType:assets[extname(file)]||'application/octet-stream',body:readFileSync(file)})
  })
  const go=path=>page.goto(origin+path,{waitUntil:'domcontentloaded'})
  const click=async label=>{
    const btn=await page.waitForFunction(s=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(s)&&!b.matches(':disabled')),{},label)
    await btn.asElement().click()
  }
  const signIn=async register=>{
    await page.waitForSelector('dialog[open] input[type=email]')
    if(register)await page.type('dialog[open] input[autocomplete=name]',user.name)
    await page.type('dialog[open] input[type=email]',user.email)
    for(const input of await page.$$('dialog[open] input[type=password]'))await input.type('OfflineOnly123!')
    await page.waitForSelector('dialog[open] button[type=submit]:enabled')
    await page.click('dialog[open] button[type=submit]')
  }
  try{
   await go('/register?affiliate=official')
   await click('Official partner')
   await signIn(true)
   await page.waitForSelector('.ph .phNote')
   assert.deepEqual(writes,['official'])
   assert.equal(await page.$('.phCampaign'),null)
   verified=true
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
   await click('Claim invitation')
   await click('Start complimentary')
   await page.waitForSelector('.phCampaign a[href="/dashboard"]')
   assert.deepEqual(writes,['official','claim','start'])
   assert(await page.$eval('.phCampaign',e=>e.scrollWidth<=e.clientWidth+1))
   profileUnavailable=true
   await page.reload({waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>document.body.innerText.includes('Retry Partner Hub'))
   assert(!await page.evaluate(()=>document.body.innerText.includes('Join Affiliate Program')))
   profileUnavailable=false
   await click('Retry Partner Hub')
   await page.waitForSelector('.phCampaign a[href="/dashboard"]')
   await page.evaluate(()=>localStorage.clear())
   await go('/affiliate?studio=weekly')
   await signIn(false)
   await page.waitForSelector('.bpAlerts')
   assert.equal(page.url(),origin+'/affiliate?studio=weekly')
   assert.deepEqual(errors,[])
   console.log(width,'PASS official registration, verification refresh, claim, access, recovery and weekly link')
  }catch(err){console.error(page.url(),errors,writes,await page.evaluate(()=>document.querySelector('dialog[open]')?.innerText||document.body.innerText.slice(0,500)));throw err}
  finally{await context.close()}
 }
}finally{await browser.close()}
