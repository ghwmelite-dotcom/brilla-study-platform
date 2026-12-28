// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import Studio from './Studio';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const assignments = [
  { id: 'n', name: 'Physics', duty: 'admin' },
  { id: 'w', name: 'Physics', duty: 'admin' },
];
const catalogue = [
  { id: 'w', exam_type_name: 'WASSCE', questionCount: 1024, topicCount: 1 },
  { id: 'n', exam_type_name: 'NSMQ', questionCount: 0, topicCount: 0 },
  { id: 'other', exam_type_name: 'BECE', questionCount: 11, topicCount: 2 },
];

async function mount(rows = catalogue) {
  vi.clearAllMocks();
  vi.mocked(api.get).mockImplementation(async (url) => ({
    success: true,
    data:
      url === '/studio'
        ? assignments
        : url === '/subjects'
          ? rows
          : {
              queue: [],
              topics: [],
              staff: [{ id: 'x', name: 'Tutor', duty: 'reviewer' }],
            },
  }));
  const host = document.createElement('div');
  const root = createRoot(host);
  await act(async () => root.render(<Studio />));
  return { host, close: () => act(() => root.unmount()) };
}

it('groups only authorized IDs, filters without changing scope, and confirms the selected role and programme', async () => {
  const { host, close } = await mount();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  try {
    const select = host.querySelector('select')!;
    expect(
      Array.from(select.querySelectorAll('optgroup'), (g) => g.label),
    ).toEqual(['NSMQ', 'WASSCE']);
    expect(host.textContent).toContain('0 questions · 0 topics');
    const search = host.querySelector<HTMLInputElement>('input[type=search]')!;
    function filter(value: string) {
      act(() => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value',
        )!.set!.call(search, value);
        search.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    filter('nothing');
    expect(select.disabled).toBe(true);
    filter('waSS phy');
    expect(host.textContent).toContain('Active: Physics — NSMQ');
    expect(select.value).toBe('');
    expect(api.get).not.toHaveBeenCalledWith('/studio/w/desk');
    await act(async () => {
      select.value = 'w';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Active: Physics — WASSCE');
    expect(host.textContent).toContain('1,024 questions · 1 topic');
    const form = host.querySelector('form')!;
    form.querySelector('input')!.value = 'qa@example.invalid';
    const submit = () =>
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    submit();
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining(
        'Subject Specialist to qa@example.invalid for Physics — WASSCE',
      ),
    );
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent === 'Revoke')!
      .click();
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining(
        'Academic Reviewer for Tutor in Physics — WASSCE',
      ),
    );
    expect(api.post).not.toHaveBeenCalled();
    confirm.mockReturnValueOnce(true);
    vi.mocked(api.post).mockResolvedValue({ success: true, data: {} });
    await act(async () => {
      submit();
    });
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/studio/w/assign', {
      email: 'qa@example.invalid',
      duty: 'specialist',
    });
  } finally {
    confirm.mockRestore();
    close();
  }
});

it('does not offer ambiguous assignments if programme metadata is missing', async () => {
  const { host, close } = await mount([]);
  expect(host.querySelector('[role=alert]')?.textContent).toContain(
    'Cannot verify',
  );
  expect(host.querySelector('form')).toBeNull();
  close();
});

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
          : url === '/subjects'
            ? [
                {
                  id: 'math',
                  exam_type_name: 'BECE',
                  questionCount: 2,
                  topicCount: 1,
                },
              ]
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
