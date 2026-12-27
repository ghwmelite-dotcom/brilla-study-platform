import { describe, expect, it } from 'vitest';
import { practiceDraw } from '../practice-draw';

describe('practice draw', () => {
  it('ranks only eligible rows, within subject, before sampling', () => {
    const scoped = 'SELECT q.* FROM questions q WHERE q.topic_id = ?';
    const sql = practiceDraw(scoped);
    expect(sql).toContain('eligible AS (' + scoped + ')');
    expect(sql).toContain('PARTITION BY subject_id, lower(trim(question_text))');
    expect(sql).toContain('WHERE ranked.position = 1 ORDER BY RANDOM() LIMIT ?');
    expect(sql).toContain('SELECT chosen.*');
  });
});
