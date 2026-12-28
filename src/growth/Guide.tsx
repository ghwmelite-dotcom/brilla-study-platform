import {Link,useParams} from 'react-router-dom';
import {guides} from '../../shared/guides';
import {track} from './Visit';

export default function Guide(){
 const {slug}=useParams();
 const g=guides.find(x=>x.slug===slug);
 if(!g)return <Link to="/exam-countdown">Find your exam</Link>;
 const ref=new URLSearchParams(location.search).get('ref');
 const query=new URLSearchParams({exam:g.exam,subject:g.subject,quick:'1'});
 if(ref&&/^[\w-]{1,64}$/.test(ref))query.set('ref',ref);
 return <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900">
  <article className="mx-auto max-w-2xl space-y-6">
   <Link className="py-3 font-bold text-emerald-800 underline" to={'/'+g.exam.toLowerCase()+'-2027'+location.search}>BrillaPrep / {g.exam} 2027</Link>
   <h1 className="font-display text-3xl font-bold sm:text-4xl">{g.title} practice questions and answers</h1>
   <section className="rounded-2xl bg-emerald-900 p-6 text-white">
    <h2 className="text-xl font-semibold">{g.question}</h2>
    <details className="mt-4 border-t border-emerald-600">
     <summary className="cursor-pointer py-3 font-bold text-amber-300">Show worked answer</summary>
     <strong>{g.answer}</strong><p className="mt-2">{g.reason}</p>
    </details>
   </section>
   <p>Try five original questions without signing up. Review your answers, then register to save a 14-day revision plan. This is practice, not an official paper or grade prediction.</p>
   <Link className="inline-block rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white" onClick={()=>void track('guide_start',false,g.subject)} to={'/readiness?'+query}>Try five free questions</Link>
   <nav aria-label="More subjects" className="flex flex-wrap gap-x-5 border-t border-slate-300">{guides.filter(x=>x.exam===g.exam&&x!==g).map(x=><a key={x.slug} className="py-3 text-emerald-800 underline" href={x.path+location.search}>{x.subject}</a>)}</nav>
  </article>
 </main>;
}
