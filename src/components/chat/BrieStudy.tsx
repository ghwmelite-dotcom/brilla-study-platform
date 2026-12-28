import { useState } from 'react';
import { chatRequest } from '@/stores/chatStore';
type Help = { text: string; source: string; link?: string; books: { id: string; title: string }[] };
const choices = {
  explain: 'Explain',
  simplify: 'Simplify',
  quiz: 'Quiz me',
  challenge: 'Challenge',
  reading: 'Find reading',
  summary: 'Verified replies',
};
export function BrieStudy({ room }: { room: string }) {
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [help, show] = useState<Help>();
  const [error, fail] = useState('');
  async function ask(mode: string) {
    setBusy(true);
    fail('');
    show(undefined);
    try {
      show(await chatRequest<Help>('/rooms/' + room + '/brie', 'POST', { mode, topic }));
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Study help unavailable.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="border-b px-4 py-2 max-h-64 overflow-auto shrink-0 bg-emerald-50 text-emerald-950 text-sm">
      <summary className="cursor-pointer py-2 font-semibold">Ask Counselor Brie</summary>
      <p className="mb-2">Only you see this study guide. Your chat stays out of the AI prompt.</p>
      <input
        aria-label="Study topic"
        className="w-full rounded-lg p-2"
        placeholder="Topic name (optional)"
        maxLength={80}
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
      />
      <div className="flex flex-wrap gap-2 my-2">
        {Object.entries(choices).map(([mode, label]) => (
          <button
            key={mode}
            disabled={busy}
            onClick={() => ask(mode)}
            className="underline min-h-11 px-1"
          >
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {busy ? 'Looking up study material…' : error}
        {help && (
          <>
            <strong>{help.source}</strong>
            <p className="whitespace-pre-line">{help.text}</p>
            {help.link && (
              <a href={help.link} className="block py-2 underline">
                Open practice
              </a>
            )}
            {help.books.map((b) => (
              <a
                key={b.id}
                className="block py-2 underline"
                href={'/library/' + encodeURIComponent(b.id)}
              >
                {b.title}
              </a>
            ))}
          </>
        )}
      </div>
    </details>
  );
}
