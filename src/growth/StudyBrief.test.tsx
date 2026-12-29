// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { StudyBrief, drillPath, useStudyPulse } from './StudyBrief';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api: {get} }));
vi.mock('./Preview', () => ({StudyPreview: () => null}));
const week = {correct: 3, attempts: 5, days: 2};
const pulse = {week, previous: {...week, correct: 2}, subjects: [], recommendation: null};

it('ignores responses for an old account or exam', async () => {
  let resolve!: (result: unknown) => void;
  get.mockReturnValueOnce(new Promise(done => { resolve = done; }))
    .mockResolvedValueOnce({success:true, data:pulse});
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));
  let result: unknown;
  function Probe({id,exam}:{id:string;exam:string}) {
    result = useStudyPulse(id,exam);
    return null;
  }
  await act(async () => root.render(<Probe id="one" exam="wassce"/>));
  await act(async () => root.render(<Probe id="two" exam="bece"/>));
  await act(async () => resolve({success:true, data:{...pulse, week:{...week, correct:0}}}));
  expect(result).toEqual(pulse);
  get.mockRejectedValueOnce(new Error('offline'));
  await act(async () => root.render(<Probe id="two" exam="wassce"/>));
  expect(result).toBeUndefined();
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it('compares accuracy and withholds thin subject scores', () => {
  const html = renderToStaticMarkup(<StudyBrief pulse={{...pulse,subjects:[{subject:'Ga',subjectId:'g',attempts:2,correct:2,readiness:'building',mastery:null}]}} exam="WASSCE"/>);
  expect(html).toContain('up 20 percentage points');
  expect(html).toContain('2/5 questions');
  expect(html).not.toContain('100%');
});

it('scopes a drill to the available topic, level and count', () => {
  const path = drillPath({subject:'Ga',subjectId:'g',topic:'A',topicId:'a&b',dueInDays:0,difficulty:'medium',count:2});
  expect(path).toBe('/exam/practice?mode=drill&subject=g&topic=a%26b&count=2&difficulty=medium');
});
