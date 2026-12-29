// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LibraryPage } from './Library';
import { useLibraryStore } from '@/stores/libraryStore';

const { get, auth } = vi.hoisted(() => {
  for (const flag of ['P129_READING', 'P1211_LITE', 'P1212_LIBRARY']) vi.stubEnv('VITE_' + flag, 'true');
  return { get: vi.fn(), auth: { user: { id: 'local', role: 'student' } } };
});
vi.mock('@/lib/api', () => ({ api: { get } }));
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => auth }));
vi.mock('@/components/chat/Discuss', () => ({ Discuss: () => null }));
vi.mock('@/components/library', async () => ({
  ResourceCard: (await import('@/components/library/ResourceCard')).ResourceCard,
  ResourceFilters: () => null,
  ResourceViewerModal: () => null,
  UploadResourceModal: () => null,
  EditResourceModal: () => null,
}));

const locked = { id: 'bp12-bece_math-07-4', title: 'Advanced equations', resourceType: 'document', accessLevel: 'premium', thumbnailUrl: '/cover.webp' };
const free = { id: 'bp12-bece_math-07-1', title: 'Simple equations', resourceType: 'document', accessLevel: 'free' };
let root: Root;
let el: HTMLDivElement;
let offline: boolean;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  useLibraryStore.setState(useLibraryStore.getInitialState());
  el = document.createElement('div');
  root = createRoot(el);
  offline = false;
  get.mockReset().mockImplementation(async (url: string) => {
    if (url === '/library/collections') return { success: true, data: [{ id: 'c', name: 'Study list', resourceCount: 1 }] };
    if (url === '/library/featured?limit=6') return { success: true, data: [{ ...free, title: 'Featured sample' }] };
    if (offline) throw Error('Offline');
    if (url.startsWith('/library/resources?')) {
      const page = Number(new URLSearchParams(url.split('?')[1]).get('page'));
      return { success: true, data: {
        resources: page === 1 ? [locked] : [free], pagination: { page, total: 13, totalPages: 2, hasMore: page === 1 },
      } };
    }
    if (url === '/library/resources/' + locked.id) return { success: false, error: 'Premium access required' };
    if (url === '/growth/library-preview/' + locked.id) return {
      success: true, data: { ...locked, idea: 'Approved sample', exercise: 'Try this', freeId: free.id },
    };
    if (url === '/library/resources/' + free.id) return { success: true, data: free };
    throw Error('Unexpected request: ' + url);
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  localStorage.clear();
  vi.unstubAllGlobals();
});
afterAll(() => { vi.unstubAllEnvs(); });

async function open(path = '/library') {
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/library/:resourceId?" element={<LibraryPage />} /></Routes>
  </MemoryRouter>));
}
async function click(label: string) {
  const node = Array.from(el.querySelectorAll<HTMLElement>('button,h2,h3')).find(n => n.textContent?.trim().startsWith(label));
  expect(node, label).toBeDefined();
  await act(async () => node!.click());
}

it('keeps public notes available after a failed page change and retries that same page', async () => {
  localStorage.setItem('brilla:library-lite', '1');
  await open();
  expect(get).not.toHaveBeenCalledWith(expect.stringContaining('/featured'));
  offline = true;
  await click('Next');
  expect(el.querySelector('[role="alert"]')?.textContent).toContain('Could not load');
  expect(el.textContent).not.toContain(locked.title);
  const details = el.querySelector('details')!;
  await act(async () => {
    const toggled = new Promise<void>(resolve => details.addEventListener('toggle', () => resolve(), { once: true }));
    details.open = true;
    await toggled;
  });
  expect(details.textContent).toContain('15% of 60');
  expect(details.textContent).toContain('Save all notes offline');
  offline = false;
  await click('Retry');
  expect(get).toHaveBeenLastCalledWith(expect.stringContaining('page=2&limit=12'));
  expect(el.textContent).toContain('13–13 of 13');
  expect(el.textContent).toContain(free.title);
  await click(free.title);
  await click('Recently Viewed');
  expect(el.textContent).toContain(free.title);
  await click('My Collections');
  expect(el.textContent).toContain('Study list');
  await click('Browse All');
  await click('Previous');
  expect(el.textContent).toContain(locked.title);
});

it('routes locked cards to a server-approved sample without adding them to reading history', async () => {
  await open();
  expect(el.textContent).toContain('Featured sample');
  await act(async () => el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  expect(localStorage.getItem('brilla:library-lite')).toBe('1');
  expect(el.textContent).not.toContain('Featured sample');
  await click('Free preview');
  expect(el.textContent).toContain('Approved sample');
  expect(el.querySelector('a[href="/library/' + free.id + '"]')).toBeTruthy();
  expect(get).toHaveBeenLastCalledWith('/growth/library-preview/' + locked.id);
  await click('Back to library');
  await click('Recently Viewed');
  expect(el.textContent).toContain('No recent resources');
});

it('respects live browser Save-Data without changing preferences or reloading the catalogue', async () => {
  const connection = Object.assign(new EventTarget(), { saveData: true });
  vi.stubGlobal('navigator', { connection });
  localStorage.setItem('brilla:library-lite', '0');
  await open();
  expect(get).not.toHaveBeenCalledWith(expect.stringContaining('/featured'));
  expect(el.querySelector('img')).toBeNull();
  expect(el.querySelector('input:checked:disabled')).toBeTruthy();
  expect(el.textContent).toContain(locked.title);
  get.mockClear();
  await act(async () => {
    connection.saveData = false;
    connection.dispatchEvent(new Event('change'));
  });
  expect(get).toHaveBeenCalledOnce();
  expect(get).toHaveBeenCalledWith(expect.stringContaining('/featured'));
  expect(el.querySelector('img[src="/cover.webp"]')?.getAttribute('loading')).toBe('lazy');
  expect(localStorage.getItem('brilla:library-lite')).toBe('0');
});

it('does not interpret offline access failure as a premium denial', async () => {
  offline = true;
  await open('/library/' + locked.id);
  expect(el.querySelector('[role="status"]')?.textContent).toContain('unavailable');
  expect(get).toHaveBeenCalledOnce();
  expect(el.querySelector('a[href="/pricing"]')).toBeNull();
});
