import { Link } from 'react-router-dom';
import type { BriePlan, UserGoal } from '@/stores/guidanceStore';

const instruction = {
  weak_area: 'Correct mistakes', not_started: 'Try a new topic',
  review_needed: 'Review', maintain: 'Keep sharp',
};

export function DailyPractice({plan,goal}:{plan:BriePlan;goal:UserGoal}) {
  if (!plan.daily || !plan.roadmap.length) return null;
  const done = plan.roadmap.reduce((sum,n)=>sum+(n.today ?? 0),0);
  const remaining = plan.daily.reduce((sum,n)=>sum+n.count,0);
  const practice = (count:number,topic?:string) => '/exam/practice?' + new URLSearchParams({
    mode:'drill',subject:goal.subjectId,count:String(count),planExam:goal.examType,
    ...(topic ? {topic} : {adaptive:'1'}),
  }).toString();
  return <section className="my-4 rounded-2xl border border-violet-200 bg-white p-4 text-neutral-900" aria-label="Daily practice">
    <h3 className="text-lg font-bold">Today’s practice</h3>
    <p className="mt-1 text-sm text-neutral-600" aria-live="polite">
      {done} distinct questions answered today. {remaining ? 'Next: up to '+remaining+' questions · about '+remaining*2+' min.' : 'Daily set complete.'}
    </p>
    <ul className="mt-3 divide-y divide-violet-100">
      {plan.daily.map(n=><li key={n.topicId}>
        <Link to={practice(n.count,n.topicId)} className="flex min-h-12 items-center justify-between gap-3 py-3 text-violet-800 hover:underline focus-visible:ring-2">
          <span className="min-w-0 break-words"><span className="block text-xs text-neutral-600">{instruction[n.reason]}</span><strong>{n.topicName}</strong></span>
          <span className="shrink-0 text-sm">Up to {n.count}</span>
        </Link>
      </li>)}
    </ul>
    <Link to={practice(10)} className="mt-3 flex min-h-12 items-center justify-center rounded-xl bg-violet-700 px-4 text-center font-semibold text-white hover:bg-violet-800 focus-visible:ring-2">Start an adaptive mix</Link>
    <p className="mt-2 text-xs text-neutral-600">Your usual practice limits apply. The mix favours weak topics and reviews due.</p>
  </section>;
}
