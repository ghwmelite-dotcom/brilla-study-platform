// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { AdminSidebar } from './AdminSidebar';

vi.mock('@/stores/authStore', () => ({ useAuthStore: () => ({ pendingCount: 0 }) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
it('opens the Studio route without expanding Content', () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  act(() => root.render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/admin" element={<AdminSidebar />} />
        <Route path="/academic-studio" element={<h1>Studio destination</h1>} />
      </Routes>
    </MemoryRouter>,
  ));
  const section = host.querySelector('section[aria-labelledby="academic-management"]');
  expect(section?.querySelector('h2')?.textContent).toBe('Academic Management');
  const link = section?.querySelector<HTMLAnchorElement>('a[href="/academic-studio"]');
  expect(link?.textContent).toBe('Academic Management Studio');
  act(() => link?.click());
  expect(host.textContent).toBe('Studio destination');
  act(() => root.unmount());
});
