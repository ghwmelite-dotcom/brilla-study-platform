// Run with Chrome installed after a change to the brand or exam offer.
import puppeteer from 'puppeteer-core'
import {readFileSync} from 'node:fs'

const logo=readFileSync('public/icons/icon-192x192.png').toString('base64')
const browser=await puppeteer.launch({channel:'chrome',headless:true})
try {
  const page=await browser.newPage()
  await page.setViewport({width:1200,height:628})
  await page.setContent(`<!doctype html><html lang="en-GH"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;padding:62px 76px;color:white;font-family:"Segoe UI",Arial,sans-serif;
    background:radial-gradient(ellipse 70% 120% at 85% 15%,#086554 0%,#003d32 62%,#002e27 100%);overflow:hidden;height:628px}
    header{display:flex;align-items:center;gap:18px;font-size:44px;font-weight:750;letter-spacing:-1.6px}
    h1{font-size:82px;line-height:1.06;letter-spacing:-1.5px;margin:59px 0 25px;font-weight:700}
    em{font-style:normal;color:#ffda44}p{font-size:30px;color:#d6f8e9;margin:0;font-weight:500}
    footer{display:flex;gap:21px;align-items:center;font-size:26px;position:absolute;bottom:58px;font-weight:700;letter-spacing:1.8px}
    i{width:8px;height:8px;border-radius:50%;background:#ffda44}
    svg{position:absolute;right:5px;top:71px}small{position:absolute;right:70px;bottom:58px;font-size:25px;color:#cef4e4}
    .trim{position:absolute;bottom:0;left:0;width:100%;height:9px;background:linear-gradient(90deg,#e34549 33.33%,#ffda44 33.33% 66.66%,#12bc7d 66.66%)}
  </style><header><img src="data:image/png;base64,${logo}" width="76" height="76" alt="">Brilla Prep</header>
  <h1>Exam practice<br>for <em>Ghana.</em></h1>
  <p>Free quizzes, worked answers and video lessons</p>
  <footer>BECE<i></i>WASSCE<i></i>NSMQ</footer><small>brillaprep.org</small>
  <svg viewBox="-235 -220 470 440" width="462" height="420" fill="none">
   <circle r="213" stroke="#5ad1af" stroke-opacity=".24"/><circle r="184" stroke="#5ad1af" stroke-opacity=".25" stroke-dasharray="2 9" stroke-width="7"/>
   <g stroke="#a1f3cc" stroke-width="4">
    <ellipse rx="170" ry="62" transform="rotate(-30)"/><ellipse rx="170" ry="62" transform="rotate(30)"/><ellipse rx="170" ry="62" transform="rotate(90)"/>
   </g>
   <g fill="#ffda44"><circle cx="147" cy="-85" r="14"/><circle cx="-147" cy="-85" r="12"/><circle cy="170" r="15"/>
    <path d="M0 -49 11 -15 48 -15 18 6 29 41 0 20 -29 41 -18 6 -48 -15 -11 -15Z"/></g>
  </svg><div class="trim"></div></html>`)
  await page.screenshot({path:'public/brilla-prep-ghana.png'})
} finally {await browser.close()}
