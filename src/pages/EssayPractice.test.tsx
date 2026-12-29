// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EssayPracticePage } from './EssayPractice';
import { useEssayStore } from '@/stores/essayStore';
import { useAuthStore } from '@/stores/authStore';

const { get, request } = vi.hoisted(() => ({ get: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/api', () => ({
  api: { get }, fetchWithAuth: request, getAuthHeaders: () => ({}), getApiUrl: () => '/api',
}));
vi.mock('@/stores/authStore', async () => ({
  useAuthStore: (await import('zustand')).create(() => ({ user: { id: 'student' } })),
}));
vi.mock('@/growth/Visit', () => ({ track: vi.fn() }));
vi.mock('@/components/common', async () => ({
  Button: (await import('@/components/common/Button')).Button,
  Badge: (await import('@/components/common/Badge')).Badge,
  Card: (await import('@/components/common/Card')).Card,
}));

const question = {
  id: 'entry', questionId: 'q1', subject: 'English', marks: 20, questionText: 'Describe your town',
  wordLimitMin: 3, wordLimitMax: 100, aiGradingEnabled: true,
};
const receipt = (gradingType: 'self' | 'ai') =>
  Response.json({ data: { attemptId: 'attempt', gradingType, wordCount: 3 } });
let el: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('alert', vi.fn());
  get.mockReset().mockResolvedValue({ success: true, data: [question] });
  request.mockReset();
  useEssayStore.setState(useEssayStore.getInitialState());
  el = document.createElement('div');
  root = createRoot(el);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

async function open(path = '/') {
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}><EssayPracticePage /></MemoryRouter>));
}
async function click(text: string) {
  const target = Array.from(el.querySelectorAll('button, p')).find(node => node.textContent?.trim() === text);
  expect(target, text).toBeDefined();
  await act(async () => (target as HTMLElement).click());
}
function write(html: string) {
  const editor = el.querySelector('[contenteditable]')!;
  editor.innerHTML = html;
  act(() => { editor.dispatchEvent(new Event('input', { bubbles: true })); });
}

it('recovers only this learner’s rich draft, including when the catalogue is offline', async () => {
  await open('/?question=entry');
  write('<p>My town</p><p>thrives</p>');
  act(() => useAuthStore.setState({user: {...useAuthStore.getState().user!, id:'other'}}));
  expect(el.textContent).not.toContain('My town');
  await act(async () => root.unmount());
  useAuthStore.setState(useAuthStore.getInitialState());
  useEssayStore.setState(useEssayStore.getInitialState());
  root = createRoot(el);
  get.mockRejectedValueOnce(Error('Offline'));
  await open('/?question=entry');
  expect(el.querySelector('[contenteditable]')?.innerHTML).toBe('<p>My town</p><p>thrives</p>');
  expect(useEssayStore.getState().wordCount).toBe(3);
  expect(el.textContent).toMatch(/restored/i);
  expect(request).not.toHaveBeenCalled();
});

it('preserves work after rejected submission but removes a receipted draft', async () => {
  await open('/?question=entry');
  write('My town thrives');
  request.mockRejectedValueOnce(Error('Connection lost')).mockResolvedValueOnce(receipt('self'));
  await click('Save for self-review');
  await click('Back');
  await click(question.questionText);
  expect(el.querySelector('[contenteditable]')?.textContent).toBe('My town thrives');
  await click('Save for self-review');
  await click('Retry This Essay');
  expect(el.querySelector('[contenteditable]')?.textContent).toBe('');
});

it('warns about storage failure and allows continuing to write offline without auto-submission', async () => {
  await open('/?question=entry');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('quota'); });
  act(() => { window.dispatchEvent(new Event('offline')); });
  write('My town thrives');
  expect(el.textContent).toMatch(/not saved/i);
  expect(el.querySelector('button[disabled]')?.textContent).toMatch(/self-review/i);
  act(() => { window.dispatchEvent(new Event('online')); });
  expect(el.querySelector('[contenteditable]')?.textContent).toBe('My town thrives');
  expect(request).not.toHaveBeenCalled();
});

