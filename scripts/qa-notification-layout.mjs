// Local component fixture. All network traffic is blocked, including API requests.
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import postcss from 'postcss';
import tailwind from 'tailwindcss';

const js = (await build({
  stdin: { loader:'tsx', resolveDir:process.cwd(), contents:`
    import {createRoot} from 'react-dom/client';
    import {MemoryRouter} from 'react-router-dom';
    import {NotificationDropdown} from '@/components/header/NotificationDropdown';
    import {AdminNotificationDropdown} from '@/components/admin/layout/AdminNotificationDropdown';
    import {useNotificationStore} from '@/stores/notificationStore';
    useNotificationStore.setState({unreadCount:22, fetchNotifications:async()=>{},
      notifications:Array.from({length:22},(_,i)=>({id:String(i),type:'system',title:'Study reminder',message:'Read a lesson',createdAt:new Date().toISOString()}))});
    const Panel = window.admin ? AdminNotificationDropdown : NotificationDropdown;
    createRoot(document.querySelector('main')).render(<MemoryRouter><Panel isOpen onClose={()=>{}}/></MemoryRouter>);
  `}, bundle:true, write:false, jsx:'automatic', alias:{'@':resolve('src')},
  define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"'}
})).outputFiles[0].text;
const css = (await postcss([tailwind('./tailwind.config.js')]).process(readFileSync('src/index.css','utf8'),{from:'src/index.css'})).css;
const browser = await puppeteer.launch({channel:'chrome',headless:true});
try {
  mkdirSync('.gstack/qa-reports/screenshots', {recursive:true});
  for (const admin of [false,true]) for (const width of [360,1280]) {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('pageerror', e => console.error(e.message));
    page.on('request', r => r.isNavigationRequest() ? r.respond({status:200,contentType:'text/html',body:'<!doctype html>'}) : r.abort());
    await page.goto('http://127.0.0.1/');
    await page.setViewport({width,height:640,hasTouch:width===360});
    await page.setContent('<main style="position:absolute;right:100px;top:20px;height:36px"></main>');
    await page.addStyleTag({content:css});
    await page.addScriptTag({content:'window.admin='+admin+';'+js});
    await page.waitForSelector('h3',{timeout:4000});
    const box = await page.evaluate(()=>{
      const {left,right,bottom}=document.querySelector('h3').parentElement.parentElement.parentElement.getBoundingClientRect();
      return {left,right,bottom};
    });
    assert.ok(box.left>=0 && box.right<=width && box.bottom<=640,JSON.stringify(box));
    const control = await page.waitForSelector('button[aria-label^="Delete notification"]',{timeout:1500});
    if (width === 360) assert.equal(await control.evaluate(el => getComputedStyle(el).opacity), '1');
    await page.screenshot({path:'.gstack/qa-reports/screenshots/'+(admin?'admin':'student')+'-'+width+'.png'});
    console.log('PASS',admin?'admin':'student',width,box);
    await page.close();
  }
} finally { await browser.close(); }
