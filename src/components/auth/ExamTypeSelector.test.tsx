// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ExamTypeSelector } from './ExamTypeSelector';

it('exposes exam selection and primary choice as separate native buttons', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const change = vi.fn();
  const exams = ['exam_wassce', 'exam_nsmq'];
  try {
    act(() => root.render(<ExamTypeSelector schoolLevel="shs" selectedExamTypes={exams}
      primaryExamType={exams[0]} onChange={change} />));
    const select = container.querySelector<HTMLButtonElement>('button[aria-label^="Select NSMQ"]')!;
    const primary = container.querySelector<HTMLButtonElement>('button[aria-label="Primary exam: NSMQ"]')!;
    expect(select.getAttribute('aria-pressed')).toBe('true');
    expect(primary.getAttribute('aria-pressed')).toBe('false');
    primary.click();
    expect(change).toHaveBeenCalledExactlyOnceWith(exams, exams[1]);
    select.click();
    expect(change).toHaveBeenLastCalledWith([exams[0]], exams[0]);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
