// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { Footer } from '@/components/layout/Footer';
import { MinuteHub } from '@/components/dashboard/MinuteHub';
import { api } from '@/lib/api';
import routes from '../App.tsx?raw';
import dashboard from './OALevelDashboard.tsx?raw';
import syllabus from './SyllabusBrowser.tsx?raw';

vi.mock('@/lib/api', () => ({ api: { post: vi.fn(), get: vi.fn() } }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('provides public FAQ help and sends support requests to BrillaPrep', async () => {
  const node = document.createElement('div');
  const root = createRoot(node);
  await act(async () => root.render(<MemoryRouter><Footer /></MemoryRouter>));
  expect(node.querySelector('a[href^="mailto:"]')?.getAttribute('href')).toBe('mailto:support@brillaprep.org');
  expect(node.querySelector('details summary')?.textContent).toContain('FAQ');
  act(() => root.unmount());
});

it.each([1, 2])('renders streak and weekly practice for %i', async count => {
  vi.mocked(api.post).mockResolvedValue({success:true, data:{index:0, streak:count, week:count, xp:105}});
  const node = document.createElement('div');
  const root = createRoot(node);
  await act(async () => root.render(<MemoryRouter><MinuteHub /></MemoryRouter>));
  const unit = count === 1 ? 'day' : 'days';
  expect(node.textContent).toContain(count+' '+unit+' in a row');
  expect(node.textContent).toContain(count+' '+unit+' this week');
  act(() => root.unmount());
});

it('connects both Cambridge controls to the layout tutor', () => {
  for (const page of [dashboard, syllabus]) {
    expect(page.includes('/ai-tutor')).toBe(false);
    expect(page.includes('useAiTutorStore.getState().openChat(')).toBe(true);
  }
});

it('registers both student and nested admin notification destinations', () => {
  const [student, admin] = routes.split('path="admin"');
  for (const scope of [student, admin]) expect(scope.includes('path="notifications"')).toBe(true);
});
