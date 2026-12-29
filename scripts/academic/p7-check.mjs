// Decode the reviewed offline package as data only. Never execute release SQL.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const tables = new Map();
for (const line of readFileSync(process.argv[2], 'utf8').split(/\r?\n/)) {
  const match = line.match(/^INSERT INTO p619_(subjects|topics|questions|routes|delta) SELECT .*FROM json_each\(CAST\(X'([\da-f]+)' AS TEXT\)\);$/i);
  if (!match) continue;
  const [,table,hex] = match;
  if (!tables.has(table)) tables.set(table,new Map());
  const records = tables.get(table);
  for (const row of JSON.parse(Buffer.from(hex,'hex').toString())) {
    assert(!records.has(row[0]));
    records.set(row[0],row);
  }
}
const subjects=tables.get('subjects'), topics=tables.get('topics'), questions=tables.get('questions');
for(const [id,row] of tables.get('routes')) topics.set(id,row);
for(const [id,[,subject,topic,exam,type,prompt,options,key,explanation]] of tables.get('delta'))
  questions.set(id,[id,topic,subject,exam,null,null,prompt,type,null,options,key,explanation]);
const active=[...subjects.values()].filter(row=>row[11]===1);
export {active,questions};
const covered=new Set(), objective=new Set(), stems=new Set();
let linked=0, invalid=0, missingExplanation=0;
for(const [,topic,subject,,, ,prompt,type,,options,key,explanation] of questions.values()){
  if(!topic) continue;
  assert.equal(topics.get(topic)?.[1],subject);
  assert.equal(subjects.get(subject)?.[11],1);
  assert(prompt?.trim() && key?.trim());
  linked++;
  covered.add(subject);
  stems.add(JSON.stringify([subject,prompt.trim().toLowerCase()]));
  if(!explanation?.trim()) missingExplanation++;
  if(type==='multiple_choice'){
    const values=JSON.parse(options)?.map(v=>String(v.text??v).trim().toLowerCase())??[];
    const answer=key.trim().toLowerCase();
    if(values.length<2 || !(values.includes(answer)||(/^[a-z]$/.test(answer)&&answer.charCodeAt(0)-97<values.length))) invalid++;
    else objective.add(subject);
  } else if(type==='true_false' && /^(true|false)$/i.test(key.trim())) objective.add(subject);
}
console.log({active:active.length,topics:topics.size,questions:questions.size,linked,covered:covered.size,objectiveSubjects:objective.size,stems:stems.size,invalid,missingExplanation});
assert.deepEqual([active.length,topics.size,questions.size,linked,covered.size],[69,613,10442,10368,69]);
