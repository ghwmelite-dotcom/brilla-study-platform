// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import ExamModeResults from './ExamModeResults';
import PaperResults from './PaperResults';

const {start, get} = vi.hoisted(() => ({ start: vi.fn(), get: vi.fn() }));
vi.mock('@/stores/counselorStore', () => ({
  useCounselorStore: Object.assign(() => ({ startConversation: start, openCounselor: vi.fn() }),
    { getState: () => ({ currentConversation: {} }) }),
}));
vi.mock('@/stores/authStore', () => {
  const user = { id: 'me', role: 'student' };
  return {useAuthStore: Object.assign(() => ({ user }), { subscribe: vi.fn(() => () => {}) })};
});
vi.mock('@/lib/api', () => ({api:{get}}));
vi.mock('@/components/library/readingPlan', () => ({ brieEnabled: true, readingEnabled:false }));
vi.mock('@/growth/UpgradeChoice', () => ({ UpgradeChoice: () => null }));
vi.mock('@/growth/Preview', () => ({ Preview: () => null }));
vi.mock('@/growth/pilot', () => ({ previews:false }));
vi.mock('react-router-dom', async importOriginal => ({
  ...await importOriginal<typeof import('react-router-dom')>(),
  useParams: () => ({ attemptId:'attempt' }),
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function RouteProbe() {
  return <output>{useLocation().pathname}</output>;
}

it.each(['paper', 'drill'])('offers only explicit academic chat with missed %s evidence, never raw answers', async kind => {
  const host = document.createElement('div');
  const root = createRoot(host);
  start.mockClear();
  const state = {mode:'topic', totalQuestions:2, correctCount:1, score:999, totalTime:20,
    results: [{questionId:'a', isCorrect:true}, {questionId:'b', isCorrect:false, answer:'private'}],
    questions:[{id:'b', topicId:'algebra', questionText:'private'}, {id:'a',topicId:'biology'}]};
  get.mockResolvedValue({success:true, data:{
    attempt:{subject_name:'Mathematics', time_used:30, percentage_score:50, status:'graded'},
    answers:[{id:'a',is_correct:true,answer_text:'private'}, {id:'b',is_correct:false,answer_text:'private'}],
  }});
  try {
    await act(async () => root.render(<MemoryRouter initialEntries={[{pathname:'/',state}]}>
      {kind==='paper' ? <PaperResults/> : <ExamModeResults/>}
      <RouteProbe/>
    </MemoryRouter>));
    expect(start).not.toHaveBeenCalled();
    const button = Array.from(host.querySelectorAll('button')).find(b => b.textContent?.includes('Send to Brie'));
    expect(button).toBeDefined();
    const preview = host.textContent;
    await act(async () => button!.click());
    expect(start).toHaveBeenCalledWith('academic', expect.stringMatching(kind==='paper' ? /Mathematics/ : /algebra/i));
    const prompt = start.mock.calls[0][1];
    expect(preview).toContain(prompt);
    expect(prompt).not.toMatch(/private|biology|999/);
    expect(host.querySelector('output')?.textContent).toBe('/counselor');
  } finally { act(() => root.unmount()); }
});
