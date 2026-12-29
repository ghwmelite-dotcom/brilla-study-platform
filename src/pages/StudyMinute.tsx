import {Link} from 'react-router-dom';
import {api,getApiUrl} from '@/lib/api';
import {useAuthStore} from '@/stores/authStore';
import type {MinuteState} from '../../shared/minute';
import { useEffect, useState } from 'react';
import { daily, dayIndex, exerciseIndex } from '../../shared/community-daily';
export default function StudyMinute() {
  const q = new URLSearchParams(location.search).get('q');
  const user=useAuthStore(s=>s.user);
  const enabled=import.meta.env.VITE_P17_ENABLED==='true';
  const init=new URLSearchParams(location.hash.slice(1)).get('tgWebAppData');
  const identity=enabled?(init?'mini':user?.role==='student'?user.id:''):'';
  // Remount the exercise on account change so late saves cannot update the next student's view.
  return <Exercise key={JSON.stringify([identity,q,user?.id])} {...{identity,q,init,enabled}} />;
}
function Exercise({identity,q,init,enabled}:{identity:string;q:string|null;init:string|null;enabled:boolean}) {
  const [index, set] = useState(exerciseIndex(q) ?? dayIndex());
  const [answer, choose] = useState<number>();
  const [notice,message]=useState('');
  // A signed-in exercise must not accept an answer before the daily state loads.
  const [busy,loading]=useState(Boolean(identity));
  const [retry,retrySave]=useState(false);
  const [guest,guestMode]=useState(false);
  useEffect(()=>{
    guestMode(false);
    if(!identity){loading(false);return;}
    let active=true;
    loading(true);
    void minuteRequest(init,{}).then(state=>{
      if(!active)return;
      if(state&&exerciseIndex(q)===undefined)set(state.index);
      guestMode(!!init&&!state);
      message(state?'First daily answer counts. Other attempts are practice.':'Guest practice · Link Telegram or sign in to save progress.');
      loading(false);
    });
    return ()=>{active=false};
  },[identity,init,q]);
  async function submit(choice:number){
    choose(choice);
    if(!identity||guest)return;
    loading(true);
    const state=await minuteRequest(init,{choice,index});
    loading(false);
    retrySave(!state);
    message(!state?'Progress not confirmed. Check your connection or account link.':
      state.done&&state.index===index?'Daily result recorded · '+state.xp+' XP total · '+state.streak+' day streak':'Practice only · no extra XP.');
  }
  const item = daily[index];
  return (
    <main className="min-h-screen p-5 bg-neutral-50 text-neutral-900">
      <article className="max-w-lg mx-auto bg-white rounded-xl p-5 border">
        <p className="text-primary font-bold">BrillaPrep · Study Minute</p>
        <p className="my-4">
          Day {index + 1}/{daily.length} · {item.exam} · {item.topic}
        </p>
        <h1 className="font-display text-xl font-semibold mb-5">{item.question}</h1>
        {item.options.map((option, i) => (
          <button
            key={option}
            className="w-full text-left min-h-12 mb-2 border rounded-lg p-3 aria-pressed:border-primary aria-pressed:font-bold"
            aria-pressed={answer === i}
            disabled={busy} onClick={() => submit(i)}
          >
            {'ABC'[i]}. {option}
          </button>
        ))}
        <div aria-live="polite">
          {enabled&&<p role="status">{busy?'Checking progress…':notice}</p>}
          {guest&&<Link className="inline-flex min-h-12 items-center underline" to="/settings?tab=notifications">Link Telegram in Settings</Link>}
          {retry&&answer!==undefined&&<button disabled={busy} className="min-h-12 underline" onClick={()=>submit(answer)}>Retry save</button>}
          {answer !== undefined && (
            <section className="py-4">
              <strong>
                {answer === item.key ? 'Correct' : 'Try again'} · {item.options[item.key]}
              </strong>
              <p>{item.why}</p>
              <button
                disabled={busy} className="bg-primary text-white px-4 rounded-lg min-h-12 my-3"
                onClick={() => {
                  choose(undefined); retrySave(false); message('');
                  set((index + 1) % daily.length);
                }}
              >
                Next exercise
              </button>
            </section>
          )}
        </div>
        <Link className="inline-block py-3 underline" to={enabled?'/community?minute='+index:'/community'}>
          {enabled?'Discuss '+item.topic+' in Community':'Study with others on BrillaPrep'}
        </Link>
      </article>
    </main>
  );
}

async function minuteRequest(init:string|null,body:Record<string,number>):Promise<Pick<MinuteState,'index'|'done'|'xp'|'streak'>|undefined>{
  try{
    if(!init)return (await api.post<MinuteState>('/minute',body)).data;
    const r=await fetch(getApiUrl('/minute/mini'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({init,...body}),credentials:'omit',redirect:'error'});
    if(r.ok)return (await r.json()).data;
  }catch{return;}
}
