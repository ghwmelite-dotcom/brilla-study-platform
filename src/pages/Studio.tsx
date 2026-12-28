import { useEffect, useState } from 'react';
import { api, type ApiResponse } from '@/lib/api';
import {
  allowed,
  duties,
  kinds,
  transitions,
  type Action,
  type Assignment,
  type Desk,
  type Entry,
  type Item,
  type Manuscript,
} from '../../shared/studio';

const button =
  'min-h-12 rounded-lg px-4 py-2 bg-primary-700 text-white font-semibold disabled:opacity-50';
const minor =
  'min-h-12 px-3 border border-neutral-500 rounded-lg text-neutral-900 bg-white disabled:opacity-50';
const input =
  'block w-full min-h-12 p-3 mt-1 border border-neutral-500 rounded-lg bg-white text-neutral-900';
const titles = {
  admin: 'Administrator',
  director: 'Academic Director',
  reviewer: 'Academic Reviewer',
  specialist: 'Subject Specialist',
};
const verbs: Record<Action, string> = {
  save: 'Save draft',
  submit: 'Submit for review',
  return: 'Request changes',
  endorse: 'Endorse for approval',
  revise: 'Return to specialist',
  approve: 'Approve',
  publish: 'Publish to students',
};
const blank = (topic: string, essay = false): Item => ({
  topic,
  prompt: '',
  options: essay ? [] : ['', '', '', ''],
  answer: essay ? '' : 'A',
  explanation: '',
  difficulty: 'medium',
  marks: essay ? 10 : 1,
});
const start = (topic: string): Manuscript => ({
  kind: 'question',
  title: '',
  year: new Date().getUTCFullYear(),
  minutes: 45,
  source: '',
  items: [blank(topic)],
});
async function result<T>(req: Promise<ApiResponse<T>>) {
  const res = await req;
  if (!res.success || res.data === undefined)
    throw Error(res.error || 'Unable to load. Please retry.');
  return res.data;
}
interface BankRow extends Omit<Item, 'options'> {
  id: string;
  kind: string;
  options: string | null;
  paper: string | null;
  image: string | null;
}
function options(row: BankRow) {
  try {
    const list: unknown = JSON.parse(row.options || '[]');
    if (Array.isArray(list) && list.every((o) => typeof o === 'string'))
      return list.map((s: string, i) =>
        s.replace(new RegExp('^' + 'ABCD'[i] + '[.)]\\s+'), ''),
      );
  } catch {
    return [];
  }
  return [];
}

interface CatalogueRow {
  id: string;
  exam_type_name: string;
  questionCount: number;
  topicCount: number;
}
type StudioSubject = Assignment & { programme: string; inventory: string };

function subjectLabel(s: StudioSubject) {
  return s.name + ' — ' + s.programme;
}

function withCatalogue(assignments: Assignment[], rows: CatalogueRow[]) {
  const catalogue = new Map(rows.map((row) => [row.id, row]));
  return assignments.map((s) => {
    const row = catalogue.get(s.id);
    if (!row?.exam_type_name?.trim()) {
      throw Error(
        'Cannot verify the exam programme. Reload before assigning roles.',
      );
    }
    const count = (n: number, noun: string) =>
      Number.isSafeInteger(n) && n >= 0
        ? n.toLocaleString('en-GB') + ' ' + noun + (n === 1 ? '' : 's')
        : noun + ' count unavailable';
    return {
      ...s,
      programme: row.exam_type_name.trim(),
      inventory:
        count(row.questionCount, 'question') +
        ' · ' +
        count(row.topicCount, 'topic'),
    };
  });
}

