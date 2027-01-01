import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Atom, BookOpen, Calculator, ChevronDown, Cpu, FlaskConical, Globe, Leaf, Microscope, Sprout } from 'lucide-react';
import { challengePath } from './Challenge';
import { publicSubjects } from './publicSubjects';
import './dailyChallenge.css';

const icons: Record<string, typeof BookOpen> = {
  Mathematics: Calculator, Biology: Leaf, Chemistry: FlaskConical, Physics: Atom,
  'Social Studies': Globe, 'Agricultural Science': Sprout, 'Integrated Science': Microscope,
  Computing: Cpu, 'English Language': BookOpen,
};

function PrizeCup() {
  const id = useId();
  return <svg className="daily-cup" viewBox="0 0 92 84" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={id}>
        <stop stopColor="#f69b0b"/><stop offset=".28" stopColor="#fff09a"/>
        <stop offset=".58" stopColor="#ffcf39"/><stop offset="1" stopColor="#f58b04"/>
      </linearGradient>
    </defs>
    <g className="daily-glints" fill="#fff3ae">
      <path d="M11 5q1 8 7 8-6 1-7 8-1-7-7-8 6 0 7-8M78 0q1 7 6 7-5 1-6 7-1-6-6-7 5 0 6-7M76 47q1 9 8 9-7 1-8 9-1-8-8-9 7 0 8-9"/>
      <circle cx="17" cy="52" r="2"/><circle cx="57" cy="4" r="1.5"/>
    </g>
    <g strokeLinecap="round" strokeWidth="3.5">
      <path stroke="#53eac7" d="m3 34 4 4m78-13 4-4M24 67l-5 5"/>
      <path stroke="#ff8f82" d="m32 6-3-3m54 39 4 1"/>
      <path stroke="#ffce48" d="M27 21H15q0 19 18 21m32-21h12q0 19-18 21"/>
    </g>
    <g fill={`url(#${id})`}>
      <path d="M42 47h8q-1 13 8 15v4H34v-4q9-2 8-15"/>
      <path d="M24 16h44C66 37 60 51 46 51S26 37 24 16"/>
      <rect x="22" y="11" width="48" height="7" rx="3.5"/>
      <rect x="28" y="72" width="36" height="5" rx="2.5"/>
    </g>
    <path fill="#643512" stroke="#ffa827" strokeWidth="2" d="M32 72v-5q0-3 3-3h22q3 0 3 3v5z"/>
    <path fill="#fff29d" d="M40 67h12v3H40z"/>
    <path fill="#ac5108" d="m46 22 3.2 6.7 7.3 1-5.3 5.2 1.3 7.2-6.5-3.4-6.5 3.4 1.3-7.2-5.3-5.2 7.3-1z"/>
    <path stroke="#fff7bf" strokeWidth="2" strokeLinecap="round" d="M26 13h35M30 22l1.5 7"/>
  </svg>;
}

type Props = { exam: string; day: string; referral: string | null; onPicking?: (open: boolean) => void };

export function DailyChallenge({ exam, day, referral, onPicking }: Props) {
  // A change to an exam without daily questions removes the picker without a close event.
  useEffect(() => () => onPicking?.(false), [onPicking]);
  return <details className="daily-invite" onToggle={({currentTarget: panel}) => {
    onPicking?.(panel.open);
    if (panel.open && panel.getBoundingClientRect().bottom > window.innerHeight) {
      panel.scrollIntoView({ block: 'nearest' });
    }
  }}>
    <summary>
      <PrizeCup />
      <span>
        <strong className="daily-title">Today's <span className="whitespace-nowrap">five-question</span> challenge</strong>
        <span className="daily-pitch"><b>Can you score 5/5?</b> <span className="inline-block">Challenge a friend.</span></span>
      </span>
      <span className="daily-pick">
        <span className="daily-closed">Pick a subject</span>
        <span className="daily-open">Hide subjects</span>
        <ChevronDown size={18} aria-hidden="true" />
      </span>
    </summary>
    <ChallengeSubjects key={exam} exam={exam} day={day} referral={referral} />
  </details>;
}

function ChallengeSubjects({ exam, day, referral }: Omit<Props, 'onPicking'>) {
  const [selected, setSelected] = useState(exam);
  return <div className="daily-panel">
    <div className="daily-exams" role="group" aria-label="Choose your challenge exam">
      {['BECE', 'WASSCE', 'NSMQ'].map(name =>
        <button key={name} type="button" aria-pressed={selected === name} onClick={() => setSelected(name)}>
          {name}
        </button>
      )}
    </div>
    <p aria-live="polite">{selected} · Choose a subject</p>
    <div className="daily-subjects">
      {publicSubjects(selected).map(subject => {
        const Icon = icons[subject] ?? BookOpen;
        return <Link key={subject} to={challengePath(selected, subject, day, referral)}>
          <Icon size={19} aria-hidden="true" />{subject}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>;
      })}
    </div>
  </div>;
}
