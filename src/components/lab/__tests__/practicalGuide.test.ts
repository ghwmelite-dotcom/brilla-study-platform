import { expect, it } from 'vitest';
import { getExperimentBySlug } from '@/data/experiments';
import { practicals } from '../../../../shared/practicals';
it('links every worked example to a real practical with a valid answer',()=>{
  const examples=practicals.flatMap(s=>s.examples);
  expect(new Set(examples.map(e=>e[0])).size).toBe(20);
  for(const [slug,,question,options,answer,why,task] of examples){
    expect(getExperimentBySlug(slug)?.slug).toBe(slug);
    expect(options[answer]).toBeTruthy();
    expect(question).toContain('?');
    expect(why.length).toBeGreaterThan(20);
    expect(task.length).toBeGreaterThan(20);
  }
});
