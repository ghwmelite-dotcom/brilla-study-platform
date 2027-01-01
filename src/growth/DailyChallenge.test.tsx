// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { QuickStart } from './QuickStart';
import { baseline } from '../../shared/calendar';

vi.mock('./pilot', () => ({ challenges: true, missions: false, previews: false }));
vi.mock('../calendar/useCalendar', () => ({
  useCalendar: () => ({ schedules: baseline, today: '2027-01-01', status: 'ready' }),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('offers dated daily quizzes only for supported exams and releases the prompt slot when removed', async () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const onToggle = vi.fn();
  const oldUrl = location.href;
  history.replaceState(null, '', '/?ref=team_4');
  try {
    await act(async () => root.render(<MemoryRouter>
      <QuickStart campaign onChallengeToggle={onToggle} />
    </MemoryRouter>));
    const picker = host.querySelector('details')!;
    expect(picker.open).toBe(false);
    await act(async () => {
      picker.open = true;
      picker.dispatchEvent(new Event('toggle'));
    });
    expect(onToggle).toHaveBeenLastCalledWith(true);
    const exam = host.querySelector<HTMLSelectElement>('select[name=exam]')!;
    await act(async () => host.querySelector<HTMLButtonElement>('details button')!.click());
    expect(exam.value).toBe('WASSCE');
    expect(host.querySelector('details a')?.getAttribute('href')).toContain('/challenge/bece/');
    await act(async () => host.querySelectorAll<HTMLButtonElement>('details button')[1].click());
    for (const value of ['WASSCE', 'BECE', 'NSMQ', 'IGCSE', 'A-Level']) {
      await act(async () => {
        exam.value = value;
        exam.dispatchEvent(new Event('change', { bubbles: true }));
      });
      const links = host.querySelectorAll('details a');
      if (['IGCSE', 'A-Level'].includes(value)) {
        expect(host.querySelector('details')).toBeNull();
        expect(onToggle).toHaveBeenLastCalledWith(false);
      } else {
        expect(links.length).toBeGreaterThanOrEqual(4);
        for (const link of links) {
          const subject = link.textContent!.toLowerCase().replace(/ /g, '-');
          expect(link.getAttribute('href')).toBe('/challenge/' + value.toLowerCase() + '/' + subject + '?day=2027-01-01&ref=team_4');
        }
      }
    }
    expect(host.querySelector('form')?.getAttribute('action')).toBe('/readiness');
  } finally {
    await act(async () => root.unmount());
    history.replaceState(null, '', oldUrl);
  }
});
