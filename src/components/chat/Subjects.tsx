import {daily, exerciseIndex} from '../../../shared/community-daily';
import {roomNames} from '../../../shared/minute';
import { useState, useEffect } from 'react';
import { chatRequest, useChatStore } from '@/stores/chatStore';
import { useExamStore } from '@/stores/examStore';

type Subject = {
  id: string;
  name: string;
  programme: string;
  exam: string;
  members: number;
  joined: number;
};
export function Subjects({
  embedded = false,
  discussion,
}: {
  embedded?: boolean;
  discussion?: { subject: string; title: string };
}) {
  const minute=embedded ? exerciseIndex(new URLSearchParams(location.search).get('minute')) : undefined;
  const [subjects, setSubjects] = useState<Subject[]>();
  const [error, fail] = useState('');
  const [busy, joining] = useState(false);
  const [query, search] = useState('');
  const programme = useExamStore((s) => s.currentExamType);
  const filter = useChatStore((s) => s.searchQuery);
  useEffect(() => {
    let active = true;
    chatRequest<Subject[]>('/subjects')
      .then((rows) => {
        if (active) setSubjects(rows);
      })
      .catch(() => {
        if (active) fail('Subject rooms unavailable. Reopen to retry.');
      });
    return () => {
      active = false;
    };
  }, []);
  const words = (embedded ? query : filter).trim().toLowerCase().split(/\s+/);
  const list = (subjects || [])
    .filter((s) => words.every((w) => (s.name + ' ' + s.programme).toLowerCase().includes(w)))
    .sort(
      (a, b) =>
        Number(b.exam === programme) - Number(a.exam === programme) ||
        b.joined - a.joined ||
        b.members - a.members,
    );
  async function join(s: Subject) {
    joining(true);
    fail('');
    const chat = useChatStore.getState();
    try {
      const id = await chatRequest<string>('/subjects/' + encodeURIComponent(s.id) + '/join', 'POST');
      await chat.fetchRooms();
      if (!useChatStore.getState().rooms.some((r) => r.id === id)) throw Error();
      chat.setActiveRoom(id);
      chat.openChat();
      if (discussion?.subject === s.id && typeof discussion.title === 'string')
        useChatStore.setState({
          draft: 'Can someone help me understand ' + discussion.title.slice(0, 120) + '?',
        });
    } catch {
      fail('Could not open that room. Check your connection and access.');
    } finally {
      joining(false);
    }
  }
  if(minute!==undefined){
    const item=daily[minute];
    const match=roomNames(minute).map(name=>subjects?.find(s=>s.exam.toUpperCase()===item.exam && s.name.trim().toLowerCase()===name.toLowerCase())).find(Boolean);
    discussion=match?{subject:match.id,title:item.topic}:undefined;
  }
  const target = subjects?.find((s) => s.id === discussion?.subject);
  return (
    <section aria-label="Subject communities" className="p-4 bg-white rounded-xl">
      {minute!==undefined && subjects && !target && <p>Choose the closest {daily[minute].exam} room for {daily[minute].topic} below.</p>}
      {target && typeof discussion?.title === 'string' && (
        <div className="mb-4 border-l-4 border-primary pl-3">
          <strong>{discussion.title}</strong>
          <p>No answers or scores will be shared. Review your draft before sending.</p>
          <button disabled={busy} className="min-h-12 underline" onClick={() => join(target)}>
            {target.joined ? 'Open' : 'Join'} {target.name} — {target.programme}
          </button>
        </div>
      )}
      {embedded && (
        <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
          <h2 className="font-display font-bold text-xl">Study by subject</h2>
          <input
            value={query}
            onChange={(e) => search(e.target.value)}
            className="border rounded-lg p-3 w-full sm:w-72"
            aria-label="Search subjects or programmes"
            placeholder="Try Biology WASSCE"
          />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <p className="text-sm text-neutral-600 mb-3">
        {subjects
          ? list.length + ' subjects · Your programme first'
          : error
            ? ''
            : 'Loading study rooms…'}
      </p>
      <div className={embedded ? 'max-h-72 overflow-y-auto grid md:grid-cols-2 gap-x-6' : ''}>
        {list.map((s) => (
          <button
            type="button"
            key={s.id}
            disabled={busy}
            onClick={() => join(s)}
            className="flex items-center gap-3 justify-between w-full text-left py-3 border-t hover:bg-neutral-50"
          >
            <span>
              <strong className="block">{s.name}</strong>
              <span className="text-sm text-neutral-600">
                {s.programme} · {s.members} members
              </span>
            </span>
            <span className="font-semibold text-primary">{s.joined ? 'Open' : 'Join'}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
