import { useState } from 'react';

export function milestones(attempts: number, best: number) {
  return [
    {name:'First steps', value:attempts, target:1, unit:'question'},
    {name:'Finding a rhythm', value:best, target:3, unit:'days in a row'},
    {name:'One steady week', value:best, target:7, unit:'days in a row'},
    {name:'Dedicated learner', value:attempts, target:50, unit:'questions'},
  ].map(m=>({...m,done:m.value>=m.target}));
}

export function DailyGoal({student,attempted,correct}:{student:string;attempted:number;correct:number}) {
  const key='brilla:daily-goal:'+student;
  const [goal,setGoal]=useState(()=>{
    try {return localStorage.getItem(key)==='10'?10:5;} catch {return 5;}
  });
  const [temporary,setTemporary]=useState(false);
  function select(value:number) {
    setGoal(value);
    try {localStorage.setItem(key,String(value));setTemporary(false);} catch {setTemporary(true);}
  }
  return <div className="mt-3 border-t border-primary-200 pt-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold text-primary-800" role="status">
        {attempted>=goal?'Goal reached':`${goal-attempted} more to reach today’s goal`} · {Math.min(attempted,goal)}/{goal}
      </p>
      <div role="group" aria-label="Daily question goal on this device" className="flex gap-2">
        {[5,10].map(n=><button key={n} type="button" onClick={()=>select(n)} aria-pressed={n===goal}
          className="min-h-12 rounded-lg border border-primary px-3 text-sm font-semibold text-primary-800 aria-pressed:bg-primary aria-pressed:text-white">
          {n} questions
        </button>)}
      </div>
    </div>
    <progress className="mt-2 block h-2 w-full accent-primary" aria-label="Today's practice goal" value={Math.min(attempted,goal)} max={goal}/>
    <p className="mt-2 text-sm text-neutral-700">{attempted>0 && `${correct} correct today. `}
      {attempted>correct?'Review one missed question before moving on.':attempted>=goal?'Come back tomorrow for another round.':'Each practice answer counts.'}
      {temporary?' Goal saved for this session only.':' Goal on this device · resets at midnight in Ghana.'}
    </p>
  </div>;
}