export default function Studio() {
  const [subjects, setSubjects] = useState<StudioSubject[]>();
  const [filter, setFilter] = useState('');
  const [dirty, change] = useState(false);
  const [busy, lock] = useState(false);
  const [id, select] = useState('');
  const [error, fail] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([
      result(api.get<Assignment[]>('/studio')),
      result(api.get<CatalogueRow[]>('/subjects')),
    ])
      .then(([assignments, rows]) => {
        if (active) setSubjects(withCatalogue(assignments, rows));
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  const subject = subjects?.find((s) => s.id === id) ?? subjects?.[0];
  const words = filter.trim().toLowerCase().split(/\s+/);
  const matches = (subjects ?? []).filter((s) =>
    words.every((word) => subjectLabel(s).toLowerCase().includes(word)),
  );
  const groups = new Map<string, StudioSubject[]>();
  for (const s of matches) {
    if (!groups.has(s.programme)) groups.set(s.programme, []);
    groups.get(s.programme)?.push(s);
  }
  return (
    <main className="max-w-7xl mx-auto p-3 sm:p-6 bg-neutral-50 text-neutral-900">
      <h1 className="font-display text-2xl font-bold mb-4">
        Academic Management Studio
      </h1>
      {error ? (
        <p role="alert">{error}</p>
      ) : !subjects ? (
        <p>Loading assignments…</p>
      ) : !subject ? (
        <p>Ask your academic director for a subject assignment.</p>
      ) : (
        <>
          <section
            aria-label="Subject selection"
            className="mb-5 rounded-xl border border-neutral-200 bg-white p-4"
          >
            <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
              <label className="min-w-0 font-medium">
                Search subjects
                <input
                  type="search"
                  className={input}
                  placeholder="Subject or programme"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              </label>
              <label className="min-w-0 font-medium">
                Assigned subject
                <select
                  className={input}
                  disabled={busy || !matches.length}
                  value={matches.includes(subject) ? subject.id : ''}
                  onChange={(e) => {
                    if (
                      dirty &&
                      !window.confirm(
                        'Discard unsaved changes in ' +
                          subjectLabel(subject) +
                          '?',
                      )
                    )
                      return;
                    change(false);
                    select(e.target.value);
                    setFilter('');
                  }}
                >
                  {!matches.includes(subject) && (
                    <option value="" disabled>
                      {matches.length
                        ? 'Choose a matching subject'
                        : 'No matching subjects'}
                    </option>
                  )}
                  {[...groups]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([programme, items]) => (
                      <optgroup key={programme} label={programme}>
                        {items.map((s) => (
                          <option key={s.id} value={s.id}>
                            {subjectLabel(s)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                </select>
              </label>
            </div>
            <div aria-live="polite" className="mt-3 text-sm text-neutral-700">
              {filter && (
                <p>
                  {matches.length} of {subjects.length} subjects match. Select a
                  subject to switch.
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-3">
                <strong className="text-base text-primary-800">
                  Active: {subjectLabel(subject)}
                </strong>
                <span>{subject.inventory}</span>
                <span className="font-medium">{titles[subject.duty]}</span>
              </div>
            </div>
          </section>
          <Workspace
            key={subject.id}
            subject={subject}
            dirty={dirty}
            change={change}
            busy={busy}
            lock={lock}
          />
        </>
      )}
    </main>
  );
}

function Workspace({
  subject,
  dirty,
  change,
  busy,
  lock,
}: {
  subject: StudioSubject;
  dirty: boolean;
  change: (value: boolean) => void;
  busy: boolean;
  lock: (value: boolean) => void;
}) {
  const url = '/studio/' + encodeURIComponent(subject.id) + '/';
  const duty = subject.duty;
  const [desk, setDesk] = useState<Desk>();
  const [history, setHistory] = useState<Entry[]>([]);
  const [draft, setDraft] = useState<Manuscript>();
  const [original, correct] = useState<{ id: string; item: Item }>();
  const [note, setNote] = useState('');
  const [message, say] = useState('');
  const [bank, setBank] = useState<BankRow[]>([]);
  const [offset, page] = useState(0);
  const [query, search] = useState('');
  const [searched, mark] = useState(false);
  const current = history[0];
  const edit =
    duty === 'specialist' &&
    (!current || allowed(duty, current.stage, current.mine, 'save'));
  const refresh = () => result(api.get<Desk>(url + 'desk')).then(setDesk);
  useEffect(() => {
    refresh().catch((e) => say(e.message));
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  async function run(fn: () => Promise<void>) {
    lock(true);
    say('');
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : 'Please retry.');
    } finally {
      lock(false);
    }
  }
  function reset(p: Manuscript, rows: Entry[] = [], id?: string) {
    setDraft(p);
    setHistory(rows);
    correct(id ? { id, item: p.items[0] } : undefined);
    setNote('');
    change(false);
  }
  async function load(doc: string) {
    const rows = await result(
      api.get<Entry[]>(url + 'history?doc=' + encodeURIComponent(doc)),
    );
    if (!rows.length) throw Error('Document no longer available.');
    reset(rows[0].payload, rows);
  }
  function find(n: number) {
    void run(async () => {
      setBank(
        await result(
          api.get<BankRow[]>(
            url + 'bank?q=' + encodeURIComponent(query) + '&offset=' + n,
          ),
        ),
      );
      page(n);
      mark(true);
    });
  }
  function act(action: Action) {
    if (
      action === 'publish' &&
      !window.confirm('Publish this approved version to the student catalogue?')
    )
      return;
    void run(async () => {
      const saved = await result(
        api.post<{ doc: string; stage: string }>(url + 'edit', {
          action,
          doc: current?.doc,
          revision: current?.revision ?? 0,
          note,
          ...(action === 'save'
            ? {
                payload: draft,
                correct: original?.id,
                baseline: original?.item,
              }
            : {}),
        }),
      );
      await load(saved.doc);
      await refresh();
      say('Recorded: ' + saved.stage + '.');
    });
  }
  function assign(body: object) {
    void run(async () => {
      await result(api.post(url + 'assign', body));
      await refresh();
      say('Assignment updated.');
    });
  }
  function leave() {
    return !dirty || window.confirm('Discard unsaved changes?');
  }
  return (
    <>
      <p role="status" className="my-3 text-primary-700 font-semibold">
        {busy ? 'Working…' : message}
      </p>
      {!desk ? (
        <p>Waiting for subject data…</p>
      ) : (
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          {(duty === 'director' || duty === 'admin') && (
            <details className="bg-white p-4 rounded-xl">
              <summary className="cursor-pointer font-semibold py-3">
                Subject team ({desk.staff.length})
              </summary>
              <form
                className="flex flex-wrap gap-2 items-end"
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  const email = String(data.get('email')).trim();
                  const role = duties.find((d) => d === data.get('duty'));
                  if (
                    role &&
                    window.confirm(
                      'Assign ' +
                        titles[role] +
                        ' to ' +
                        email +
                        ' for ' +
                        subjectLabel(subject) +
                        '? This replaces any existing role for this subject.',
                    )
                  )
                    assign({ email, duty: role });
                }}
              >
                <label>
                  Verified teacher email
                  <input className={input} type="email" name="email" required />
                </label>
                <label>
                  Role
                  <select className={input} name="duty">
                    {duties
                      .filter((d) => d !== 'director' || duty === 'admin')
                      .map((d) => (
                        <option key={d} value={d}>
                          {titles[d]}
                        </option>
                      ))}
                  </select>
                </label>
                <button className={button}>Assign or replace role</button>
              </form>
              {desk.staff.map((s) => (
                <div
                  className="py-2 border-b flex justify-between items-center gap-2"
                  key={s.id}
                >
                  {s.name} · {titles[s.duty]}
                  {(duty === 'admin' || s.duty !== 'director') && (
                    <button
                      className={minor}
                      onClick={() =>
                        window.confirm(
                          'Revoke ' +
                            titles[s.duty] +
                            ' for ' +
                            s.name +
                            ' in ' +
                            subjectLabel(subject) +
                            '?',
                        ) && assign({ staff: s.id, duty: 'revoked' })
                      }
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </details>
          )}
          <details className="p-4 bg-white rounded-xl">
            <summary className="cursor-pointer font-semibold py-3">
              Inspect question bank
            </summary>
            <form
              className="flex gap-2 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                find(0);
              }}
            >
              <label className="flex-1">
                Question text or ID
                <input
                  className={input}
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    mark(false);
                    setBank([]);
                  }}
                />
              </label>
              <button className={button}>Search</button>
            </form>
            {searched && !bank.length && <p>No questions on this page.</p>}
            {bank.map((row) => {
              const list = options(row);
              return (
                <details key={row.id} className="border-b py-3 break-words">
                  <summary className="cursor-pointer">{row.prompt}</summary>
                  <ol className="list-[upper-alpha] pl-6">
                    {list.map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ol>
                  <p>
                    Key: {row.answer} · {row.explanation}
                  </p>
                  {duty === 'specialist' &&
                    !row.paper &&
                    !row.image &&
                    row.kind === 'multiple_choice' &&
                    list.length === 4 && (
                      <button
                        className={minor}
                        onClick={() => {
                          if (leave())
                            reset(
                              {
                                ...start(row.topic),
                                title:
                                  'Correction: ' + row.prompt.slice(0, 160),
                                items: [
                                  {
                                    topic: row.topic || '',
                                    prompt: row.prompt,
                                    options: list,
                                    answer: row.answer,
                                    marks: row.marks || 1,
                                    difficulty: row.difficulty,
                                    explanation: row.explanation || '',
                                  },
                                ],
                              },
                              [],
                              row.id,
                            );
                        }}
                      >
                        Draft correction
                      </button>
                    )}
                </details>
              );
            })}
            {searched && (
              <div className="flex gap-3 mt-2">
                <button
                  className={minor}
                  disabled={!offset}
                  onClick={() => find(offset - 20)}
                >
                  Previous
                </button>
                <button
                  className={minor}
                  disabled={bank.length < 20}
                  onClick={() => find(offset + 20)}
                >
                  Next
                </button>
              </div>
            )}
          </details>
          <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <aside className="min-w-0">
              {duty === 'specialist' && (
                <button
                  className={button + ' w-full'}
                  onClick={() => {
                    if (leave()) reset(start(desk.topics[0]?.id || ''));
                  }}
                >
                  New manuscript
                </button>
              )}
              <h2 className="font-semibold my-3">
                Editorial queue ({desk.queue.length})
              </h2>
              <div className="max-h-72 lg:max-h-[70vh] overflow-auto">
                {desk.queue.map((row) => (
                  <button
                    key={row.doc}
                    className={
                      'p-3 block w-full text-left border-b break-words ' +
                      (current?.doc === row.doc ? 'bg-primary-50' : 'bg-white')
                    }
                    onClick={() => {
                      if (leave()) void run(() => load(row.doc));
                    }}
                  >
                    {row.title}
                    <span className="block text-sm text-primary-700">
                      v{row.revision} · {row.stage}
                    </span>
                  </button>
                ))}
              </div>
            </aside>
            {!draft ? (
              <p className="p-5">
                Select a manuscript to inspect its questions and review history.
              </p>
            ) : (
              <article className="bg-white rounded-xl p-4 sm:p-6 space-y-4 min-w-0">
                <h2 className="font-display text-xl font-semibold">
                  {current
                    ? 'Version ' + current.revision + ' · ' + current.stage
                    : 'New draft'}
                  {dirty ? ' · Unsaved' : ''}
                </h2>
                {(original || draft.original) && (
                  <p>
                    Correction to {original?.id || draft.original?.id}.
                    Publication replaces this bank entry.
                  </p>
                )}
                {draft.original && (
                  <details>
                    <summary>Original question and solution</summary>
                    <p>{draft.original.item.prompt}</p>
                    <p>{draft.original.item.options.join(' / ')}</p>
                    <p>
                      {draft.original.item.answer} ·{' '}
                      {draft.original.item.explanation}
                    </p>
                  </details>
                )}
                <Editor
                  value={draft}
                  topics={desk.topics}
                  locked={!edit}
                  correction={!!original || !!draft.original}
                  update={(v) => {
                    setDraft(v);
                    change(true);
                  }}
                />
                {duty !== 'admin' && current?.stage !== 'published' && (
                  <>
                    {duty !== 'specialist' && (
                      <label className="block">
                        Review note · accuracy, curriculum, difficulty, marks
                        and rights
                        <textarea
                          maxLength={1200}
                          className={input}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                        />
                      </label>
                    )}
                    <div className="flex flex-wrap gap-3">
                      {(Object.keys(transitions) as Action[])
                        .filter((a) =>
                          current
                            ? allowed(duty, current.stage, current.mine, a)
                            : a === 'save' && edit,
                        )
                        .map((a) => (
                          <button
                            key={a}
                            className={
                              a === 'return' || a === 'revise' ? minor : button
                            }
                            disabled={
                              (a === 'submit' && dirty) ||
                              ([
                                'approve',
                                'endorse',
                                'return',
                                'revise',
                              ].includes(a) &&
                                !note.trim())
                            }
                            onClick={() => act(a)}
                          >
                            {verbs[a]}
                          </button>
                        ))}
                    </div>
                  </>
                )}
                {history.length > 0 && (
                  <section>
                    <h3 className="font-semibold">Version history</h3>
                    {history.map((entry) => (
                      <details key={entry.revision} className="border-t py-3">
                        <summary className="cursor-pointer">
                          v{entry.revision} · {entry.stage} · {entry.actor} ·{' '}
                          {entry.at} UTC
                        </summary>
                        <p className="my-2 whitespace-pre-wrap break-words">
                          {entry.note}
                        </p>
                        <p>
                          {entry.payload.title} · {entry.payload.source}
                        </p>
                        {entry.payload.items.map((q, i) => (
                          <div key={i} className="py-2 break-words">
                            <strong>
                              {i + 1}. {q.prompt}
                            </strong>
                            <p>{q.options.join(' / ')}</p>
                            <p>
                              {q.answer} · {q.explanation}
                            </p>
                          </div>
                        ))}
                      </details>
                    ))}
                  </section>
                )}
                {message && <p>{message}</p>}
              </article>
            )}
          </div>
        </fieldset>
      )}
    </>
  );
}

function Editor({
  value: p,
  topics,
  locked,
  correction,
  update,
}: {
  value: Manuscript;
  topics: Desk['topics'];
  locked: boolean;
  correction: boolean;
  update: (p: Manuscript) => void;
}) {
  const paper = p.kind === 'mock' || p.kind === 'past paper';
  const essay = p.kind === 'essay';
  const set = (i: number, delta: Partial<Item>) =>
    update({
      ...p,
      items: p.items.map((q, n) => (i === n ? { ...q, ...delta } : q)),
    });
  return (
    <fieldset disabled={locked} className="space-y-4 min-w-0">
      <label className="block">
        Manuscript type
        <select
          className={input}
          disabled={correction}
          value={p.kind}
          onChange={(e) => {
            const kind = e.target.value as Manuscript['kind'];
            if (
              p.items.some(
                (q) =>
                  q.prompt || q.answer.length > 1 || q.options.some(Boolean),
              ) &&
              !window.confirm('Changing type resets questions. Continue?')
            )
              return;
            update({
              ...p,
              kind,
              items: [blank(topics[0]?.id || '', kind === 'essay')],
            });
          }}
        >
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label className="block">
        Title
        <input
          className={input}
          maxLength={200}
          value={p.title}
          onChange={(e) => update({ ...p, title: e.target.value })}
        />
      </label>
      <label className="block">
        Source and permission reference
        <input
          className={input}
          maxLength={500}
          value={p.source}
          onChange={(e) => update({ ...p, source: e.target.value })}
        />
      </label>
      {paper && (
        <div className="grid grid-cols-2 gap-3">
          <label>
            Year
            <input
              className={input}
              type="number"
              value={p.year}
              onChange={(e) => update({ ...p, year: Number(e.target.value) })}
            />
          </label>
          <label>
            Minutes
            <input
              className={input}
              type="number"
              value={p.minutes}
              onChange={(e) =>
                update({ ...p, minutes: Number(e.target.value) })
              }
            />
          </label>
        </div>
      )}
      {p.items.map((q, i) => (
        <section
          key={i}
          className="border-l-4 border-primary-500 pl-3 space-y-3"
        >
          <h3 className="font-semibold">Question {i + 1}</h3>
          <label className="block">
            Curriculum topic
            <select
              className={input}
              value={q.topic}
              onChange={(e) => set(i, { topic: e.target.value })}
            >
              <option value="">Choose a topic</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Prompt
            <textarea
              className={input}
              value={q.prompt}
              onChange={(e) => set(i, { prompt: e.target.value })}
            />
          </label>
          {q.options.map((o, j) => (
            <label key={j} className="block">
              Option {'ABCD'[j]}
              <input
                className={input}
                value={o}
                onChange={(e) =>
                  set(i, {
                    options: q.options.map((v, k) =>
                      j === k ? e.target.value : v,
                    ),
                  })
                }
              />
            </label>
          ))}
          {essay ? (
            <label className="block">
              Model answer
              <textarea
                className={input}
                rows={6}
                value={q.answer}
                onChange={(e) => set(i, { answer: e.target.value })}
              />
            </label>
          ) : (
            <label className="block">
              Correct option
              <select
                className={input}
                value={q.answer}
                onChange={(e) => set(i, { answer: e.target.value })}
              >
                {['A', 'B', 'C', 'D'].map((letter) => (
                  <option key={letter}>{letter}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            {essay ? 'Marking guide' : 'Worked solution'}
            <textarea
              className={input}
              rows={4}
              value={q.explanation}
              onChange={(e) => set(i, { explanation: e.target.value })}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Difficulty
              <select
                className={input}
                value={q.difficulty}
                onChange={(e) =>
                  set(i, { difficulty: e.target.value as Item['difficulty'] })
                }
              >
                {['easy', 'medium', 'hard', 'expert'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Marks
              <input
                className={input}
                type="number"
                min={1}
                max={100}
                value={q.marks}
                onChange={(e) => set(i, { marks: Number(e.target.value) })}
              />
            </label>
          </div>
          {!locked && p.items.length > 1 && (
            <button
              className={minor}
              onClick={() =>
                update({ ...p, items: p.items.filter((_, n) => i !== n) })
              }
            >
              Remove question {i + 1}
            </button>
          )}
        </section>
      ))}
      {!locked && paper && p.items.length < 80 && (
        <button
          className={minor}
          onClick={() =>
            update({ ...p, items: [...p.items, blank(topics[0]?.id || '')] })
          }
        >
          Add question
        </button>
      )}
    </fieldset>
  );
}
