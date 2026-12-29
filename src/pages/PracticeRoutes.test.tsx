// @vitest-environment jsdom
import { act, type ReactElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PracticePage } from './Practice';
import { MockExamsPage } from './MockExams';
import ExamSetup from './ExamSetup';
import ExamModeResults from './ExamModeResults';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const f = vi.hoisted(() => ({
  navigate: vi.fn(), get: vi.fn(), post: vi.fn(), fetchUsage: vi.fn(),
  boards: vi.fn(), specs: vi.fn(), clear: vi.fn(),
  state: null as unknown, query: '',
}));
vi.mock('react-router-dom', () => ({
  useLocation: () => ({ state: f.state }),
  useNavigate: () => f.navigate,
  useSearchParams: () => [new URLSearchParams(f.query)],
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock('@/lib/api', () => ({ api: { get: f.get, post: f.post } }));
vi.mock('@/stores/themeStore', () => ({ useThemeStore: () => ({ resolvedTheme: 'light' }) }));
vi.mock('@/components/common', async () => ({
  Button: (await import('@/components/common/Button')).Button,
  Badge: (await import('@/components/common/Badge')).Badge,
  Card: (await import('@/components/common/Card')).Card,
  Select: (await import('@/components/common/Input')).Select,
}));
vi.mock('@/components/exam-setup', async () => ({
  ExamSetupWizard: (await import('@/components/exam-setup/ExamSetupWizard')).default,
}));
vi.mock('@/stores/examStore', () => ({
  useExamStore: () => ({
    currentExamType: 'wassce',
    subjects: [{ slug: 'math', name: 'Math', id: 'mid', availabilityStatus: 'available' }],
  }),
}));
vi.mock('@/stores/examBoardStore', () => ({
  useExamBoardStore: () => ({
    examBoards: [{ id: 'board1', code: 'CAIE', name: 'Cambridge' }],
    specifications: [], fetchExamBoards: f.boards, fetchSpecifications: f.specs, clearError: f.clear,
  }),
}));
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => ({ isAuthenticated: true }) }));
vi.mock('@/stores/usageStore', () => ({
  useUsageStore: () => ({
    dailyUsage: { isUnlimited: true }, checkLimitReached: () => false, fetchDailyUsage: f.fetchUsage,
  }),
}));
vi.mock('@/components/chat/Discuss', () => ({ Discuss: () => null }));
vi.mock('@/components/library/Reading', () => ({ Reading: () => null }));
vi.mock('@/growth/UpgradeChoice', () => ({ UpgradeChoice: () => null }));
vi.mock('@/components/subscription', () => ({
  DailyUsageIndicator: () => null, LimitReachedModal: () => null,
}));
vi.mock('@/components/flashcards', () => ({ MyDecks: () => null }));
vi.mock('@/components/practice', () => ({
  Flashcard: ({ cards, onRateCard }: {
    cards: { id: string; front: string; category: string }[];
    onRateCard: (id: string, rating: number) => void;
  }) => <button onClick={() => onRateCard(cards[0].id, 4)}>{cards[0].category}: {cards[0].front}</button>,
}));

