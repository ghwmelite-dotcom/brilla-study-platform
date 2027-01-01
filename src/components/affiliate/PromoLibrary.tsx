import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, Film, Share2, QrCode, RefreshCw } from 'lucide-react'
import type { AffiliateProfile } from '@/types'
import { checkedSource, films, partnerPromo, type Promo } from './promoKit'
import {useCalendar} from '@/calendar/useCalendar'
import {weeklyFilms, weekOf} from './weeklyFilms'
import {weeklyFrame} from './weeklyScene'
import {displayDate} from '../../../shared/calendar'
import './promoLibrary.css'

type VideoState = 'idle' | 'preparing' | 'ready' | 'basic' | 'failed' | 'unsupported'
type Clip = { url: string; file: File }

function Preview({promo}:{promo:Promo}) {
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const context=ref.current?.getContext('2d')
    if(context)weeklyFrame(context,promo,1)
  },[promo])
  return promo.story?<canvas ref={ref} width={720} height={1280} aria-label={promo.hook}/>:
    <img src={promo.path+'.webp'} alt={promo.hook} width={720} height={1280}/>
}

function PromoPlayer({promo:current}: {promo: Promo}) {
  // Parent keys this player by account, edition, hook and disclosure.
  const [promo] = useState(current)
  const [clip, setClip] = useState<Clip>()
  const [message, setMessage] = useState('')
  const [percent, update] = useState(0)
  const [state, setState] = useState<VideoState>('idle')
  const [run, start] = useState(() => {
    const net = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection
    return net?.saveData ? 0 : 1
  })

  useEffect(() => {
    if (!run) return
    const controller = new AbortController()
    const {signal} = controller
    let url = ''
    function show(file: File, status: VideoState) {
      if (signal.aborted) return
      url = URL.createObjectURL(file)
      setClip({file, url})
      setState(status)
    }
    async function prepare() {
      setState('preparing')
      update(0)
      setMessage('')
      try {
        const source = await fetch(promo.path + (promo.story?'.m4a':'.mp4'), {signal, credentials:'omit'})
        if (!source.ok) throw Error('Source unavailable')
        const blob = await checkedSource(await source.blob(), promo)
        if (signal.aborted) return
        try {
          if (!window.VideoEncoder || (!promo.story && !window.VideoDecoder)) throw Error('Use the standard MP4')
          const {exportPromo} = await import('./promoExport')
          if (signal.aborted) return
          show(await exportPromo(blob, promo, signal, value => {
            if (!signal.aborted) update(value)
          }), 'ready')
        } catch {
          if(signal.aborted) return
          if(promo.story){setState('unsupported');return}
          show(new File([blob], 'Brilla-' + promo.exam + '-standard.mp4', {type:'video/mp4'}), 'basic')
        }
      } catch {
        if (!signal.aborted) setState('failed')
      }
    }
    void prepare()
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [promo, run])

  const canShare = clip && navigator.canShare?.({files:[clip.file]})
  async function share() {
    if (!clip) return
    try {
      await navigator.share({files:[clip.file], text:promo.caption})
      setMessage('Check that the post includes your code, link and disclosure.')
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setMessage('Download the MP4 and copy your caption instead.')
    }
  }
  return <div className="bpFilmBody">
    <div className="bpScreen">
      {clip ? <video controls playsInline preload="metadata" poster={promo.story?undefined:promo.path+'.webp'} src={clip.url}
        aria-label={promo.exam+' '+promo.subject+' promotion'} aria-describedby="promo-transcript"
        onError={()=>setMessage('Playback unavailable here. Try the downloaded MP4 in your video player.')}/> :
        <Preview promo={promo}/>}
    </div>
    <div className="bpFilmCopy">
      <div className="phOver">{promo.exam} · {promo.subject} · {promo.duration}s</div>
      <h3>{promo.hook}</h3>
      <div className="bpSpec"><QrCode size={22} aria-hidden/>
        <div><b>{promo.code}</b><small>{state==='basic' ? 'Included in the caption only' :
          state==='ready' ? 'Code on screen · QR at the end' : 'Your referral code'}</small></div>
      </div>
      {state==='preparing' && <div role="status">Preparing your MP4… {percent}%
        <progress value={percent} max={100} aria-label="Video progress"/></div>}
      {(state==='idle'||state==='failed') && <>
        {state==='failed' && <p role="alert">We couldn’t verify the video. Check your connection or refresh the Hub.</p>}
        <button type="button" onClick={()=>start(run+1)}><RefreshCw size={17}/>{state==='idle'?'Prepare video':'Try again'} · {(promo.bytes/1e6).toFixed(1)} MB</button>
      </>}
      {state==='unsupported' && <p role="alert">This browser couldn’t make the weekly MP4. Select the year-round collection to download a ready-made video, or try Chrome on desktop.</p>}
      {state==='basic' && <p className="phNote" role="status">Standard MP4 on this device. Include the caption for tracking. For an on-screen code and QR, try a browser with video encoding.</p>}
      {clip && <div className="phActions">
        <a className="phLink bpDownload" href={clip.url} download={clip.file.name}><Download size={18}/>Save MP4 · {(clip.file.size/1e6).toFixed(1)} MB</a>
        {canShare && <button type="button" className="phLight" onClick={share}><Share2 size={17}/>Share video</button>}
      </div>}
      <label>Your post caption<textarea aria-label="Video caption" rows={5} readOnly value={promo.caption} onFocus={e=>e.target.select()}/></label>
      <button type="button" className="phLight" onClick={async()=>{
        try { await navigator.clipboard.writeText(promo.caption); setMessage('Caption copied.') }
        catch { setMessage('Select the caption above and copy it manually.') }
      }}>{message==='Caption copied.'?<Check size={17}/>:<Copy size={17}/>}Copy caption</button>
      <span role="status">{message}</span>
      <details><summary>Read the narration</summary><p id="promo-transcript">{promo.transcript}</p></details>
    </div>
  </div>
}

export function PromoLibrary({profile, paid}: {profile: AffiliateProfile; paid:boolean}) {
  const {schedules,today,status}=useCalendar()
  const [weekly, setWeekly]=useState(()=>!!window.VideoEncoder)
  const [selected, select]=useState('')
  const {referralCode, referralLink} = profile
  const week=weekOf(today)
  const collection = useMemo(()=>weekly ? weeklyFilms(today,status==='ready'?schedules:[]) : films,
    [weekly,today,status,schedules])
  const film = collection.find(item=>item.key===selected) || collection[0]
  // Stable across calendar polling. Remount immediately on changed dates, scripts or accounts.
  const promo = useMemo(() => partnerPromo(film, {referralCode, referralLink}, paid),
    [film, referralCode, referralLink, paid])
  if (!promo) return <p role="alert">Check your referral code and link with Partner support before creating a video.</p>
  return <section className="bpFilms" aria-label="Promotional videos">
    <div className="phOver"><Film size={17}/>Brilla Video Studio</div>
    <h2>Videos for your audience</h2>
    <div className="bpShelf" role="group" aria-label="Video collection">
      <button type="button" aria-pressed={weekly} onClick={()=>{setWeekly(true);select('')}}>This week</button>
      <button type="button" aria-pressed={!weekly} onClick={()=>{setWeekly(false);select('')}}>Year-round</button>
    </div>
    {weekly?<div className="bpEdition">
      <b>{displayDate(week.start)} – {displayDate(week.end)}</b>
      <span>New every Monday · Accra</span>
    </div>:<p>Four year-round videos. Preview with sound and copy the matching caption.</p>}
    <div role="group" aria-label="Choose a video" className={'bpFilmList'+(weekly?' bpWeekly':'')}>
      {collection.map(item=><button key={item.key} type="button" aria-pressed={item.key===film.key} onClick={()=>select(item.key)}>
        <span>{item.exam}</span><small>{item.subject}</small>
      </button>)}
    </div>
    <PromoPlayer key={[promo.code, promo.key, promo.story?.week, promo.hook, promo.story?.byline, promo.paid, profile.id].join('-')} promo={promo}/>
    <p className="bpFine">{weekly?'Download dated clips on the day you post. ':''}Keep the disclosure and use the platform’s paid promotion setting. Follow your agreed dates and placements. Get written approval before running paid ads.</p>
  </section>
}