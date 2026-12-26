// Disposable workerd + local D1. Never loads Wrangler credentials, dev vars or remote bindings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID, createHmac} from 'node:crypto';
import {build} from 'esbuild';
import Database from 'better-sqlite3';
import {setTimeout as delay} from 'node:timers/promises';
import {createServer} from 'node:http';
import {receiver} from './qa-growth-hook.mjs';
import {Miniflare,convertV4MiniflareOptions,Response as LocalResponse} from 'miniflare';

const sandbox=process.argv.includes('--sandbox');
const external=process.argv.includes('--delivery');
if(external&&!sandbox)throw Error('Delivery requires sandbox');
let key='';
if(sandbox){
  if(process.stdin.isTTY)throw Error('Use the secure PowerShell launcher.');
  for await(const chunk of process.stdin)key+=chunk;
  key=key.trim();
  if(!/^sk_test_[A-Za-z0-9]+$/.test(key))throw Error('Paystack TEST secret required. No provider request sent.');
}
const bundle=await build({stdin:{contents:"export {default} from './workers/api/index.ts'",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'browser',target:'es2022',write:false});
const schema=new Database(':memory:');
schema.exec(readFileSync('database/schema.sql','utf8'));
schema.exec(readFileSync('database/migrations/636_growth_engine.sql','utf8'));
const ddl=schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
schema.close();

let returned;
const browserReturn=new Promise(resolve=>{returned=resolve});
const landing=createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname!=='/sponsor'||!charge||url.searchParams.get('reference')!==charge.reference){
    res.writeHead(404).end();
    return;
  }
  res.once('finish',returned);
  res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'});
  res.end('BrillaPrep test checkout returned. Check PowerShell for the verified result. This page does not confirm payment.');
});
await new Promise(resolve=>landing.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+landing.address().port;
const secret='sk_test_'+randomUUID();
const signing=external?key:secret;
let verification,charge;
let initialized=false;
const marker=randomUUID();
async function provider(path,body){
  if(!sandbox||!key.startsWith('sk_test_'))throw Error('Test key required');
  const response=await fetch('https://api.paystack.co/transaction/'+path,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  if(!response.ok)throw Error('Sandbox provider returned HTTP '+response.status);
  const payload=await response.json();
  if(!payload.status||payload.data?.reference!==charge.reference)throw Error('Sandbox reference mismatch');
  if(!body&&(payload.data.domain!=='test'||payload.data.amount!==5000||payload.data.currency!=='GHS'))
    throw Error('Unexpected sandbox transaction');
  return payload;
}
const mf=new Miniflare(convertV4MiniflareOptions({
  host:'127.0.0.1',port:0,d1Persist:false,workers:[{name:'growth-local',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-12',
  d1Databases:['DB'],
  bindings:{ENVIRONMENT:'staging',APP_URL:origin,REGISTRATION_MODE:'open',JWT_SECRET:randomUUID(),
    RESEND_API_KEY:'local-sink',PAYSTACK_SECRET_KEY:secret,PAYSTACK_WEBHOOK_SECRET:signing,SPONSOR_CHECKOUT_ENABLED:'true'},
  async outboundService(req){
    const url=new URL(req.url);
    if(url.href==='https://api.resend.com/emails'){
      const mail=await req.json();
      verification=mail.html.match(/mode=verify-email(?:&|&amp;)token=([a-zA-Z0-9_-]+)/)?.[1]??verification;
      return LocalResponse.json({id:randomUUID()});
    }
    if(url.origin==='https://api.paystack.co' && req.headers.get('authorization')==='Bearer '+secret){
      if(url.pathname==='/transaction/initialize'){
        const candidate=await req.json();
        if(initialized||candidate.email!=='guardian+'+marker+'@example.com'||candidate.amount!==5000||
           candidate.currency!=='GHS'||!/^SUB_[a-f0-9-]+$/.test(candidate.reference))return new LocalResponse('Blocked',{status:403});
        initialized=true;
        charge=candidate;
        if(sandbox)return LocalResponse.json(await provider('initialize',charge));
        return LocalResponse.json({status:true,data:{reference:charge.reference,authorization_url:'https://checkout.paystack.com/local-only'}});
      }
      if(charge && url.pathname==='/transaction/verify/'+charge.reference){
        if(sandbox)return LocalResponse.json(await provider('verify/'+charge.reference));
        return LocalResponse.json({status:true,data:{reference:charge.reference,status:'success',amount:charge.amount,currency:'GHS',domain:'test'}});
      }
    }
    return new LocalResponse('Blocked',{status:403});
  }
  }]
}));
const dispatch=(raw,signature)=>mf.dispatchFetch(origin+'/api/payments/webhook',{method:'POST',headers:{
  'Content-Type':'application/json','x-paystack-signature':signature},body:raw});
let hook;
async function api(path,body,token){
  const res=await mf.dispatchFetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{
    'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const json=await res.json();
  assert(res.ok && json.success,path+' failed: '+res.status+' '+(json.error??''));
  return json.data;
}
try{
  const db=await mf.getD1Database('DB');
  for(let i=0;i<ddl.length;i+=50)await db.batch(ddl.slice(i,i+50).map(({sql})=>db.prepare(sql)));
  await db.batch([
    db.prepare("INSERT INTO subscription_tiers(id,name,slug,price_monthly,price_yearly,ai_grading_quota) VALUES('tier_free','Free','free',0,NULL,0),('tier_student_monthly','Student Monthly','student-monthly',50,NULL,10)"),
    db.prepare("INSERT INTO affiliate_tiers(id,name,title,min_referrals,commission_rate) VALUES('tier_scout','Scout','Scout',0,0)")
  ]);
  console.log('Fresh local D1: baseline + growth schema, synthetic tiers only');
  const id=randomUUID();
  for(const stage of ['visit','start','finish'])await api('growth/visit',{id,channel:'school',stage});
  const credentials={email:'growth-'+randomUUID()+'@example.invalid',password:randomUUID()+'Aa1!'};
  const account=await api('auth/register',{...credentials,name:'Growth Test',role:'student',schoolLevel:'shs',yearGroup:2});
  assert(account.token&&account.user.role==='student'&&!account.user.emailVerified);
  assert(verification,'No verification email captured');
  await api('auth/verify-email',{token:verification});
  const login=await api('auth/login',credentials);
  assert(login.token&&login.user.id===account.user.id);
  const token=login.token;
  await api('growth/link',{id},token);
  const saved=await api('growth/plan',{exam:'WASSCE',subject:'Chemistry',answers:[0,1,2,3,0,1,2,3,0,1]},token);
  await api('growth/plan',{version:saved.version,day:0,done:true},token);
  assert.equal((await api('growth/plan',undefined,token)).completed,1);
  const student=()=>db.prepare('SELECT email_verified,subscription_tier_id,subscription_expires_at FROM users WHERE id=?').bind(account.user.id).first();
  assert.equal((await student()).email_verified,1);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM growth_visits WHERE student=? AND finished IS NOT NULL').bind(account.user.id).first()).n,1);
  console.log('PASS registration, captured verification link, login, visitor attribution, study plan persistence');
  const link=await api('payments/sponsor/create',{plan:'tier_student_monthly'},token);
  const offer=await api('payments/sponsor/preview',link);
  assert.equal(offer.pesewas,5000);
  hook=await receiver('/paystack/'+marker,()=>charge?.reference,dispatch);
  if(external){
    const address=await hook.publish(process.argv[process.argv.indexOf('--delivery')+1]);
    console.log('Only in Paystack TEST mode, save this temporary Test Webhook URL before opening checkout:',address);
    console.log('Restore your previous TEST URL immediately after the run. Do not change Live mode.');
  }
  const checkout=await api('payments/sponsor/pay',{...link,pesewas:offer.pesewas,email:'guardian+'+marker+'@example.com'});
  assert.equal(charge.amount,5000);
  assert.equal((await student()).subscription_tier_id,'tier_free');
  if(sandbox){
    if(!/^https:\/\/checkout\.paystack\.com\/[a-zA-Z0-9_-]+$/.test(checkout.url))throw Error('Unexpected checkout URL');
    console.log('Open this test checkout in your browser. Use only Paystack test details. Leave this window open:',checkout.url);
    const deadline=Date.now()+600000;
    while(true){
      await delay(5000);
      const {data}=await provider('verify/'+charge.reference);
      if(data.status==='success')break;
      if(data.status==='failed'||Date.now()>deadline)throw Error('Sandbox payment not confirmed.');
    }
    if(!external){
      const result=await api('payments/verify/'+charge.reference,undefined,token);
      assert.equal(result.status,'success');
      console.log('PASS Paystack test-mode verification and local callback settlement');
    }
  }
  if(!external){
    const body=JSON.stringify({event:'charge.success',data:{reference:charge.reference,domain:'test',amount:5000,currency:'GHS'}});
    const send=(payload,signature)=>fetch(hook.url,{method:'POST',headers:{'x-paystack-signature':signature},body:payload});
    assert.equal((await send(body,'')).status,401);
    assert.equal((await send(body.replace(charge.reference,'wrong'),'0'.repeat(128))).status,409);
    assert.equal((await send(body,'0'.repeat(128))).status,401);
    assert.equal((await send(body,createHmac('sha512',secret).update(body).digest('hex'))).status,200);
  }
  const event=await Promise.race([hook.received,delay(external?180000:5000,undefined,{ref:false}).then(()=>{throw Error('No valid signed delivery. Do not pay again.')})]);
  if(external||!sandbox){
    const row=await db.prepare("SELECT settlement_source FROM payment_transactions WHERE reference=? AND status='success'").bind(charge.reference).first();
    assert.equal(row?.settlement_source,'webhook');
    const receipt=await db.prepare("SELECT count(*) n FROM payment_webhook_receipts WHERE transaction_reference=? AND outcome='applied'").bind(charge.reference).first();
    assert.equal(receipt.n,1);
  }
  const settled=await student();
  assert.equal(settled.subscription_tier_id,'tier_student_monthly');
  assert(settled.subscription_expires_at);
  assert.equal((await dispatch(event.raw,event.signature)).status,200);
  assert.deepEqual(await student(),settled);
  console.log(external?'PASS actual signed Paystack TEST delivery, verified webhook settlement, one receipt and replay':sandbox?'PASS sandbox payment; local signed webhook replay only':'PASS LOCAL SIMULATION ONLY: checkout, verified settlement and webhook replay');
  if(sandbox){
    console.log('Payment verified. Waiting up to 90 seconds for the browser redirect. No further payment needed.');
    await Promise.race([browserReturn,delay(90000,undefined,{ref:false})]);
    console.log('Local return page closed. You can close the checkout tab.');
  }else{
    const redirect=new URL(charge.callback_url);
    assert.equal(redirect.origin,origin);
    assert.equal((await fetch(redirect,{redirect:'error'})).status,404);
    redirect.searchParams.set('reference',charge.reference);
    const response=await fetch(redirect,{redirect:'error'});
    assert.equal(response.status,200);
    await response.text();
    await Promise.race([browserReturn,delay(3000,undefined,{ref:false}).then(()=>{throw Error('Return not received')})]);
    console.log('PASS local browser return after settlement');
  }
}finally{hook?.close();landing.close();await mf.dispose()}
