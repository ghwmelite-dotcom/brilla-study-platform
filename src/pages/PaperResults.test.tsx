// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import PaperResults from './PaperResults';
import { api } from '@/lib/api';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
  useParams: () => ({ attemptId: 'attempt' }),
}));
vi.mock('@/stores/authStore', () => {
  const user = { id: 'student' };
  return { useAuthStore: Object.assign(() => ({ user }), { subscribe: vi.fn(() => () => {}) }) };
});
vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }));
vi.mock('@/growth/pilot', () => ({ previews: false }));
vi.mock('@/growth/Preview', () => ({ Preview: () => null }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
it.each([
  ['studio_mock', '/mock-exams', 'Back to Mock Exams'],
  ['studio_past', '/past-papers', 'Back to Past Papers'],
  [null, '/past-papers', 'Back to Past Papers'],
])('routes both result actions for series %s', async (series, path, label) => {
  const host = document.createElement('div');
  const root = createRoot(host);
  navigate.mockClear();
  vi.mocked(api.get).mockResolvedValue({
    success: true,
    data: {
      attempt: { paper_series: series, time_used: 5, percentage_score: 50 },
      answers: [],
    },
  });
  await act(async () => root.render(<PaperResults />));
  const buttons = Array.from(host.querySelectorAll('button')).filter((b) =>
    /Back to|Try Another/.test(b.textContent || ''),
  );
  expect(buttons).toHaveLength(2);
  expect(buttons[0].textContent).toContain(label);
  for (const button of buttons) button.click();
  expect(navigate.mock.calls).toEqual([[path], [path]]);
  act(() => root.unmount());
});
