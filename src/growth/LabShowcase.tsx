import { memo, useEffect, useState } from 'react'
import { ArrowRight, Check, ChevronRight, Droplets, FlaskConical, Focus, Microscope, RotateCcw, Zap } from 'lucide-react'
import { isDataSaverEnabled } from '../lib/dataSaver'
import { Titration, MicroscopeSlide, Circuit } from './LabScenes'
import './labShowcase.css'

const activities = [
  {
    subject: 'Chemistry', title: 'Acid–base titration', slug: 'acid-base-titration',
    icon: FlaskConical, scene: Titration, tool: Droplets, action: 'Add the final drop',
    setup: 'The acid contains methyl orange. Add one drop of sodium hydroxide near the end point.',
    observation: 'The indicator changed from red to orange.',
    question: 'If you keep adding drops past the end point, what happens to your measured titre?',
    options: ['Too low', 'Too high', 'No change'], correct: 1,
    why: 'The titre is the volume delivered from the burette. Extra drops make that volume too high.',
  },
  {
    subject: 'Biology', title: 'Onion cells', slug: 'microscope-use',
    icon: Microscope, scene: MicroscopeSlide, tool: Focus, action: 'Focus the microscope',
    setup: 'The stained onion skin looks blurry. Use fine focus to sharpen the image.',
    observation: 'You can now see rows of tightly packed cells.',
    question: 'Which structure gives each plant cell its rigid outline?',
    options: ['Nucleus', 'Vacuole', 'Cell wall'], correct: 2,
    why: 'The cell wall supports the cell and maintains its shape. The dark spot inside is the stained nucleus.',
  },
  {
    subject: 'Physics', title: 'Electric circuit', slug: 'ohms-law',
    icon: Zap, scene: Circuit, tool: Zap, action: 'Close the switch',
    setup: 'The cell is connected, but the lamp is dark. Close the gap in the circuit.',
    observation: 'The lamp lights up when the switch closes.',
    question: 'What allows current to flow through the lamp?',
    options: ['A complete path', 'A higher voltage'], correct: 0,
    why: 'Closing the switch completes the path through the lamp and back to the cell. The supply voltage stays the same.',
  },
] as const

export type DemoSlug = typeof activities[number]['slug']

function Experiment({ activity, onContinue }: { activity: typeof activities[number], onContinue: (slug: DemoSlug) => void }) {
  const [active, setActive] = useState(false)
  const [answer, setAnswer] = useState<number>()
  const { scene: Scene, tool: Tool } = activity
  const reset = () => { setActive(false); setAnswer(undefined) }
  return <div className="vl-bench">
    <div className="vl-head">
      <h3>{activity.title}</h3>
      <button type="button" aria-label="Reset experiment" title="Reset experiment" onClick={reset}><RotateCcw size={18}/></button>
    </div>
    <div className="vl-scene" data-active={active}>
      <svg aria-hidden="true" viewBox="0 0 440 242" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Scene active={active}/>
      </svg>
    </div>
    <div className="vl-task">
      <div aria-live="polite" aria-atomic="true">
        {active ? <><p className="vl-observation">{activity.observation}</p><p id="vl-question">{activity.question}</p></>
          : <p>{activity.setup}</p>}
      </div>
      {!active ? <button type="button" className="vl-action" onClick={() => setActive(true)}>
        <Tool size={20} aria-hidden/>{activity.action}
      </button> : <>
        <div className="vl-options" role="group" aria-labelledby="vl-question">
          {activity.options.map((label, index) =>
            <button type="button" key={label} aria-pressed={index === answer}
              data-result={answer === index ? index === activity.correct ? 'right' : 'wrong' : undefined}
              onClick={() => setAnswer(index)}>{label}</button>)}
        </div>
        <div role="status">
          {answer !== undefined && <p className="vl-feedback">
            <strong>{answer === activity.correct ? 'Correct! ' : 'Try again. '}</strong>{activity.why}
          </p>}
        </div>
      </>}
      <button className="vl-go" type="button" onClick={() => onContinue(activity.slug)}>
        Sign in for the full lab <ArrowRight size={17} aria-hidden/>
      </button>
    </div>
  </div>
}

export const LabShowcase = memo(function LabShowcase({ onContinue }: { onContinue: (slug: DemoSlug) => void }) {
  const [index, setIndex] = useState(0)
  const [lite] = useState(isDataSaverEnabled)
  useEffect(() => {
    // A shared fragment can arrive before the lazy homepage has mounted.
    if (window.location.hash === '#science-lab') document.getElementById('science-lab')?.scrollIntoView()
  }, [])
  return <section id="science-lab" aria-labelledby="vl-title" data-lite={lite}>
    <div className="vl-grid">
      <div className="vl-copy">
        <div className="vl-tag"><FlaskConical size={19} aria-hidden/>Virtual Science Lab</div>
        <h2 id="vl-title">Your science lab.<br/><em>Anywhere.</em></h2>
        <p>Practise for WASSCE with a mini experiment. Make a change, watch what happens and test your understanding.</p>
        <div className="vl-subjects" role="group" aria-label="Choose a free experiment">
          {activities.map(({ subject, title, icon: Icon }, i) =>
            <button type="button" key={subject} aria-pressed={i === index} onClick={() => setIndex(i)}>
              <Icon aria-hidden size={23}/><span>{subject}<small>{title}</small></span><ChevronRight aria-hidden size={18}/>
            </button>)}
        </div>
        <span className="vl-free"><Check size={17} aria-hidden/>Free to try without an account</span>
      </div>
      <Experiment key={index} activity={activities[index]} onContinue={onContinue}/>
    </div>
  </section>
})
