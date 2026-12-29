// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useProgressStore } from '@/stores/progressStore';
import { DashboardPage } from '../Dashboard';

// Isolate unrelated widgets with their own data loaders. Keep the real exam
// setup widgets, progress calculations, common controls and navigation.
const hidden = vi.hoisted(() => () => null);
vi.mock('@/components/common/ThemeToggle', () => ({ ThemeToggle: hidden }));
vi.mock('@/components/exam-setup/ExamSetupWizard', () => ({ default: hidden }));
vi.mock('@/components/dashboard/MinuteHub', () => ({ MinuteHub: hidden }));
vi.mock('@/components/subscription', () => ({ TrialBanner: hidden }));
vi.mock('@/components/quickplay', () => ({ QuickPlayCard: hidden, QuickPlayModal: hidden, SpeedBlitz: hidden, DailyBrainTeaser: hidden }));
vi.mock('@/components/learning', () => ({ StudyPlanWidget: hidden }));
vi.mock('@/components/social', () => ({ FriendActivityWidget: hidden }));
vi.mock('@/components/events', () => ({ EventBanner: hidden }));
vi.mock('@/components/rewards', () => {
  const modal = (name: string) => ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) =>
    isOpen ? <dialog open><button onClick={onClose}>Close {name}</button></dialog> : null;
  return {
    DailyMultiplierBanner: hidden, SurpriseChallengePopup: hidden,
    MysteryChestModal: modal('Chest'), LuckyWheelModal: modal('Wheel'),
  };
});
vi.mock('@/components/engagement', () => ({ StreakWarningBanner: hidden, ComebackModal: hidden, NudgeContainer: hidden }));
vi.mock('@/components/dashboard', () => ({ DashboardHero: hidden, ExamFlyers: hidden, DailyTip: hidden, FeaturedStats: hidden }));
vi.mock('@/components/affiliate', () => ({ ScoutNetworkCard: hidden }));
vi.mock('@/calendar/ExamDesk', () => ({ ExamDesk: hidden }));
vi.mock('@/growth/Revision', () => ({ Revision: hidden }));
vi.mock('@/growth/MistakeBank', () => ({ MistakeBank: hidden }));

const noop = () => {};
let role: string | null;
let enrolled: boolean;
vi.mock('@/stores/authStore', () => ({
  useAuthStore: () => ({ user: role ? { id: 'test', role, xpPoints: 0, level: 1 } : null }),
}));
vi.mock('@/stores/examStore', () => ({ useExamStore: () => ({ currentExamType: 'bece' }) }));
vi.mock('@/stores/examBoardStore', () => ({
  useExamBoardStore: () => ({
    setupComplete: enrolled, userSpecifications: [], specifications: [],
    syllabusTopics: [], userSyllabusProgress: [],
    fetchUserSpecifications: noop, fetchSpecifications: noop,
  }),
}));
vi.mock('@/stores/quickPlayStore', () => ({ useQuickPlayStore: () => ({}) }));
vi.mock('@/stores/eventStore', () => ({ useEventStore: () => ({ activeEvents: [], fetchActiveEvents: noop }) }));
vi.mock('@/stores/raceStore', () => ({ useRaceStore: () => ({
  current: { cycle: { targetPoints: 500 }, top: [{ score: 210 }], me: { rank: 3, score: 100 } },
  fetchCurrent: noop,
}) }));
vi.mock('@/stores/rewardStore', () => ({ useRewardStore: () => ({
  availableChests: [{ available: enrolled }], luckyWheel: { available: enrolled, spinsRemaining: 1 },
  fetchDailyMultiplier: noop, checkForSurpriseChallenge: noop,
  fetchAvailableChests: noop, fetchLuckyWheel: noop,
}) }));
vi.mock('@/stores/engagementStore', () => ({ useEngagementStore: () => ({ checkEngagementStatus: noop }) }));

let root: Root;
let container: HTMLDivElement;

function Destination() {
  const { pathname, search } = useLocation();
  return <output>{useNavigationType()} {pathname}{search}</output>;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({
    success:true, data:{ userId:'test', topicProgress:[], xp:0, level:1 },
  })));
  role = 'student';
  enrolled = false;
  useProgressStore.getState().reset();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

async function renderDashboard() {
  await act(async () => root.render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>
  ));
}

async function follow(path: string) {
  const link = Array.from(container.getElementsByTagName('a')).find(a => a.getAttribute('href') === path);
  expect(link, path).toBeDefined();
  await act(async () => link!.click());
  expect(container.textContent).toBe('PUSH ' + path);
}

it.each(['/practice?mode=drill&count=5', '/practice', '/exam-setup', '/revision-classroom', '/leaderboard'])('guides new learners to %s', async path => {
  await renderDashboard();
  expect(container.textContent).toContain('Start your first practice session');
  expect(container.textContent).toContain('Choose a subject and try 5 questions');
  expect(container.textContent).not.toContain('0/0 correct');
  expect(container.textContent).not.toContain('Daily Rewards');
  expect(container.textContent).toContain("You're #3 with 100 XP");
  await follow(path);
});

