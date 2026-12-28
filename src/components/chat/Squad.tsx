import { useState } from 'react';
import { chatRequest } from '@/stores/chatStore';
type Team = { team: number; size: number; progress: number; personal: number };
export function Squad({ room }: { room: string }) {
  const [team, set] = useState<Team | null>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  async function load(method = 'GET') {
    wait(true);
    fail(false);
    try {
      set(await chatRequest<Team | null>('/rooms/' + room + '/squad', method));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="px-4 border-b text-sm shrink-0"
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary className="py-3 cursor-pointer font-semibold">Weekly study squad</summary>
      <p>
        Practise five different questions each by Sunday. Up to five students. Only group totals are
        shared.
      </p>
      {team && (
        <p>
          Squad {team.team} · {team.size} members · You {team.personal}/5 · Together {team.progress}/
          {team.size * 5}
        </p>
      )}
      {error && <p role="alert">Could not update your squad.</p>}
      {team !== undefined && (
        <button
          className="underline min-h-11 mr-4"
          disabled={busy}
          onClick={() => load(team ? 'DELETE' : 'POST')}
        >
          {team ? 'Leave squad' : 'Join this week'}
        </button>
      )}
      <button disabled={busy} className="underline min-h-11" onClick={() => load()}>
        {busy ? 'Checking…' : 'Refresh'}
      </button>
    </details>
  );
}
