import { practicals, practicalPath } from '../../shared/practicals';

export function PracticalGuide({path}:{path:string}) {
  const subject=practicals.find(s=>practicalPath(s)===path);
  if(!subject)return null;
  return <main id="main-content" className="mx-auto max-w-3xl p-5 sm:p-10 bg-white text-slate-900">
    <a href="/" className="font-bold text-teal-800">← Brilla Prep</a>
    <h1 className="text-4xl font-bold tracking-tight my-6">{subject.name} practicals for WASSCE</h1>
    <p>{subject.description}</p>
    <nav className="flex flex-wrap gap-4 my-5">{practicals.filter(s=>s!==subject).map(s=><a key={s.name} className="text-teal-800 underline" href={practicalPath(s)}>{s.name} practicals</a>)}<a href={'/formulas/'+subject.name.toLowerCase()+'/'} className="underline">{subject.name} formulas</a><a href="/pricing" className="underline">Student plans and calculator offer</a></nav>
    <p className="text-sm">These examples are free to read. Sign in with a student account to use the Virtual Lab.</p>
    {subject.examples.map(([slug,title,q,options,correct,why,task],i)=><section key={slug} id={slug} className="my-6 border-t pt-6">
      <h2 className="text-2xl font-semibold mb-3">{i+1}. {title}</h2>
      <p>{q}</p>
      <details className="my-3 p-4 bg-teal-50 rounded-xl"><summary className="cursor-pointer font-semibold text-teal-900">Check the answer</summary>
        <p className="mt-3"><strong>{options[correct]}.</strong> {why}</p>
      </details>
      <p>{task}</p>
      <a className="inline-block my-3 text-teal-800 font-semibold underline" href={'/virtual-lab/'+slug}>Open {title} in the lab →</a>
    </section>)}
  </main>;
}
