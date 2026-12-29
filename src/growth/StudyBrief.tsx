import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { brieEnabled } from '@/components/library/readingPlan';
import type { PracticeWeek, StudyPulse, StudyRecommendation } from '../../shared/studyPulse';
import { StudyPreview } from './Preview';

export function useStudyPulse(owner: string | undefined, exam: string) {
  const [result, setResult] = useState<{ owner: string; exam: string; pulse: StudyPulse }>();
  useEffect(() => {
    let active = true;
    setResult(undefined);
    if (owner) {
      void api.get<StudyPulse>('/growth/study-pulse?exam=' + encodeURIComponent(exam))
        .then(({data}) => {
          if (active && data?.week && data.previous && Array.isArray(data.subjects))
            setResult({ owner, exam, pulse: data });
        }).catch(() => { /* Keep the standard practice panel available offline. */ });
    }
    return () => { active = false; };
  }, [owner, exam]);
  return result && result.owner === owner && result.exam === exam ? result.pulse : undefined;
}

export function drillPath(rec: StudyRecommendation) {
  return '/exam/practice?' + new URLSearchParams({
    mode: 'drill', subject: rec.subjectId, topic: rec.topicId,
    count: String(rec.count), difficulty: rec.difficulty,
  });
}

export function BrieSuggestion({rec, owner}: {rec: StudyRecommendation; owner: string}) {
  return brieEnabled ? <Link to="/counselor"
    state={{ studyOwner: owner, revisionTopic: rec.topic + ' (' + rec.subject + ')' }}
    className="inline-flex min-h-12 items-center text-primary-700 underline">
    Ask Brie for an example
  </Link> : null;
}

function accuracy(period: PracticeWeek) {
  return period.attempts ? Math.round(100 * period.correct / period.attempts) : null;
}

const labels = { building: 'Building evidence', practise: 'Needs practice', steady: 'Steady', strong: 'Strong' };

export function StudyBrief({pulse, exam}: {pulse: StudyPulse; exam: string}) {
  const { week, previous, subjects, recommendation: rec } = pulse;
  const now = accuracy(week);
  const before = accuracy(previous);
  const change = now !== null && before !== null ? now - before : null;
  const focus = subjects.find(row => row.subjectId === rec?.subjectId);
  return <>
    <details className="mt-4 border-t border-primary/20 text-primary-700">
      <summary className="cursor-pointer py-4 font-semibold">{exam} · Your last 7 days and subject progress</summary>
      <p>{week.attempts ? week.correct + ' of ' + week.attempts + ' correct (' + now + '%)' : 'No recorded practice'} across {week.days} active {week.days === 1 ? 'day' : 'days'}.</p>
      <p className="mt-1 text-sm">{before === null ? 'No practice in the previous 7 days.' :
        'Previous 7 days: ' + previous.correct + ' of ' + previous.attempts + ' correct (' + before + '%).'}
        {change !== null && (change === 0 ? ' Accuracy unchanged.' :
          ' Accuracy ' + (change > 0 ? 'up ' : 'down ') + Math.abs(change) + ' percentage ' + (Math.abs(change) === 1 ? 'point.' : 'points.'))}</p>
      <p className="mt-3 text-sm">Weekly totals count your last answer per question each day. Subject scores use your latest answer per question over 180 days. These are practice results, not predicted grades.</p>
      <ul className="mt-2 divide-y divide-primary/20">
        {subjects.map(row => <li key={row.subjectId} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <strong className="min-w-0 break-words">{row.subject}</strong>
          <span>{row.mastery === null ? row.attempts + '/5 questions' : row.mastery + '% · ' + row.correct + '/' + row.attempts} · {labels[row.readiness]}</span>
        </li>)}
      </ul>
      {!subjects.length && <p>Answer 5 different questions in a subject to see your first score.</p>}
    </details>
    {focus && rec && <StudyPreview subject={rec.subject} topic={rec.topic} attempted={focus.attempts} correct={focus.correct}/>}
  </>;
}