it('shows accumulated progress and directs returning learners to weak topics', async () => {
  enrolled = true;
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({success:true,data:{
    userId:'test', totalAttempted:12, totalCorrect:7, accuracy:58, xp:1400, level:2,
    todayAttempted:3, todayCorrect:2, streak:2, longestStreak:6,
    topicProgress:[
      {topic_id:'a', topic_name:'Algebra', questions_attempted:5,questions_correct:0,mastery_level:0},
      {topic_id:'g', topic_name:'Geometry', questions_attempted:7,questions_correct:7,mastery_level:100},
    ],
  }}));
  await renderDashboard();
  for (const label of ['O/A Level Progress', '7/12 correct', '3/5', '2 correct today', 'Best: 6 days', '600 XP to next', 'Algebra', 'Geometry','6/7 days in a row','12/50 questions']) {
    expect(container.textContent).toContain(label);
  }
  expect(container.textContent).not.toContain('No activity yet');
  expect(container.querySelector('h1')?.textContent).toBe('Revisit Algebra');
  expect(container.textContent).toContain('7 of 12 correct overall. 3 answered today.');
  await follow('/practice?topic=a');
});

it.each(['parent', 'admin'])('sends %s to their own dashboard', async userRole => {
  role = userRole;
  await renderDashboard();
  expect(container.textContent).toBe('REPLACE /' + userRole);
});

it.each(['Chest', 'Wheel'])('opens and dismisses the available %s without activating the other reward', async name => {
  enrolled = true;
  await renderDashboard();
  const trigger = Array.from(container.getElementsByTagName('button')).find(b => b.textContent?.includes(name));
  expect(trigger).toBeDefined();
  act(() => trigger!.click());
  expect(container.querySelectorAll('dialog')).toHaveLength(1);
  const close = container.querySelector('dialog button') as HTMLButtonElement;
  expect(close.textContent).toBe('Close ' + name);
  act(() => close.click());
  expect(container.querySelector('dialog')).toBeNull();
});

it('shows no learner data when signed out', async () => {
  role = null;
  await renderDashboard();
  expect(container.textContent).toContain('Please log in');
  expect(container.querySelector('a')).toBeNull();
});

it('discards late progress after switching accounts and never persists learner totals', async () => {
  let resolveFirst!: (response: Response) => void;
  const store = useProgressStore.getState();
  vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { resolveFirst = resolve; }));
  const first = store.fetchProgress('first');
  await store.fetchProgress('test');
  resolveFirst(Response.json({success:true,data:{ userId:'first', topicProgress:[], xp:500 }}));
  await first;
  expect(useProgressStore.getState()).toMatchObject({ ownerId:'test', totalXP:0, error:null });
  expect(localStorage.getItem('brilla-progress')).toBeNull();
});

it('offers a new drill without inventing a weak topic for a short history', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ success:true, data:{
    userId:'test', totalAttempted:2, totalCorrect:1, topicProgress:[],
  }}));
  await renderDashboard();
  expect(container.querySelector('h1')?.textContent).toBe('Continue practicing');
  await follow('/practice?mode=drill');
});

it('keeps the learner’s own draft first while progress loads and after it resolves', async () => {
  const { checkpoint } = await import('@/lib/examRecovery');
  checkpoint('test', '/mock-exams/maths').write({ answers:{} });
  checkpoint('other', '/mock-exams/science').write({ answers:{} });
  let finish!: (response: Response) => void;
  vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await renderDashboard();
  expect(container.querySelector('a')?.pathname).toBe('/mock-exams/maths');
  expect(container.textContent).toContain('Loading your progress');
  expect(container.querySelector('h1')).toBeNull();
  await act(async () => finish(Response.json({ success:true, data:{ userId:'test', topicProgress:[] } })));
  expect(container.querySelector('a')?.pathname).toBe('/mock-exams/maths');
  expect(container.querySelector('a[href="/mock-exams/science"]')).toBeNull();
});

it('does not report zero activity on a failed progress request', async () => {
  const {checkpoint}=await import('@/lib/examRecovery');
  const saved=checkpoint('test','/exam/practice?mode=drill');
  saved.write({answers:{q:'B'}});
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
  await renderDashboard();
  expect(container.textContent).toContain('Progress unavailable');
  expect(container.querySelector('a[href="/exam/practice?mode=drill"]')).toBeTruthy();
  expect(container.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('/practice');
  expect(container.querySelector('h1')).toBeNull();
  saved.clear();
  expect(container.textContent).not.toContain('No activity yet');
  const retry = container.querySelector('button')!;
  await act(async () => retry.click());
  expect(container.textContent).toContain('Choose a subject and try 5 questions');
  expect(container.textContent).not.toContain('0/0 correct');
});
