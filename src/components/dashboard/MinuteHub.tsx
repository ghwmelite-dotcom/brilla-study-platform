import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {MessagesSquare} from 'lucide-react';
import {api} from '@/lib/api';
import {daily} from '../../../shared/community-daily';
import {track} from '@/growth/Visit';
import type {MinuteState} from '../../../shared/minute';

const action='inline-flex items-center min-h-12 px-2 font-semibold underline underline-offset-4';
export function MinuteHub(){
  const [state,set]=useState<MinuteState>();
  const [busy,loading]=useState(false);
  const [error,fail]=useState(false);
  async function load(body:Record<string,unknown>={}){
    loading(true);
    const r=await api.post<MinuteState>('/minute',body);
    if(r.data)set(r.data);
    fail(!r.data);
    loading(false);
  }
  useEffect(()=>{void load()},[]);
  const change=(preferences:Record<string,unknown>)=>load({preferences});
  const item=state&&daily[state.index];
  return <section aria-label="Study Minute" className="rounded-2xl border border-neutral-200 bg-white text-neutral-900 overflow-hidden">
    <header className="p-5 bg-primary text-white flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-display font-bold text-xl">Study Minute</h2>
      <p>{item ? item.exam+' · '+item.topic : 'One question a day'}</p></div>
      {state&&<p>{state.streak} {state.streak===1?'day':'days'} in a row · {state.xp} XP</p>}
    </header>
    <div className="p-4">
      {error&&<p role="alert">Progress unavailable. <button className={action} onClick={()=>load()}>Retry</button></p>}
      {state&&item&&<>
        <p className="text-lg mb-3">{state.done?(state.correct?'Correct today. Review the solution whenever you like.':'You practised today. Try the question again.'):item.question}</p>
        <div className="flex gap-2 flex-wrap">
          <Link className="min-h-12 inline-flex items-center bg-primary text-white rounded-lg px-4 font-bold" to={'/study-minute?q='+state.index}>{state.done?'Review question':'Answer now'}</Link>
          <Link className={action} to={'/community?minute='+state.index}><MessagesSquare size={18} aria-hidden className="mr-2"/>Discuss {item.topic}</Link>
        </div>
      </>}
      <nav className="flex flex-wrap mt-2 text-primary" aria-label="Study together">
        <Link className={action} to="/community">Community Hub</Link>
        <a className={action} href="https://t.me/BrillaPrepCommunityBot">Open Telegram bot</a>
        <a className={action} href="https://t.me/brillaprepchannel">Daily channel</a>
        <Link className={action} to="/settings?tab=notifications">{state?.linked?'Manage Telegram':'Link Telegram'}</Link>
      </nav>
      {state&&!state.linked&&<p className="text-sm">Connect Telegram in Notifications to save quiz results. Guest practice is always free.</p>}
      {state&&<div className="border-t mt-3 pt-4 space-y-3">
        <h3 className="font-display font-semibold">Weekly challenge · practise on 5 days</h3>
        <progress className="w-full h-2 rounded-full overflow-hidden accent-primary [&::-webkit-progress-bar]:bg-neutral-100 [&::-webkit-progress-value]:bg-primary" aria-label="Weekly practice days" max={5} value={Math.min(5,state.week)}/>
        <p>{state.week} {state.week===1?'day':'days'} this week {state.week>=5?'· Goal reached':''} {state.rank?'· Rank '+state.rank:''}</p>
        <details><summary className="py-3 cursor-pointer font-semibold">Personalise practice and reminders</summary>
          <fieldset disabled={busy}>
            <legend>Choose your exam. We revisit subjects you missed.</legend>
            {['BECE','WASSCE'].map(exam=><button key={exam} onClick={()=>change({exam})} aria-pressed={state.exam===exam}
              className="min-h-12 px-4 mr-2 rounded-lg border aria-pressed:bg-primary aria-pressed:text-white">{exam}</button>)}
            <label className="flex items-center gap-3 min-h-12"><input type="checkbox" checked={state.compete} onChange={e=>change({compete:e.target.checked})}/>Join the anonymous weekly leaderboard</label>
            <label className="flex items-center gap-3 min-h-12"><input type="checkbox" disabled={!state.linked&&!state.remind} checked={state.remind} onChange={e=>change({remind:e.target.checked})}/>Telegram reminder around 6 pm Ghana time if I haven’t practised</label>
          </fieldset>
        </details>
        {state.compete&&<div><h4 className="font-semibold">Leaderboard · correct first answers since Monday</h4>
          {state.leaders.length===0?'Be the first to practise.':state.leaders.map(l=><p key={l.score}>{l.score} correct · {l.players} {l.players===1?'student':'students'}</p>)}</div>}
        {state.suggest&&<p>Want more practice after a tricky week? <Link className={action} to="/practice">Keep practising free</Link>
          <Link className={action} to="/pricing" onClick={()=>void track('pricing')}>Compare premium options</Link></p>}
      </div>}
      {busy&&<p role="status">Checking progress…</p>}
    </div>
  </section>
}
