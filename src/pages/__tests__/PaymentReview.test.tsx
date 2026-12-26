// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PaymentReview } from '../PaymentReview';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api: { get } }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  get.mockReset();
  host = document.createElement('div');
  root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); });

it('never represents an unavailable review queue as clear', async () => {
  await act(async () => root.render(<PaymentReview refreshing />));
  expect(host.textContent).toContain('Checking payments');
  expect(get).not.toHaveBeenCalled();
  get.mockResolvedValue({ success: false });
  await act(async () => root.render(<PaymentReview refreshing={false} />));
  expect(host.querySelector('[role=alert]')?.textContent).toContain('Could not load');
  expect(host.textContent).not.toContain('No payment exceptions');
});

it('shows an empty state only after a successful response', async () => {
  get.mockResolvedValue({ success: true, data: { total: 0, items: [] } });
  await act(async () => root.render(<PaymentReview refreshing={false} />));
  expect(host.textContent).toContain('No payment exceptions');
});

it('shows actionable late-payment guidance and pages without financial controls', async () => {
  get.mockResolvedValue({ success: true, data: { total: 21, items: [
    { kind: 'late', reference: 'SUB_fixture', occurred: '2026-12-01 00:00:00', amount: 50, currency: 'GHS' },
  ] } });
  await act(async () => root.render(<PaymentReview refreshing={false} />));
  expect(host.textContent).toContain('replacement plan');
  expect(host.textContent).toContain('GHS 50.00');
  const buttons = Array.from(host.querySelectorAll('button'));
  expect(buttons.map(b => b.textContent)).toEqual(['Previous', 'Next']);
  await act(async () => buttons[1].click());
  expect(get).toHaveBeenLastCalledWith('/admin/subscriptions/exceptions?offset=20');
});
