// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Layout } from './Layout';

const auth = vi.hoisted(() => ({ isAuthenticated: false }));
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => auth }));
vi.mock('@/stores/notificationStore', () => ({
  useNotificationStore: () => ({ closeAllPopups: vi.fn(), fetchUnreadCount: vi.fn() }),
}));
vi.mock('@/stores/examPreferencesStore', () => ({ useExamPreferencesStore: () => ({}) }));
vi.mock('@/stores/themeStore', () => ({ useThemeStore: () => ({ setTheme: vi.fn() }) }));
vi.mock('@/components/ai', () => ({ AiButton: () => null, AiTutor: () => null }));
vi.mock('@/components/chat', () => ({ ChatButton: () => null, ChatSidebar: () => null }));
vi.mock('@/components/common', () => ({ ThemeToggle: () => null }));
vi.mock('@/components/exam', () => ({ ExamModeSwitcher: () => null }));
vi.mock('@/components/header', () => ({}));
vi.mock('./Footer', () => ({ Footer: () => null }));
vi.mock('./Sidebar', () => ({
  Sidebar: () => <aside id="site-navigation" tabIndex={-1} />,
}));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

function render(path: string, signedIn = false) {
  auth.isAuthenticated = signedIn;
  act(() => root.render(<MemoryRouter initialEntries={[path]}><Layout><p>Page</p></Layout></MemoryRouter>));
  return host.querySelector('nav[aria-label="Quick navigation"]');
}

it('gives five signed-in tabs equal space and marks the parent of a nested route', () => {
  const nav = render('/practice/topic', true)!;
  const links = Array.from(nav.querySelectorAll('a'));
  expect(links.map(link => link.textContent)).toEqual(['Home', 'Topics', 'Practice', 'Library', 'Ranks']);
  expect(links.every(link => link.classList.contains('flex-1') && link.classList.contains('min-w-0'))).toBe(true);
  expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe('Practice');
});

it('omits practice for guests and avoids matching partial path segments', () => {
  const nav = render('/topics-extra')!;
  expect(nav.querySelectorAll('a')).toHaveLength(4);
  expect(nav.querySelector('a[href="/practice"]')).toBeNull();
  expect(nav.querySelector('[aria-current], .bg-current')).toBeNull();
});

it.each(['/', '/login', '/register', '/set-password'])('hides guest tabs on %s', path => {
  expect(render(path)).toBeNull();
});

it('moves focus to the menu, closes on Escape and restores the trigger', () => {
  render('/topics');
  const toggle = host.querySelector<HTMLButtonElement>('[aria-label="Open menu"]')!;
  act(() => toggle.click());
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(document.activeElement?.id).toBe(toggle.getAttribute('aria-controls'));
  act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(toggle);
});

it('dismisses mobile search with Escape', () => {
  render('/topics');
  const toggle = host.querySelector<HTMLButtonElement>('[aria-label="Search"]')!;
  act(() => toggle.click());
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Search topics and questions');
  act(() => {
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  expect(document.activeElement).toBe(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});
