// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { PlanSelectionStep } from './PlanSelectionStep';
import { registrationSearch } from '@/growth/registrationIntent';

it('preserves only the referral and supported student plan, never a checkout or return URL', () => {
  expect(registrationSearch('?plan=tier_student_yearly&ref=A%2BB&returnTo=https://elsewhere.invalid'))
    .toBe('/?register=true&ref=A%2BB&plan=tier_student_yearly');
  expect(registrationSearch('?plan=tier_teacher_yearly&trial=true')).toBe('/?register=true');
});

it.each([
  ['student', 'tier_student_monthly', 'Yearly', 'tier_student_yearly'],
  ['student', 'tier_student_yearly', 'Monthly', 'tier_student_monthly'],
  ['student', 'tier_free', 'Yearly', 'tier_free'],
  ['teacher', 'tier_teacher_monthly', 'Yearly', 'tier_teacher_yearly'],
] as const)('aligns %s %s with %s', async (role, initial, choice, expected) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.history.replaceState(null,'','/?plan=tier_student_yearly');
  const host = document.createElement('div');
  const root = createRoot(host);
  const confirm = vi.fn();
  function Test() {
    const [selected, set] = useState<string | null>(null);
    return <PlanSelectionStep role={role} selectedTierId={selected} onSelectTier={set}
      onBack={vi.fn()} onContinue={() => confirm(selected)} />;
  }
  const button = (text:string) => Array.from(host.querySelectorAll('button')).find(b=>b.textContent?.trim().startsWith(text))!;
  try {
    await act(async()=>root.render(<Test/>));
    expect(button('Continue').disabled).toBe(true);
    expect(button(role==='student'?'Yearly':'Monthly').getAttribute('aria-pressed')).toBe('true');
    await act(async()=>button(initial.endsWith('yearly')?'Yearly':'Monthly').click());
    await act(async()=>host.querySelectorAll('button')[initial==='tier_free'?2:3].click());
    await act(async()=>button(choice).click());
    expect(confirm).not.toHaveBeenCalled();
    await act(async()=>button('Continue').click());
    expect(confirm).toHaveBeenCalledWith(expected);
  } finally {
    await act(async()=>root.unmount());
    window.history.replaceState(null,'','/');
    vi.unstubAllGlobals();
  }
});
