import {Link} from 'react-router-dom';
import {grade,type Attempt} from '../../shared/readiness';

export const readinessReport=import.meta.env.VITE_P112_REPORT==='true';
export function StudyReport({attempt}:{attempt:Attempt}){
 const result=grade(attempt);
 if(!result)return null;
 const size=attempt.answers.length;
 const perTopic=size/5;
 const focus=result.topics[0];
 const perfect=result.total===size;
 const minutes=perfect?10:result.total*2<size?25:15;
 const topics=result.topics.filter(t=>t.score<perTopic);
 const priority=topics.length?topics:result.topics;
 const target=Math.min(size,result.total+1);
 return <section aria-label="Exam readiness report" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-slate-900">
  <h2 className="font-display text-xl font-bold">{attempt.exam} {attempt.subject} readiness</h2>
  <p className="border-l-4 border-amber-400 pl-3">
   <strong className="font-display text-2xl text-emerald-800">{Math.round(100*result.total/size)}% practice accuracy</strong>
   <span className="block">{result.total} of {size} correct. This short check is not a predicted exam grade.</span>
  </p>
  <dl className="divide-y divide-slate-200">{result.topics.map(t=><div key={t.name} className="flex items-center justify-between gap-3 py-2">
   <dt>{t.name}</dt><dd className="shrink-0 font-semibold">{t.score===perTopic?'Correct':'Review'} · {t.score}/{perTopic}</dd>
  </div>)}</dl>
  <p><strong>{perfect?'Keep your accuracy':'Start with '+focus.name}.</strong> {perfect?'Try a timed set with different questions.':'Explain one correction aloud. Aim for '+target+' of '+size+' on your next set.'}</p>
  <details>
   <summary className="cursor-pointer py-3 font-semibold text-emerald-800">Your 30-day study outline</summary>
   <p>Try {minutes} minutes a day. Adjust the pace around school.</p>
   <p className="my-2"><strong>Days 1–14:</strong> Use the free dashboard tracker, starting with {focus.name}. Review examples, practise without notes and retest.</p>
   <p><strong>Days 15–30:</strong> Self-guided practice. These tasks are not tracked.</p>
   <ol className="divide-y divide-slate-200">{Array.from({length:16},(_,i)=>{
    const topic=priority[Math.floor(i/2)%priority.length].name;
    const task=i===15?'Repeat the readiness check and compare your mistakes.':i===14?'Try a timed mixed set without notes.':i%2?'Solve three new questions on '+topic+' and correct each miss.':'Explain '+topic+' with an example from memory.';
    return <li className="py-2" key={i}><strong>Day {i+15}</strong> · {task}</li>;
   })}</ol>
  </details>
  <p>Keep the plan free. Premium adds more practice and coaching from Brie.</p>
  <Link className="inline-block py-3 font-semibold text-emerald-800 underline" to="/pricing">Compare free and Premium</Link>
 </section>;
}
