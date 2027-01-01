import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const origin = 'https://brillaprep.org'
const read = name => readFileSync(new URL('../dist/' + name, import.meta.url), 'utf8')
const documentFor = name => new JSDOM(read(name), { url: origin }).window.document
const sitemap = new JSDOM(read('sitemap.xml'), { contentType: 'text/xml' }).window.document
const urls = [...sitemap.querySelectorAll('loc')].map(node => node.textContent)
const paths = urls.map(url => new URL(url).pathname)
const release = JSON.parse(read('revision-release.json'))
assert.match(release.version, /^[a-f0-9]{64}$/)
assert.equal(release.pages, paths.filter(path=>path.startsWith('/revision/videos/')).length)
const resources=['/about','/schools','/contact','/editorial-standards','/study-planner']
const banks=['physics','mathematics','chemistry','biology'].map(s=>'/formulas/'+s+'/')
const study=['/revision/','/formulas/',...banks]
const expected = [...study,...resources,'/revision/videos/', '/', '/readiness', '/exam-timetable', '/bece-2027', '/wassce-2027', '/nsmq', '/pricing', '/tutors', '/study-minute']
assert.equal(new Set(paths).size, urls.length, 'Duplicate sitemap entry')
for (const path of expected) assert(paths.includes(path), 'Missing ' + path)
assert(paths.includes('/telegram/'))
for (const subject of ['physics','biology','chemistry']) assert(paths.includes('/science-practicals/'+subject+'/'))
assert(!paths.some(p=>p.startsWith('/virtual-lab')))
assert(paths.filter(p => p.startsWith('/revision/')).length >= 9)
assert(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'))
const live = process.env.VITE_DEPLOYMENT_TARGET === 'production' &&
  (!process.env.CF_PAGES_BRANCH || process.env.CF_PAGES_BRANCH === 'main')
const htmlFiles=readdirSync(new URL('../dist/',import.meta.url),{recursive:true}).filter(x=>x.endsWith('.html'))
const policy=read('_headers')
for (const file of htmlFiles) {
  const html=read(file.replaceAll('\\','/'))
  const tags=[...html.matchAll(/<script id="brilla-google-tag">([\s\S]*?)<\/script>/g)]
  assert.equal(tags.length,live?1:0,'Google tag count for '+file)
  assert.equal(html.split('googletagmanager.com/gtm.js?id=GTM-5SQ8TBB9').length,live?2:1,file)
  if (!live) continue
  assert(html.indexOf(tags[0][0])<html.indexOf('</head>'),file)
  const hash=createHash('sha256').update(tags[0][1]).digest('base64')
  assert(policy.includes("'sha256-"+hash+"'"),'Tag blocked by CSP on '+file)
}
const links = new Map()
const topicPages = paths.filter(path => !path.startsWith('/revision/videos/') && /^\/revision\/[^/]+\/[^/]+\/$/.test(path))
assert(topicPages.length >= 29, 'Missing topic lessons')
for (const path of ['/revision/bece-computing/', '/revision/bece-social-studies/']) {
  assert(paths.includes(path) && topicPages.some(p=>p.startsWith(path)), 'Missing guide or lesson ' + path)
}
const agriculture = '/revision/wassce-agricultural-science/'
assert.equal(paths.includes(agriculture+'waterlogging-and-drainage/'), paths.includes(agriculture))
const filmed = topicPages.filter(p => read(p.slice(1)+'index.html').includes('https://www.youtube.com/shorts/'))
assert(filmed.length >= 4, 'Missing original video lessons')
const titles = new Set()
const descriptions = new Set()
for (const url of urls) {
  const path = new URL(url).pathname
  assert.equal(url, origin + path)
  const doc = documentFor(path.slice(1) + (path.endsWith('/') ? 'index.html' : '.html'))
  const one = selector => {
    const elements = doc.querySelectorAll(selector)
    assert.equal(elements.length, 1, path + ' needs one ' + selector)
    return elements[0]
  }
  assert.equal(one('link[rel=canonical]').href, url)
  assert.equal(one('meta[property="og:url"]').content, url)
  assert.equal(one('meta[property="og:title"]').content, one('title').textContent)
  const robots = one('meta[name=robots]').content
  if (live) assert.match(robots, /^index,/, path)
  if (!live && (process.env.VITE_DEPLOYMENT_TARGET || process.env.CF_PAGES_BRANCH)) assert.match(robots, /^noindex/, path)
  const description = one('meta[name=description]').content
  assert(description.length > 50 && !descriptions.has(description), path)
  assert(doc.title.length > 10 && !titles.has(doc.title), path)
  titles.add(doc.title)
  descriptions.add(description)
  assert(one('#root main h1').textContent.trim(), path)
  if(path==='/' || path.startsWith('/revision/videos/')) one('main a[href="/telegram/"]')
  if(path.startsWith('/science-practicals/')){
    const lesson=JSON.parse(one('#brilla-schema').textContent)['@graph'].find(n=>n['@type']==='LearningResource')
    assert.equal(lesson.url,url)
    assert.equal(doc.querySelectorAll('main details p').length,lesson.teaches.length)
    assert.equal(doc.querySelectorAll('main a[href^="/virtual-lab/"]').length,lesson.teaches.length)
  }
  if(path==='/pricing'){
    const faq=JSON.parse(one('#brilla-schema').textContent)['@graph'].find(n=>n['@type']==='FAQPage')
    for(const question of faq.mainEntity)assert(doc.querySelector('main').textContent.includes(question.acceptedAnswer.text))
  }
  if(path==='/telegram/') one('main a[href="https://t.me/BrillaPrepCommunityBot"]')
  if(path.startsWith('/revision/videos/')) {
    assert(!doc.querySelector('script[type=module][src]'), path)
    const graph=JSON.parse(one('#brilla-schema').textContent)['@graph']
    const entity=graph.find(entry=>entry['@id']===graph.find(node=>node['@type']==='WebPage').mainEntity['@id'])
    if(path === '/revision/videos/'){
      assert.equal(entity['@type'],'ItemList')
      const directory=[...doc.querySelectorAll('main section li a')]
      assert.equal(directory.length,entity.numberOfItems)
      assert.deepEqual(entity.itemListElement,directory.map((a,i)=>({
        '@type':'ListItem',position:i+1,name:a.querySelector('span').textContent,url:a.href,
      })))
      assert.deepEqual(directory.map(a=>a.pathname).sort(),[...filmed,...paths.filter(p=>p.startsWith(path)&&p!==path)].sort())
    }else{
      assert.equal(entity['@type'],'LearningResource')
      for(const section of doc.querySelectorAll('article section')){
        assert(section.id && one('#'+section.id+' a[href="#'+section.id+'"]'))
        assert(section.querySelector('h3').textContent.trim() && section.querySelector('details p').textContent.trim())
      }
      assert(doc.querySelector('article details'), 'Missing worked answer ' + path)
      assert(doc.querySelector('article a[href^="https://www.youtube.com/"]'), path)
      assert(doc.querySelector('main a[href^="/readiness?"]'), path)
    }
  } else if(study.includes(path)){
    one('main.fb')
    one('script[src="/formula-tools.js"]')
    one('link[href="/formula-bank.css"]')
    const list=JSON.parse(one('#brilla-schema').textContent)['@graph'].find(item=>item['@type']==='ItemList')
    assert.equal(list.numberOfItems,doc.querySelectorAll('[data-item]').length)
    for(const item of list.itemListElement)assert(paths.includes(new URL(item.url).pathname),item.url)
    if(path.startsWith('/formulas/')){
      assert(list.numberOfItems>0)
      for(const a of doc.querySelectorAll('a[download]'))assert.equal(read(a.pathname.slice(1)).slice(0,5),'%PDF-')
      for(const card of doc.querySelectorAll('article'))assert(card.querySelector('details .fb-result')&&!card.textContent.includes('NaN'))
    }
  } else if(resources.includes(path)){
    one('.bpInfo article')
    one('link[href="/study-resources.css"]')
    assert(!doc.querySelector('script[type=module][src]'))
    if(path==='/study-planner')one('script[src="/study-week.js"]')
  } else assert(doc.querySelector('script[type=module][src]'), path)
  if(path==='/'){
    const graph=JSON.parse(one('#brilla-schema').textContent)['@graph']
    assert(graph.some(item=>item['@type']==='WebSite' && item.name==='Brilla Prep' && item.url===origin+'/'))
    assert(graph.some(item=>item['@type']==='EducationalOrganization' && item.logo===origin+'/icons/icon-512x512.png'))
    assert(one('link[rel=icon][sizes="192x192"]').href===origin+'/icons/icon-192x192.png')
    assert(doc.title.startsWith('Brilla Prep | '))
  }
  assert(JSON.parse(one('#brilla-schema').textContent)['@graph'].some(item => item['@type'] === 'WebPage' && item.url === url))
  if (path === '/revision/bece-integrated-science/') {
    assert.equal(doc.querySelectorAll('#changes-of-state details').length, 2)
  }
  if (path === '/nsmq') {
    assert.equal(doc.querySelectorAll('#science-riddles details').length, 2)
    for (const id of ['waves','ions']) {
      const section = one('#science-follow-ups #' + id)
      assert.equal(section.querySelectorAll('details').length, 2)
      assert(section.querySelector('details p')?.textContent.trim())
    }
  }
  if (topicPages.includes(path)) {
    if (filmed.includes(path)) assert.match(one('article a[href^="https://www.youtube.com/shorts/"]').href, /\/shorts\/[\w-]{11}$/)
    assert(one('article a[href^="/readiness?"]').href.includes('subject='))
    assert(doc.querySelectorAll('article details').length >= 4, 'Missing offline answers ' + path)
    const resource = JSON.parse(one('#brilla-schema').textContent)['@graph'].find(item => item['@type'] === 'LearningResource')
    assert(resource?.isAccessibleForFree)
    if (!filmed.includes(path)) assert.equal(resource.subjectOf, undefined)
    else assert.equal(resource.subjectOf.url, one('article a[href^="https://www.youtube.com/shorts/"]').href)
  }
  links.set(path, [...doc.querySelectorAll('main a[href]')].map(a => a.pathname))
  doc.defaultView.close()
}
for (const path of topicPages.filter(p=>p.startsWith('/revision/nsmq-'))) {
  assert([...links].filter(([from,children])=>from!==path && children.includes(path)).length>=2,'Isolated NSMQ lesson '+path)
}
for (const exam of ['bece','wassce','nsmq']) {
  const prefix='/revision/videos/'+exam+'-'
  if(paths.some(p=>p.startsWith(prefix)))assert(links.get('/schools').some(p=>p.startsWith(prefix)&&paths.includes(p)), 'Missing class video for '+exam)
}
const reached = new Set(['/'])
for (const path of reached) for (const child of links.get(path) || []) reached.add(child)
for (const path of paths) assert(reached.has(path), 'Unlinked ' + path)
for (const page of ['404', 'app-shell', 'login', 'register', 'practice', 'admin', 'admin/users']) {
  assert(!paths.includes('/' + page))
  assert.match(documentFor(page + '.html').querySelector('meta[name=robots]').content, /^noindex/)
}
const redirects = read('_redirects')
if(live){
 const worker=(await import('data:text/javascript;base64,'+Buffer.from(read('_worker.js')).toString('base64'))).default
 const routes=JSON.parse(read('_routes.json'))
 const env={ASSETS:{fetch:()=>new Response(null,{status:204})}}
 const handle=(path,method='GET',host='https://www.brillaprep.org')=>worker.fetch(new Request(host+path,{method}),env)
 assert(routes.include.includes('/google-measure'))
 assert(routes.include.includes('/ref/*'))
 const invite=await handle('/ref/test01/?next=ignored','GET',origin)
 assert.equal(invite.status,302)
 assert.equal(invite.headers.get('Location'),'https://brilla-api.ghwmelite.workers.dev/api/affiliates/ref/TEST01')
 assert.equal((await handle('/ref/test01?v=bece-2027-01-04&next=ignore','GET',origin)).headers.get('Location'),'https://brilla-api.ghwmelite.workers.dev/api/affiliates/ref/TEST01?v=bece-2027-01-04')
 assert.equal((await handle('/ref/test01?v=unknown','GET',origin)).headers.get('Location'),invite.headers.get('Location'))
 assert.equal((await handle('/ref/test01','POST')).status,204)
 assert.equal((await handle('/ref/bad')).status,204)
 const measurement=await handle('/google-measure','GET',origin)
 assert.equal(measurement.headers.get('x-robots-tag'),'noindex, nofollow')
 assert.match(measurement.headers.get('content-security-policy'),/frame-ancestors 'self'/)
 assert.match(await measurement.text(),/id="measurement"/)
 for(const path of paths){
  assert(routes.include.includes(path)||(path.startsWith('/revision/')&&routes.include.includes('/revision/*')))
  const full=path+'?ref=BRILLA&utm_source=youtube&exam=BECE&subject=English%20Language&quick=1'
  const result=await handle(full)
  assert.equal(result.status,301)
  assert.equal(result.headers.get('location'),origin+full)
  assert.equal((await handle(path,'HEAD')).status,301)
  assert.equal((await handle(path,'GET',origin)).status,204)
  assert.equal((await handle(path,'POST')).status,204)
 }
 for(const path of ['/oauth/callback?code=demo','/payment/callback?reference=x','/login','/register','/admin','/api/test','/q/cy2701011bc','/?code=demo','/?reference=x','/revision/unknown/']){
  assert.equal((await handle(path)).status,204,path)
 }
}
assert(read('lesson-visit.js').includes('growth/visit'))
assert(read('exam-timetable.html').includes('Provisional start')&&read('exam-timetable.html').includes('Confirmed window'))
assert.match(redirects, /^\/q\/:code \/app-shell 200$/m)
assert(!redirects.includes('/revision/:'), 'Unknown lessons must return 404')
assert(!redirects.includes('/* '), 'Unexpected catch-all rewrite')
console.log('Search checks passed for ' + paths.length + ' public pages, sitemap, crawl paths and private routes.')