it('validates paragraph boundaries as word breaks and grades the saved attempt', async () => {
  request.mockResolvedValueOnce(receipt('ai')).mockResolvedValueOnce(Response.json({
    data: { attemptId: 'attempt', score: 16, feedback: {
      overallScore: 16, overallFeedback: 'Strong opening', criteriaScores: [], strengths: [],
      areasForImprovement: [], grammarErrors: [],
    } },
  }));
  await open('/?question=entry');
  write('<p>Two words</p>');
  await click('Submit for AI Grading');
  expect(alert).toHaveBeenCalledWith(expect.stringContaining('3 words'));
  expect(request).not.toHaveBeenCalled();
  write('<p>My town</p><p>thrives</p>');
  await click('Submit for AI Grading');
  expect(request).toHaveBeenNthCalledWith(1, '/api/essays/submit', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ questionId: 'q1', gradingType: 'ai', answerText: 'My town\nthrives' }),
  }));
  expect(request).toHaveBeenNthCalledWith(2, '/api/essays/attempt/grade', expect.objectContaining({ method: 'POST' }));
  expect(el.textContent).toContain('Strong opening');
  await click('Retry This Essay');
  expect(el.querySelector('[contenteditable]')?.textContent).toBe('');
  await click('Back');
  expect(el.querySelector('h1')?.textContent).toBe('Essay Practice');
});

it('retains drafts on service failure, then offers free self-review only for a confirmed lock', async () => {
  request.mockRejectedValueOnce(Error('Offline'))
    .mockResolvedValueOnce(Response.json({ upgradeRequired: true }, { status: 403 }))
    .mockResolvedValueOnce(receipt('self'));
  await open();
  await click(question.questionText);
  write('My town thrives');
  await click('Submit for AI Grading');
  expect(el.textContent).toContain('Offline');
  expect(el.querySelector('a[href="/pricing"]')).toBeNull();
  await click('Submit for AI Grading');
  expect(el.querySelector('a[href="/pricing"]')).toBeTruthy();
  expect(el.querySelector('[contenteditable]')?.textContent).toBe('My town thrives');
  await click('Save for self-review');
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    questionId: 'q1', gradingType: 'self', answerText: 'My town thrives',
  });
  expect(el.textContent).toContain('Essay saved');
  expect(request).toHaveBeenCalledTimes(3);
});

it('rejects a grading receipt for another attempt without displaying its feedback', async () => {
  request.mockResolvedValueOnce(receipt('ai')).mockResolvedValueOnce(Response.json({
    data: { attemptId: 'other', feedback: { overallFeedback: 'Wrong essay' } },
  }));
  await open('/?question=entry');
  write('My town thrives');
  await click('Submit for AI Grading');
  expect(el.querySelector('[role="alert"]')?.textContent).toContain('Invalid grading receipt');
  expect(el.textContent).not.toContain('Wrong essay');
});

it('distinguishes failed history from no attempts and retries without losing grading states', async () => {
  await open();
  get.mockResolvedValueOnce({ success: false }).mockResolvedValueOnce({ success: true, data:
    ['completed', 'pending', 'failed', 'reviewed'].map((status, i) => ({
      id: String(i), question_id: 'q1', question_text: null, subject_name: null, marks: 20,
      ai_score: i === 0 ? 16 : null, grading_status: status, grading_type: i === 3 ? 'self' : 'ai',
      created_at: '2026-01-01',
    })),
  });
  await click('View History');
  expect(el.querySelector('[role="alert"]')).toBeTruthy();
  expect(el.textContent).not.toContain("haven't submitted");
  await click('Retry');
  expect(get).toHaveBeenLastCalledWith('/essays/history?limit=20');
  for (const label of ['80%', 'Pending', 'Grading failed', 'Self-review']) expect(el.textContent).toContain(label);
  await click('Back to Essays');
  expect(el.textContent).toContain(question.questionText);
});

it('does not present a failed catalogue as an empty search result', async () => {
  get.mockRejectedValueOnce(Error('Offline'));
  await open();
  expect(el.querySelector('[role="status"]')?.textContent).toContain('Unable to load');
});
