import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

export function milestones(attempts: number, best: number) {
  return [
    {name:'First steps', value:attempts, target:1, unit:'question'},
    {name:'Finding a rhythm', value:best, target:3, unit:'days in a row'},
    {name:'One steady week', value:best, target:7, unit:'days in a row'},
    {name:'Dedicated learner', value:attempts, target:50, unit:'questions'},
  ].map(m=>({...m,done:m.value>=m.target}));
}

type Goal = 5 | 10;
type StoredGoal = {goal:Goal;version:string};
type GoalProps = {student:string;attempted:number;correct:number};
const endpoint='/growth/daily-goal';

function valid(row:StoredGoal|null|undefined): row is StoredGoal {
  return !!row && (row.goal===5||row.goal===10) && typeof row.version==='string' && row.version.length===36;
}

function cached(key:string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function remember(key:string, value:Goal, pending:boolean) {
  try {
    localStorage.setItem(key,(pending?'pending:':'')+value);
    return true;
  } catch { return false; }
}

export function DailyGoal(props:GoalProps) {
  return <AccountGoal key={props.student} {...props}/>;
}

function AccountGoal({student,attempted,correct}:GoalProps) {
  const key='brilla:daily-goal:'+student;
  const [goal,setGoal]=useState<Goal>(()=>['pending:10','10'].includes(cached(key)??'')?10:5);
  const [status,setStatus]=useState('Checking your saved goal…');
  const [saving,setSaving]=useState(false);
  const [retry,setRetry]=useState(false);
  const generation=useRef(0);
  const version=useRef<string|null|undefined>(undefined);

  async function select(value:Goal) {
    const request=++generation.current;
    setGoal(value);
    setSaving(true);
    setRetry(false);
    setStatus('Saving goal…');
    const persisted=remember(key,value,true);
    try {
      const token=api.getToken();
      if(!token) throw Error();
      if(version.current===undefined) {
        const remote=await loadGoal(student);
        if(request!==generation.current) return;
        if(api.getToken()!==token) throw Error();
        version.current=remote?.version??null;
      }
      const result=await api.put<StoredGoal>(endpoint,{account:student,goal:value,version:version.current});
      if(request!==generation.current) return;
      if(api.getToken()!==token) throw Error();
      if(!valid(result.data)||(!result.success&&result.code!=='GOAL_CONFLICT')) throw Error();
      version.current=result.data.version;
      setGoal(result.data.goal);
      remember(key,result.data.goal,false);
      setStatus(result.data.goal===value?'Saved to your account.':'Goal changed on another device. Showing the latest goal.');
    } catch {
      if(request!==generation.current) return;
      setStatus(persisted?'Saved on this device only.':'Saved for this session only.');
      setRetry(true);
    } finally {
      if(request===generation.current) setSaving(false);
    }
  }
  useEffect(()=>{
    const request=++generation.current;
    function invalidate(){++generation.current;}
    const token=api.getToken();
    if(!token) {
      setStatus('Goal on this device.');
      return invalidate;
    }
    void loadGoal(student).then(remote=>{
      if(request!==generation.current) return;
      if(api.getToken()!==token) throw Error();
      version.current=remote?.version??null;
      const previous=cached(key);
      if(previous?.startsWith('pending:') && previous!=='pending:'+remote?.goal) {
        setRetry(true);
        setStatus('Unsynced goal on this device.');
      }else if(remote){
        setGoal(remote.goal);
        remember(key,remote.goal,false);
        setStatus('Saved to your account.');
      }else{
        setStatus('Choose a goal to save it across devices.');
      }
    }).catch(()=>{
      if(request!==generation.current) return;
      setStatus('Showing the goal on this device.');
      setRetry(true);
    });
    return invalidate;
  },[key,student]);
  return <div className="mt-3 border-t border-primary-200 pt-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold text-primary-800" role="status">
        {attempted>=goal?'Goal reached':`${goal-attempted} more to reach today’s goal`} · {Math.min(attempted,goal)}/{goal}
      </p>
      <div role="group" aria-label="Daily question goal" className="flex gap-2">
        {([5,10] as const).map(n=><button key={n} type="button" disabled={saving} onClick={()=>void select(n)} aria-pressed={n===goal}
          className="min-h-12 rounded-lg border border-primary px-3 text-sm font-semibold text-primary-800 aria-pressed:bg-primary aria-pressed:text-white">
          {n} questions
        </button>)}
      </div>
    </div>
    <progress className="mt-2 block h-2 w-full accent-primary" aria-label="Today's practice goal" value={Math.min(attempted,goal)} max={goal}/>
    <p className="mt-2 text-sm text-neutral-700">{attempted>0 && `${correct} correct today. `}
      {attempted>correct?'Review one missed question before moving on.':attempted>=goal?'Come back tomorrow for another round.':'Each practice answer counts.'}
      {' '}Progress resets at midnight in Ghana. <span role="status">{status}</span>
      {retry && <button type="button" className="min-h-12 px-2 underline" onClick={()=>void select(goal)}>Sync {goal} questions</button>}
    </p>
  </div>;
}

async function loadGoal(student:string) {
  const result=await api.get<StoredGoal|null>(endpoint);
  if(!result.success || !('account' in result) || result.account!==student || (result.data!==null && !valid(result.data))) throw Error();
  return result.data;
}
