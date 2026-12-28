import assert from 'node:assert/strict';
import { api } from './p151-session.mjs';
const edit = 'studio/s/edit';
async function prepare(kind, item, extra = {}) {
  const payload = {
    kind,
    title: 'QA ' + kind,
    year: 2026,
    source: 'Original QA',
    minutes: 30,
    items: [item],
  };
  const { doc } = await api('specialist', edit, {
    action: 'save',
    revision: 0,
    payload,
    ...extra,
  });
  for (const [who, action, revision] of [
    ['specialist', 'submit', 1],
    ['reviewer', 'endorse', 2],
    ['director', 'approve', 3],
  ]) {
    await api(who, edit, { doc, action, revision, note: 'QA editorial check' });
  }
  return doc;
}
const publish = (doc) =>
  api('director', edit, {
    doc,
    action: 'publish',
    revision: 4,
    note: 'QA approved',
  });
const item = {
  topic: 'topic',
  prompt: 'Two plus two?',
  options: ['One', 'Two', 'Three', 'Four'],
  answer: 'D',
  explanation: 'Counting two more from two gives four.',
  difficulty: 'medium',
  marks: 1,
};
const essay = {
  ...item,
  prompt: 'Explain why four is even.',
  options: [],
  answer: 'Four is twice the integer two.',
  explanation: 'An even number is divisible by two.',
  marks: 5,
};
const e = await prepare('essay', essay);
const lookup = async () =>
  (await api('student', 'essays/catalogue')).find(
    (row) => row.questionId === e + '_1',
  );
assert.equal(await lookup(), undefined);
await publish(e);
const row = await lookup();
assert.equal(row.questionText, essay.prompt);
assert.equal(row.modelAnswer, essay.answer);
assert.equal(row.marks, 5);
console.log('PASS essay publication');
const q = await prepare('question', item);
await publish(q);
const correct = q + '_1';
const changed = {
  ...item,
  prompt: 'One plus two?',
  answer: 'C',
  explanation: 'Counting two more from one gives three.',
};
const c = await prepare('question', changed, { correct, baseline: item });
const student = async () => await api('student', 'questions/' + correct);
assert.equal((await student()).question_text, item.prompt);
await publish(c);
const result = await student();
assert.equal(result.question_text, changed.prompt);
assert(!result.correct_answer && !result.explanation);
const rows = await api('reviewer', 'studio/s/bank?q=' + correct);
assert.equal(rows.length, 1);
assert.equal(rows[0].answer, changed.answer);
const history = await api('reviewer', 'studio/s/history?doc=' + c);
assert.equal(history.length, 5);
assert(
  history.every((event) => event.payload.original.item.answer === item.answer),
);
console.log('PASS correction, original snapshot and learner view');
