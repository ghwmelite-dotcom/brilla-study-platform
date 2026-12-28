import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { chatRequest } from '@/stores/chatStore';

export function Discuss({
  kind,
  id,
  label = 'Discuss',
}: {
  kind: 'practice' | 'reading' | 'paper';
  id: string;
  label?: string;
}) {
  const navigate = useNavigate();
  const [busy, set] = useState(false),
    [failed, fail] = useState(false);
  return (
    <span>
      <button
        type="button"
        className="min-h-11 px-2 text-sm font-semibold underline"
        disabled={busy}
        onClick={async (e) => {
          e.stopPropagation();
          set(true);
          fail(false);
          try {
            const topic = await chatRequest<{ subject: string; title: string }>(
              '/discussion/' + kind + '/' + encodeURIComponent(id),
            );
            navigate('/community', { state: { discussion: topic } });
          } catch {
            fail(true);
          } finally {
            set(false);
          }
        }}
      >
        {busy ? 'Opening…' : label}
      </button>
      {failed && <span role="alert">Discussion unavailable</span>}
    </span>
  );
}
