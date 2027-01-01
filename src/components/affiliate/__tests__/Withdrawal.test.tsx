// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { Withdrawal } from '../Withdrawal';
import { fetchWithAuth } from '@/lib/api';

vi.mock('@/lib/api', () => ({ fetchWithAuth: vi.fn(), getApiUrl: (path: string) => '/api' + path }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('MoMo withdrawal review', () => {
  let root: Root;
  let container: HTMLDivElement;
  const refresh = vi.fn(async () => undefined);
  const button = (label: string) => {
    const match = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(label));
    if (!match) throw new Error('Missing button ' + label);
    return match;
  };
  function render(available: number, pending = false) {
    act(() =>
      root.render(
        <Withdrawal
          available={available}
          provider="mtn"
          ending="1234"
          pending={pending}
          refresh={refresh}
        />,
      ),
    );
  }
  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => act(() => root.unmount()));
  it('disallows sub-threshold and in-flight payouts', () => {
    render(99.99);
    expect(button('Minimum').disabled).toBe(true);
    render(110, true);
    expect(button('in progress').disabled).toBe(true);
    expect(fetchWithAuth).not.toHaveBeenCalled();
  });
  it('requires a second action for money movement and locks a duplicate click', async () => {
    render(106);
    act(() => button('Review').click());
    expect(container.textContent).toContain('MTN ending 1234');
    act(() => button('Cancel').click());
    expect(fetchWithAuth).not.toHaveBeenCalled();
    act(() => button('Review').click());
    vi.mocked(fetchWithAuth).mockResolvedValueOnce(Response.json({ success: true }, { status: 202 }));
    const confirm = button('Confirm GH₵106.00');
    await act(async () => {
      confirm.click();
      confirm.click();
    });
    expect(fetchWithAuth).toHaveBeenCalledTimes(1);
    const [url, options] = vi.mocked(fetchWithAuth).mock.calls[0];
    expect(url).toBe('/api/payments/payout/request');
    expect(JSON.parse(String(options?.body))).toEqual({
      amount: 106,
      provider: 'mtn',
      ending: '1234',
      requestId: expect.any(String),
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Request received');
  });
  it('does not report a failed response as paid or auto-retry a lost response', async () => {
    render(100);
    act(() => button('Review').click());
    vi.mocked(fetchWithAuth).mockRejectedValueOnce(new Error('timeout'));
    await act(async () => button('Confirm').click());
    expect(container.textContent).toContain('could not confirm');
    expect(button('Check payout history').disabled).toBe(true);
    expect(fetchWithAuth).toHaveBeenCalledTimes(1);
  });
});
