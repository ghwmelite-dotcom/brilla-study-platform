import { MemoryRouter } from 'react-router-dom';
import StudentGuides from '../../StudentGuides';
// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import PartnerPreview from '../PartnerPreview';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => vi.unstubAllGlobals());
vi.mock('@/components/guide', () => ({
  OnboardingTrigger: () => <div>Trigger</div>,
  OnboardingModal: () => <div>Tour</div>,
  FeatureTour: () => null,
}));
vi.mock('@/components/guidance', () => ({
  CounselorBrieTrigger: () => null,
  CounselorBrieWizard: () => null,
}));

it.each(['/partners', '/partners/', '/dashboard'])('keeps the learner tour on its own routes (%s)', path => {
  const div = document.createElement('div');
  const root = createRoot(div);
  act(() => root.render(<MemoryRouter initialEntries={[path]}><StudentGuides /></MemoryRouter>));
  expect(div.textContent).toBe(path === '/dashboard' ? 'TriggerTour' : '');
  act(() => root.unmount());
});

it('lets a prospect inspect the entire example without an account, network request or transfer', () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const div = document.createElement('div');
  const root = createRoot(div);
  act(() => root.render(<PartnerPreview />));
  try {
    expect(div.textContent).toContain('SAMPLE DATA');
    expect(div.textContent).toContain('cleared earnings within 2 hours');
    expect(div.textContent).toContain('24 hours a day Monday to Saturday');
    expect(div.textContent).toContain('noon to midnight on Sundays (Accra time)');
    expect(div.textContent).toContain('from midnight to noon, are excluded from the 2-hour estimate');
    expect(div.textContent).toContain('Preview only. Withdrawals are disabled.');
    expect(div.textContent).toContain('GH₵30.00');
    expect(div.textContent).toContain('GH₵70.00');
    expect(div.querySelectorAll('tbody tr')).toHaveLength(14);
    const click = (label: string) => {
      const button = [...div.querySelectorAll('button')].find((b) => b.textContent?.startsWith(label));
      expect(button).toBeDefined();
      act(() => button?.click());
    };
    click('Yearly');
    expect(div.textContent).toContain('GH₵96.00');
    click('Monthly');
    expect(div.textContent).toContain('GH₵10.00');
    click('Commission');
    expect(div.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Commission by day');
    expect(div.querySelectorAll('input,form')).toHaveLength(0);
    expect([...div.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/', '/readiness', '/register?affiliate=true', '/affiliate', '#pilot', '/pricing',
    ]);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
  }
});
