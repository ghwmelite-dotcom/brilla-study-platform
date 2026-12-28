// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import Studio from './Studio';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it.each(['specialist', 'reviewer', 'director', 'admin'])(
  'shows the correct controls for %s',
  async (duty) => {
    const host = document.createElement('div');
    const root = createRoot(host);
    const stage =
      duty === 'specialist'
        ? 'draft'
        : duty === 'reviewer'
          ? 'submitted'
          : 'reviewed';
    const entry = {
      doc: 'paper',
      revision: 3,
      stage,
      mine: duty === 'specialist',
      title: 'Number skills',
      payload: {
        title: 'Number skills',
        kind: 'mock',
        year: 2025,
        source: 'Original',
        minutes: 40,
        items: [
          {
            topic: 't',
            prompt: 'Sum',
            options: ['1', '2', '3', '4'],
            answer: 'B',
            difficulty: 'easy',
            marks: 1,
            explanation: 'Reason',
          },
        ],
      },
    };
    vi.mocked(api.get).mockImplementation(async (url) => ({
      success: true,
      data:
        url === '/studio'
          ? [{ id: 'math', name: 'Maths', duty }]
          : url.endsWith('/desk')
            ? {
                queue: [entry],
                topics: [{ id: 't', name: 'Numbers' }],
                staff: [],
              }
            : [entry],
    }));
    await act(async () => root.render(<Studio />));
    const click = async (label: string) =>
      act(async () => {
        Array.from(host.querySelectorAll('button'))
          .find((b) => b.textContent?.includes(label))!
          .click();
      });
    await click('Number skills');
    expect(host.textContent?.includes('Subject team')).toBe(
      ['admin', 'director'].includes(duty),
    );
    expect(host.textContent?.includes('Approve')).toBe(duty === 'director');
    expect(host.textContent?.includes('Endorse')).toBe(duty === 'reviewer');
    expect(host.textContent?.includes('Save draft')).toBe(
      duty === 'specialist',
    );
    expect(host.textContent).not.toContain('Publish to students');
    expect(
      host.querySelector('article fieldset')?.hasAttribute('disabled'),
    ).toBe(duty !== 'specialist');
    if (duty === 'specialist') {
      await click('Add question');
      expect(host.textContent).toContain('Question 2');
      expect(
        Array.from(host.querySelectorAll('button')).find(
          (b) => b.textContent === 'Submit for review',
        )?.disabled,
      ).toBe(true);
      vi.mocked(api.post).mockResolvedValue({
        success: true,
        data: { doc: 'paper', stage: 'draft' },
      });
      await click('Save draft');
      expect(api.post).toHaveBeenCalledWith(
        '/studio/math/edit',
        expect.objectContaining({ doc: 'paper', revision: 3, action: 'save' }),
      );
    }
    act(() => root.unmount());
  },
);
