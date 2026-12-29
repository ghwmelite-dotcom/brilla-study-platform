import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { useCounselorStore } from '@/stores/counselorStore';
import { brieEnabled } from '@/components/library/readingPlan';

interface Review {
  activity: 'paper' | 'topic drill' | 'speed race';
  missed: number[];
  subject?: string;
  topics?: (string | undefined)[];
}

function studyLabel(value?: string) {
  if (typeof value !== 'string' || !/^[\p{L}][\p{L}\d _&()-]{1,64}$/u.test(value)) return '';
  const label = value.replace(/[_-]+/g, ' ').trim();
  return /[a-f0-9]{8}|^topic \d+$/i.test(label) ? '' : label;
}

export function ExamRemediation({activity, missed, subject, topics = []}: Review) {
  const {user} = useAuthStore();
  const navigate = useNavigate();
  const {startConversation, openCounselor, isLoading} = useCounselorStore();
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');
  if (!brieEnabled || user?.role !== 'student' || !missed.length) return null;

  const focus = Array.from(new Set(topics.map(studyLabel).filter(Boolean))).slice(0, 3).join(', ');
  const course = studyLabel(subject);
  const prompt = [
    'I missed ' + missed.length + (missed.length === 1 ? ' question' : ' questions') +
      ' in my ' + (course ? course + ' ' : '') + activity + '.',
    focus ? 'Help me revise ' + focus + '.' : 'First ask which topic I struggled with.',
    'Then show me a new worked example and give me one similar question. Wait for my answer before explaining.',
  ].join(' ');

  async function send() {
    if (isLoading || status === 'busy') return;
    setStatus('busy');
    try {
      await startConversation('academic', prompt);
      const state = useCounselorStore.getState();
      if (state.error || !state.currentConversation) {
        setStatus('failed');
        return;
      }
      openCounselor('academic');
      setStatus('idle');
      navigate('/counselor');
    } catch { setStatus('failed'); }
  }

  return <section className="mb-6 rounded-xl border-l-4 border-emerald-800 bg-emerald-50 p-4 text-left text-slate-900">
    <h2 className="font-display text-lg font-bold">Review with Counselor Brie</h2>
    <p className="mt-2">Start with {missed.slice(0, 3).map(n => 'Q' + n).join(', ')}. Try again before checking the solution.</p>
    <p className="mt-3 text-sm font-semibold">Message for a new academic chat</p>
    <p className="mb-3">{prompt}</p>
    <button type="button" disabled={isLoading || status === 'busy'} onClick={send}
      className="min-h-12 rounded-xl bg-emerald-800 px-4 font-semibold text-white disabled:opacity-60">
      {status === 'busy' ? 'Starting…' : 'Send to Brie'}
    </button>
    <span className="inline-block px-3 py-2 text-sm">Normal AI limits apply.</span>
    {status === 'failed' && <p role="alert">Check your conversations before retrying. Brie could not finish.</p>}
  </section>;
}
