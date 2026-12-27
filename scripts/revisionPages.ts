import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import type {Plugin} from 'vite';
import {guides} from '../shared/guides';

export function revisionPages():Plugin{
 let enabled=false;
 return {name:'revision-pages',apply:'build',
 configResolved(config){enabled=config.env.VITE_P101_GUIDES==='true'},
 writeBundle(options){
   if(!enabled||!options.dir)return;
   const root=options.dir;
   const index=readFileSync(join(root,'index.html'),'utf8');
   const sitemap=join(root,'sitemap.xml');
   const urls=[];
   for(const g of guides){
     const canonical='https://brillaprep.org'+g.path;
     const title=g.title+' practice questions and answers | BrillaPrep';
     const description=g.question+' See the worked answer and try five free questions for 2027 revision.';
     const links=guides.filter(p=>p.exam===g.exam&&p!==g).map(p=>'<a href="'+p.path+'">'+p.subject+'</a>').join(' · ');
     const content='<main><h1>'+g.title+' practice questions and answers</h1><h2>'+g.question+'</h2><p>'+g.answer+'</p><p>'+g.reason+'</p><a href="/readiness?quick=1&amp;exam='+g.exam+'&amp;subject='+encodeURIComponent(g.subject)+'">Try five free questions</a><nav>'+links+'</nav></main>';
     const html=index.replace(/<title>.*?<\/title>/,'<title>'+title+'</title><link rel="canonical" href="'+canonical+'">')
       .replace(/(<meta (?:name|property)="(?:(?:og|twitter):)?(description|url|title)" content=")[^"]*/g,(_,prefix,key)=>prefix+(key==='url'?canonical:key==='title'?title:description))
       .replace(/<div id="root">[\s\S]*?<\/div>\s*<script type="module"/,'<div id="root">'+content+'</div><script type="module"');
     const page=html.includes(content)?html:html.replace(/<div id="root">[\s\S]*?<\/div>\s*<!-- Service Worker/,'<div id="root">'+content+'</div><!-- Service Worker');
     if(!page.includes(content)||!page.includes('type="module"'))throw Error('Unexpected SPA shell');
     const dir=join(root,'revision',g.slug);
     mkdirSync(dir,{recursive:true});
     writeFileSync(join(dir,'index.html'),page);
     urls.push('<url><loc>'+canonical+'</loc></url>');
   }
   writeFileSync(sitemap,readFileSync(sitemap,'utf8').replace('</urlset>',urls.join('\n')+'\n</urlset>'));
 }};
}