let page: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.clearAllMocks();
  f.query = '';
  f.state = null;
  f.get.mockResolvedValue({ success: true, data: [] });
  page = document.createElement('div');
  document.body.appendChild(page);
  root = createRoot(page);
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
});
async function render(element: ReactElement) {
  await act(async () => root.render(element));
}
async function click(label: string, index = 0) {
  const target = Array.from(page.querySelectorAll<HTMLElement>('*')).filter(el =>
    el.textContent?.trim() === label && !Array.from(el.children).some(child => child.textContent?.trim() === label)
  )[index];
  if (!target) throw new Error('Missing ' + label + ': ' + page.textContent?.slice(0, 300));
  await act(async () => target.click());
}
async function select(index: number, value: string) {
  const input = page.querySelectorAll('select')[index];
  await act(async () => {
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

it('loads the chosen board and level before offering specifications', async () => {
  await render(<ExamSetup />);
  expect(f.boards).toHaveBeenCalledOnce();
  await click('Cambridge');
  await click('Continue');
  await click('AS Level');
  expect(f.specs).toHaveBeenCalledWith('board1', 'cambridge_as');
});

it('opens a reviewed mock or a specific theory paper and filters incomplete history', async () => {
  f.get.mockImplementation(async (url: string) => ({
    success: true,
    data: url.startsWith('/studio-mocks') ? [
      { id: 'reviewed', subject: 'Math', title: 'Test', total_questions: 5, time_allowed: 8 },
    ] : [
      { id: 'graded', status: 'graded', percentage: 79.6, paper: { title: 'Graded paper' } },
      { id: 'open', status: 'started', paper: { title: 'Unfinished paper' } },
    ],
  }));
  await render(<MockExamsPage />);
  await click('Math · Test');
  expect(f.navigate).toHaveBeenCalledWith('/mock-exams/reviewed');
  await click('Core Mathematics');
  await click('Start', 1);
  expect(f.navigate).toHaveBeenCalledWith('/mock-exams/pp_wassce_math_2024_2');
  await click('My History');
  expect(page.textContent).toContain('Graded paper');
  expect(page.textContent).toContain('80%');
  expect(page.textContent).not.toContain('Unfinished paper');
  await click('Scheduled');
  await click('Schedule an Exam');
  expect(page.textContent).toContain('Core Mathematics');
});

it('returns to practice when direct results navigation has no state', async () => {
  await render(<ExamModeResults />);
  expect(page.textContent).toContain('No results to display');
  await click('Back to Practice');
  expect(f.navigate).toHaveBeenCalledWith('/practice');
});

it('retains the drill filters on retry and the originating plan on return', async () => {
  const retryQuery = 'mode=drill&subject=math&topic=a%26b&count=5&planExam=wassce';
  f.state = { mode: 'drill', totalQuestions: 5, correctCount: 4, totalTime: 71, score: 4,
    results: [{ questionId: 'q', isCorrect: true, timeTaken: 11 }], retryQuery };
  await render(<ExamModeResults />);
  expect(page.textContent).toContain('Great Job!');
  expect(page.textContent).toContain('1m 11s');
  await click('Try Again');
  expect(f.navigate).toHaveBeenCalledWith('/exam/practice?' + retryQuery, { replace: true });
  await click('View updated plan');
  expect(f.navigate).toHaveBeenCalledWith('/my-plan?exam=wassce&subject=math');
});

it('returns mistake reviews to the bank without offering a random retry', async () => {
  f.state = { mode: 'drill', review: true, totalQuestions: 0, correctCount: 0, totalTime: 0, score: 0, results: [] };
  await render(<ExamModeResults />);
  expect(page.textContent).not.toMatch(/NaN|Try Again/);
  await click('Review Mistake Bank');
  expect(f.navigate).toHaveBeenCalledWith('/dashboard#mistakes');
});

it('routes adaptive practice to the first available subject with chosen settings', async () => {
  await render(<PracticePage />);
  await click('Adaptive');
  await select(1, 'hard');
  await select(2, '5');
  await click('Start Adaptive');
  expect(f.navigate).toHaveBeenCalledWith('/exam/practice?mode=drill&adaptive=1&subject=math&difficulty=hard&count=5');
});

it.each([['5',5],['500',10]])('opens the starter drill with a bounded count (%s)', async (count, expected) => {
  f.query = 'mode=drill&count=' + count;
  await render(<PracticePage />);
  expect(document.body.textContent).toContain('Ready to practice ' + expected + ' questions');
});

it('preserves special characters in topic links', async () => {
  f.query = 'topic=a%26b';
  await render(<PracticePage />);
  expect(f.navigate).toHaveBeenCalledWith('/exam/practice?mode=drill&topic=a%26b&count=10', { replace: true });
});

it('routes recent speed race retries to timed practice', async () => {
  f.get.mockResolvedValueOnce({ success: true, data: [{
    id: 'speed', mode: 'speed_race', score: 7, created_at: new Date().toISOString(),
  }] });
  await render(<PracticePage />);
  expect(page.textContent).toContain('7 pts');
  await click('Retry');
  expect(f.navigate).toHaveBeenCalledWith('/exam/practice?mode=speed&count=10');
});

it.each(['Topic Drill', 'Speed Race'])('does not let a delayed deck response launch a stale inline %s', async mode => {
  let finish!: () => void;
  f.get.mockResolvedValueOnce({ success: true, data: [] })
    .mockReturnValueOnce(new Promise(resolve => {
      finish = () => resolve({ success: true, data: [] });
    }));
  await render(<PracticePage />);
  await click('Flashcards');
  await click('Start Flashcards');
  await click(mode);
  await act(async () => finish());
  expect(page.textContent).toContain('Start ' + mode);
  await click('Start ' + mode);
  expect(f.navigate).toHaveBeenCalledWith(
    '/exam/practice?mode=' + (mode === 'Speed Race' ? 'speed' : 'drill') + '&count=10',
  );
});

it('keeps the latest deck visible when an older request fails', async () => {
  let fail!: () => void;
  f.get.mockResolvedValueOnce({ success: true, data: [] })
    .mockReturnValueOnce(new Promise((_, reject) => {
      fail = () => reject(new Error('Old request'));
    }))
    .mockResolvedValueOnce({ success: true, data: [{ id: 'new', name: 'New', card_count: 1 }] })
    .mockResolvedValueOnce({ success: true, data: { cards: [{ id: 'new1', front: 'Sum' }] } });
  await render(<PracticePage />);
  await click('Flashcards');
  await click('Start Flashcards');
  await click('Start Flashcards');
  await act(async () => fail());
  expect(page.textContent).toContain('New: Sum');
});

it('recovers from an empty deck catalogue, selects a matching deck, and sends reviews', async () => {
  f.get.mockResolvedValueOnce({ success: true, data: [] })
    .mockResolvedValueOnce({ success: true, data: [] })
    .mockResolvedValueOnce({ success: true, data: [
      { id: 'other', name: 'Other', card_count: 3 },
      { id: 'math', name: 'Math Formulas', card_count: 1, subject_id: 'mid' },
    ] })
    .mockResolvedValueOnce({ success: true, data: { cards: [{ id: 'card', front: 'Sum', back: 'Total' }] } });
  f.post.mockResolvedValue({ success: true });
  await render(<PracticePage />);
  await click('Flashcards');
  await select(0, 'math');
  await click('Start Flashcards');
  expect(page.textContent).toContain('No flashcard decks available');
  await click('Try Again');
  expect(f.get).toHaveBeenLastCalledWith('/flashcards/decks/math/cards');
  await click('Math: Sum');
  expect(f.post).toHaveBeenCalledWith('/flashcards/card/review', { rating: 4 });
  await click('← Back to Practice');
  expect(page.textContent).toContain('Quick Practice Modes');
});
