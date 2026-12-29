import puppeteer from 'puppeteer-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import {readFileSync,mkdirSync} from 'node:fs';

export async function browserQA(mf,tokens){
 const origin=(await mf.ready).origin;
 assert.match(origin,/^http:\/\/127\.0\.0\.1:/);
 const script=(await build({stdin:{contents:`
 import {MinuteHub} from './src/components/dashboard/MinuteHub';
 import StudyMinute from './src/pages/StudyMinute';
 import {Subjects} from './src/components/chat/Subjects';
 import {BrowserRouter,Routes,Route} from 'react-router-dom';
 import {createRoot} from 'react-dom/client';
 import {api} from './src/lib/api';
 import {useAuthStore} from './src/stores/authStore';
 const id=location.pathname.split('/').pop();
 const token=localStorage.getItem('brilla_token');
 api.setToken(token);
 useAuthStore.setState({user:{id,role:'student'},isAuthenticated:true});
 createRoot(document.querySelector('main')).render(<BrowserRouter><Routes>
 <Route path="/client/:id" element={<MinuteHub/>}/>
 <Route path="/study-minute" element={<StudyMinute/>}/>
 <Route path="/community" element={<Subjects embedded/>}/>
 </Routes></BrowserRouter>);
 `,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,jsx:'automatic',alias:{'@':resolve('src')},
 define:{'import.meta.env':'{"VITE_P17_ENABLED":"true"}','process.env.NODE_ENV':'"production"'}})).outputFiles[0].text;
 const css=(await postcss([tailwind('./tailwind.config.js')]).process(readFileSync('src/index.css','utf8'),{from:'src/index.css'})).css;
 const browser=await puppeteer.launch({channel:'chrome',headless:true});
 try{
 mkdirSync('.cache/p16',{recursive:true});
 for(const [width,id] of [[360,'four'],[768,'seven'],[1280,'five']]){
 const page=await browser.newPage();
 page.setDefaultTimeout(8000);
 await page.setViewport({width,height:820});
 await page.setRequestInterception(true);
 page.on('request',r=>new URL(r.url()).origin===origin?r.continue():r.abort());
 page.on('response',r=>{if(r.status()>=400)console.log(new URL(r.url()).pathname,r.status())});
 page.on('pageerror',e=>console.error(e.message.slice(0,130)));
 await page.goto(origin+'/client/'+id);
 await page.evaluate(token=>localStorage.setItem('brilla_token',token),tokens[id]);
 await page.addStyleTag({content:css});
 await page.addScriptTag({content:script});
 const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.waitForSelector('a[href^="/study-minute"]');
 await fits();
 await page.focus('summary');
 await page.keyboard.press('Enter');
 await page.click('fieldset button');
 await page.waitForSelector('button[aria-pressed="true"]:enabled');
 await page.waitForFunction(()=>document.body.innerText.includes('BECE'));
 await fits();
 await page.screenshot({path:'.cache/p16/hub-'+width+'.png',fullPage:true});
 await page.click('a[href^="/study-minute"]');
 await page.waitForSelector('article button:enabled');
 await page.click('article button:enabled');
 await page.waitForFunction(()=>document.body.innerText.includes('Daily result recorded'));
 await fits();
 await page.click('a[href^="/community"]');
 await page.waitForFunction(()=>document.body.innerText.includes('Review your draft'));
 await fits();
 console.log('PASS',width,'dashboard, keyboard onboarding, exam change, answer persistence, subject handoff');
 await page.close();
 }
 }finally{await browser.close()}
}
