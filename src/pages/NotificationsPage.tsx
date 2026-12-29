import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { type Notification, useNotificationStore } from '@/stores/notificationStore';
import { toSafeInternalPath } from '@/utils/navigation';

const size = 20;

export default function NotificationsPage() {
  const [offset, setOffset] = useState(0);
  const [attempt, retry] = useState(0);
  const [items, setItems] = useState<Notification[]>();
  const [failed, setFailed] = useState(false);
  const mark = useNotificationStore(s => s.markAsRead);

  useEffect(() => {
    let active = true;
    setFailed(false);
    setItems(undefined);
    async function load() {
      try {
        const result = await api.get<{notifications: Notification[]}>(
          '/notifications?limit=' + (size + 1) + '&offset=' + offset
        );
        if (!result.success || !result.data) throw new Error();
        if (active) setItems(result.data.notifications);
      } catch {
        if (active) setFailed(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [offset, attempt]);

  return <section className="mx-auto max-w-3xl p-4">
    <h1 className="font-display text-2xl font-bold mb-4">Notifications</h1>
    {failed ? <div role="alert">Could not load notifications. <button className="underline min-h-12" onClick={() => retry(n => n + 1)}>Retry</button></div>
      : !items ? <p role="status">Loading notifications…</p>
      : items.length === 0 ? <p>No notifications here.</p>
      : <ul className="divide-y">
        {items.slice(0, size).map(item => {
          const path = item.link && toSafeInternalPath(item.link, '');
          return <li key={item.id} className="py-4 break-words">
            <h2 className="font-semibold">{!item.isRead && 'Unread · '}{item.title}</h2>
            <p>{item.message}</p>
            <time className="text-sm" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
            {path && <Link className="flex items-center min-h-12 underline" to={path}
              onClick={() => { if (!item.isRead) void mark(item.id); }}>Open {item.title}</Link>}
          </li>;
        })}
      </ul>}
    <nav aria-label="Notification pages" className="flex justify-between">
      {offset > 0 && <button className="min-h-12 underline" onClick={() => setOffset(offset - size)}>Newer notifications</button>}
      {items && items.length > size && <button className="min-h-12 underline ml-auto" onClick={() => setOffset(offset + size)}>Older notifications</button>}
    </nav>
  </section>;
}
