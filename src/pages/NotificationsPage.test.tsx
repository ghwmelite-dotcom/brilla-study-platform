// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import NotificationsPage from './NotificationsPage';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('recovers from an API failure, rejects external links and pages without dropping the 21st item', async () => {
  const notifications = Array.from({length:21}, (_, i) => ({
    id: String(i), title: 'Notice '+i, message:'Content', isRead:false,
    createdAt:'2026-12-29T05:00:00Z', link:i ? '/practice' : '//example.org'
  }));
  vi.mocked(api.get).mockResolvedValueOnce({success:false})
    .mockResolvedValueOnce({success:true, data:{notifications}})
    .mockResolvedValueOnce({success:true, data:{notifications:notifications.slice(20)}});
  const node = document.createElement('div');
  const root = createRoot(node);
  try {
    await act(async () => root.render(<MemoryRouter><NotificationsPage /></MemoryRouter>));
    expect(node.querySelector('[role="alert"]')).toBeTruthy();
    await act(async () => node.querySelector('button')!.click());
    expect(node.querySelectorAll('li')).toHaveLength(20);
    expect(node.querySelector('li a')?.getAttribute('href')).toBe('/practice');
    expect(node.querySelector('li')?.querySelector('a')).toBeNull();
    await act(async () => node.querySelector('nav button')!.click());
    expect(api.get).toHaveBeenLastCalledWith('/notifications?limit=21&offset=20');
    expect(node.querySelectorAll('li')).toHaveLength(1);
    expect(node.textContent).toContain('Notice 20');
    expect(node.textContent).not.toContain('Older notifications');
    expect(api.post).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
  }
});
