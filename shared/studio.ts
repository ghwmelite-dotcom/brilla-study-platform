export const duties = ['specialist', 'reviewer', 'director'] as const;
export type Duty = (typeof duties)[number];
export const kinds = ['question', 'essay', 'mock', 'past paper'] as const;
export interface Item {
  topic: string;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  marks: number;
}
export interface Manuscript {
  kind: (typeof kinds)[number];
  title: string;
  source: string;
  year: number;
  minutes: number;
  items: Item[];
  // A server-captured original for optimistic, standalone question corrections.
  original?: { id: string; item: Item };
}
export interface Entry {
  doc: string;
  revision: number;
  stage:
    | 'draft'
    | 'submitted'
    | 'returned'
    | 'reviewed'
    | 'approved'
    | 'published';
  note: string;
  at: string;
  payload: Manuscript;
  mine: boolean;
  actor: string;
}
export interface Assignment {
  id: string;
  name: string;
  duty: Duty | 'admin';
}
export interface Desk {
  topics: { id: string; name: string }[];
  staff: { id: string; name: string; duty: Duty }[];
  queue: (Pick<Entry, 'doc' | 'stage' | 'revision' | 'mine'> & {
    title: string;
  })[];
}
export const transitions = {
  save: { duty: 'specialist', from: ['draft', 'returned'], to: 'draft' },
  submit: { duty: 'specialist', from: ['draft'], to: 'submitted' },
  return: { duty: 'reviewer', from: ['submitted'], to: 'returned' },
  endorse: { duty: 'reviewer', from: ['submitted'], to: 'reviewed' },
  revise: { duty: 'director', from: ['reviewed', 'approved'], to: 'returned' },
  approve: { duty: 'director', from: ['reviewed'], to: 'approved' },
  publish: { duty: 'director', from: ['approved'], to: 'published' },
} as const;
export type Action = keyof typeof transitions;
export function allowed(
  duty: string,
  stage: string,
  mine: boolean,
  action: Action,
) {
  const rule = transitions[action];
  return (
    rule.duty === duty &&
    mine === (duty === 'specialist') &&
    rule.from.some((s) => s === stage)
  );
}
