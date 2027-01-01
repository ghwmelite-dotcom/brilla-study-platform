import {TopicLinks} from './TopicLinks'
import {Link,useParams} from 'react-router-dom';
import {visibleGuides,followUps,changesOfState} from '../../shared/searchPages';
import {track} from './Visit';

const guides=visibleGuides(import.meta.env.VITE_P101_GUIDES==='true');

export default function Guide(){
 const {slug}=useParams();
 const g=guides.find(x=>x.slug===slug);
 if(!g)return <Link to="/exam-countdown">Find your exam</Link>;
 const [question,solution,tip]=followUps[g.slug];
 const ref=new URLSearchParams(location.search).get('ref');
 const query=new URLSearchParams({exam:g.exam,subject:g.subject,quick:'1'});
 if(ref&&/^[\w-]{1,64}$/.test(ref))query.set('ref',ref);
 return <main id="main-content" className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900">
  <article className="mx-auto max-w-2xl space-y-6">
   <Link className="py-3 font-bold text-emerald-800 underline" to={'/'+g.exam.toLowerCase()+'-2027'+location.search}>BrillaPrep / {g.exam} 2027</Link>
   <h1 className="font-display text-3xl font-bold sm:text-4xl">{g.title==='WASSCE Mathematics'?'WASSCE Core Maths':g.title} practice questions and answers</h1>
   <section className="rounded-2xl bg-emerald-900 p-6 text-white">
    <h2 className="text-xl font-semibold">{g.question}</h2>
    <details className="mt-4 border-t border-emerald-600">
     <summary className="cursor-pointer py-3 font-bold text-amber-300">Show worked answer</summary>
     <strong>{g.answer}</strong><p className="mt-2">{g.reason}</p>
    </details>
   </section>
   <p className="border-l-4 border-amber-400 pl-4">{tip}</p>
   <section className="rounded-2xl border border-slate-200 bg-white p-6">
     <p className="mb-3 text-sm font-bold uppercase tracking-wide text-emerald-800">Try another</p>
     <h2 className="text-xl font-semibold">{question}</h2>
     <details className="mt-4 border-t border-slate-200">
       <summary className="cursor-pointer py-3 font-bold text-emerald-800">Show worked answer</summary>
       <p>{solution}</p>
     </details>
   </section>
   {g.slug==='bece-integrated-science' && <section id="changes-of-state" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
     <h2 className="text-xl font-bold">{changesOfState.heading}</h2>
     <h3 className="mt-4 font-semibold">{changesOfState.question}</h3>
     <details><summary className="cursor-pointer py-3 font-bold text-emerald-800">Explain the droplets</summary><p>{changesOfState.answer}</p></details>
     <h3 className="mt-4 border-t border-emerald-200 pt-4 font-semibold">{changesOfState.exercise}</h3>
     <details><summary className="cursor-pointer py-3 font-bold text-emerald-800">Check the change of state</summary><p>{changesOfState.solution}</p></details>
   </section>}
   <a className="inline-block py-3 font-bold text-emerald-800 underline" href={['Mathematics','Physics','Chemistry','Biology'].includes(g.subject)?'/formulas/'+g.subject.toLowerCase()+'/':'/revision/'}>Explore revision resources</a>
   <TopicLinks guide={g.slug} />
   <p>Try five original questions without signing up. Check your score and review the answers. These are independent practice exercises.</p>
   <Link className="inline-block rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white" onClick={()=>void track('guide_start',false,g.subject)} to={'/readiness?'+query}>Try five free questions</Link>
   <nav aria-label="More subjects" className="flex flex-wrap gap-x-5 border-t border-slate-300">{guides.filter(x=>x.exam===g.exam&&x!==g).map(x=><a key={x.slug} className="py-3 text-emerald-800 underline" href={x.path+location.search}>{x.subject}</a>)}</nav>
  </article>
 </main>;
}
