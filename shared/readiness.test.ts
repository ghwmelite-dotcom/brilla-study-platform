import {it,expect} from 'vitest';
import {grade,questions,exams,subjectsFor} from './readiness';
it('grades every track and rejects malformed attempts',()=>{
  expect(grade({exam:'NSMQ',subject:'English Language',answers:Array(10).fill(1)})).toBeNull();
  for(const exam of exams)for(const subject of subjectsFor(exam)){
    const items=questions(exam,subject);
    expect(items).toHaveLength(10);
    expect(new Set(items.map(q=>q.topic)).size).toBe(5);
    expect(new Set(items.map(q=>q.prompt)).size).toBe(10);
    for(const item of items)expect(new Set(item.options).size).toBe(4);
    const answers=items.map(q=>q.key);
    expect(grade({exam,subject,answers})?.total).toBe(10);
    answers[8]=(answers[8]+1)%4;
    expect(grade({exam,subject,answers})?.topics[0]).toEqual({name:items[8].topic,score:1});
    answers[0]=4;
    expect(grade({exam,subject,answers})).toBeNull();
    expect(grade({exam,subject,answers:[]})).toBeNull();
  }
});
