import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, RotateCcw, Send, X } from 'lucide-react'
import { daily } from '../../shared/community-daily'
import { isDataSaverEnabled } from '../lib/dataSaver'
import './telegramPractice.css'

// A start parameter is an account-link token. Public invitations must never supply one.
const bot = 'https://t.me/BrillaPrepCommunityBot'
const samples = [daily[0], daily[1], daily[2], daily[5]]

function ChatSample() {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<number>()
  const item = samples[index]
  const answered = answer !== undefined
  const correct = answer === item.key
  return <div className="tg-chat" role="group" aria-label="Try a sample Telegram quiz">
    <div className="tg-top">
      <img src="/icons/icon-192x192.png" alt="" width="40" height="40" />
      <div><strong>Brilla Prep</strong><small>Study Minute · Demo</small></div>
      <span className="tg-command">/quiz</span>
    </div>
    <div className="tg-thread">
      <div key={index} className="tg-bubble">
        <small>{item.exam} · {item.topic}</small>
        <p aria-live="polite">{item.question}</p>
      </div>
      <div className="tg-options">
        {item.options.map((option, i) => {
          const right = answered && item.key === i
          const wrong = !correct && answer === i
          return <button key={i} type="button" aria-pressed={answer === i}
            className={right ? 'tg-right' : wrong ? 'tg-wrong' : ''}
            onClick={() => setAnswer(i)}>
            <span>{'ABC'[i]}</span>{option}
            {right ? <Check aria-label="Correct" size={18}/> : wrong ? <X aria-label="Incorrect" size={18}/> : null}
          </button>
        })}
      </div>
      <div className="tg-feedback" role="status">
        {answered ? <p key={answer}><strong>{correct ? 'Correct!' : 'Answer · ' + item.options[item.key]}</strong> {item.why}</p>
          : <p>Choose an answer to see the working.</p>}
      </div>
      <button type="button" className="tg-next" onClick={() => {
        setAnswer(undefined)
        setIndex((index + 1) % samples.length)
      }}><RotateCcw size={15} aria-hidden/>Try another example</button>
    </div>
  </div>
}

export function TelegramPractice({ standalone = false }: { standalone?: boolean }) {
  const panel = useRef<HTMLElement>(null)
  const Heading = standalone ? 'h1' : 'h2'
  useEffect(() => {
    const element = panel.current
    if (!element || !('IntersectionObserver' in window) || isDataSaverEnabled() ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        element.classList.add('tg-arrive')
        observer.disconnect()
      }
    }, { threshold: 0.12 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <section ref={panel} id="telegram" className="tg-show" aria-labelledby="tg-title">
    <div className="tg-panel">
      <div className="tg-copy">
        <div className="tg-brand"><Send aria-hidden size={18}/> Brilla Prep on Telegram</div>
        <Heading id="tg-title">One question a day.<br/><em>Right in your chat.</em></Heading>
        <p>Revising for BECE or WASSCE? Send <code>/quiz</code> in Telegram, pick an answer and see how to work it out.</p>
        <div className="tg-actions">
          <a className="tg-primary" href={bot} rel="noopener noreferrer" target="_blank">
            <Send size={20} aria-hidden/>Open Telegram<ArrowUpRight size={18} aria-hidden/>
          </a>
          <a href={standalone ? '/study-minute' : '/telegram/'}>{standalone ? 'Practise on the web' : 'How it works'}</a>
        </div>
        <p className="tg-note">Tap <b>Start</b> on your first visit. You can practise for free without a Brilla Prep account.</p>
      </div>
      <div className="tg-stage">
        <div className="tg-flight" aria-hidden="true">
          <span className="tg-plane"><i/><i/><i/></span>
        </div>
        <ChatSample/>
      </div>
    </div>
  </section>
}

export default function TelegramPage() {
  return <main id="main-content" className="tg-page">
    <nav><a href="/">← Brilla Prep</a><a href="/revision/videos/">Video lessons</a></nav>
    <TelegramPractice standalone/>
    <div className="tg-guide">
      <h2>From chat to Study Minute</h2>
      <p>In the bot, send <code>/study</code> to open Study Minute. After a quiz, tap <b>Review this question</b> to revisit the answer on Brilla Prep.</p>
      <h2>Keep your progress</h2>
      <p>Sign in to your student account and <a href="/settings?tab=notifications">link Telegram in Notifications</a>. Your first daily answer counts towards your progress. You can keep practising afterwards.</p>
    </div>
  </main>
}
