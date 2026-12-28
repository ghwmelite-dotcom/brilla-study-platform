import { Squad } from './Squad';
import { BrieStudy } from './BrieStudy';
import { useState, useEffect } from 'react';
import { useRoomLive } from './useRoomLive';
import { ArrowLeft, Search, Hash, Lock, User } from 'lucide-react';
import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import { cn } from '@/utils';
import { ChatMessageList } from './ChatMessageList';
import { ChatInput } from './ChatInput';
import { ChatTypingIndicator } from './ChatTypingIndicator';

export function ChatRoom() {
  const { user } = useAuthStore();
  const { rooms, activeRoomId, setActiveRoom, messagesByRoom, typingUsers, isLoadingMessages } =
    useChatStore();

  const { lowData, online, isConnected, pending, retry, discard } = useChatStore();
  const [query, find] = useState('');
  const [search, toggle] = useState(false);
  const [saved, onlySaved] = useState(false);
  const [pinned, onlyPinned] = useState(false);
  useEffect(() => {
    if (!activeRoomId) return;
    const timer = setTimeout(
      () => {
        const roomFilter = search
          ? '?' +
            new URLSearchParams({ find: query, saved: saved ? '1' : '0', pinned: pinned ? '1' : '0' })
          : '';
        if (roomFilter !== useChatStore.getState().roomFilter) {
          useChatStore.setState({ roomFilter });
          void useChatStore.getState().fetchMessages(activeRoomId);
        }
      },
      search ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [activeRoomId, query, saved, pinned, search]);
  useRoomLive(activeRoomId, lowData);
  const room = rooms.find((r) => r.id === activeRoomId);
  const messages = activeRoomId ? messagesByRoom[activeRoomId] || [] : [];

  if (!room) {
    return (
      <div className="flex-1 flex items-center justify-center text-neutral-500">Room not found</div>
    );
  }

  const getRoomIcon = () => {
    switch (room.type) {
      case 'dm':
        return <User className="w-5 h-5" />;
      case 'private':
        return <Lock className="w-5 h-5" />;
      case 'subject':
      case 'public':
      default:
        return <Hash className="w-5 h-5" />;
    }
  };

  const getRoomName = () => {
    if (room.type === 'dm' && room.otherUser) {
      return room.otherUser.name;
    }
    return room.name || 'Unnamed Room';
  };

  const getSubtext = () => {
    if (room.type === 'dm' && room.otherUser) {
      return 'Private chat';
    }
    return `${room.memberCount || 0} members`;
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Room header */}
      <div className="flex items-center gap-3 p-3 border-b border-neutral-200 shrink-0">
        <button
          onClick={() => setActiveRoom(null)}
          className="p-2 -ml-2 hover:bg-neutral-100 rounded-full transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-neutral-600" />
        </button>

        <div
          className={cn(
            'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
            room.type === 'dm' ? 'bg-primary text-white' : 'bg-neutral-100 text-neutral-500',
          )}
        >
          {room.type === 'dm' && room.otherUser ? (
            room.otherUser.avatarUrl ? (
              <img
                src={room.otherUser.avatarUrl}
                alt={room.otherUser.name}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <span className="font-semibold">{room.otherUser.name.charAt(0).toUpperCase()}</span>
            )
          ) : (
            getRoomIcon()
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-neutral-900 truncate">{getRoomName()}</h4>
          <p className="text-xs text-neutral-500">
            {getSubtext()} ·{' '}
            {isConnected ? online + ' connected' : lowData ? 'Data saver' : 'Periodic updates'}
          </p>
        </div>

        <button
          aria-label="Search this room"
          className="p-3"
          onClick={() => {
            toggle(!search);
            find('');
            onlySaved(false);
            onlyPinned(false);
          }}
        >
          <Search size={18} />
        </button>
      </div>

      {search && (
        <div className="p-3 text-sm">
          <input
            aria-label="Search history · latest 50 matches"
            className="w-full p-2"
            placeholder="Search history · latest 50 matches"
            value={query}
            onChange={(e) => find(e.target.value)}
          />
          <label>
            <input type="checkbox" checked={saved} onChange={() => onlySaved(!saved)} /> Saved only
          </label>
          <label className="ml-4">
            <input type="checkbox" checked={pinned} onChange={() => onlyPinned(!pinned)} /> Pinned
          </label>
          <label className="ml-4">
            <input
              type="checkbox"
              checked={lowData}
              onChange={() => useChatStore.setState({ lowData: !lowData })}
            />{' '}
            Data saver
          </label>
        </div>
      )}
      {room.type === 'subject' && user?.role === 'student' && (
        <>
          <BrieStudy room={room.id} />
          <Squad room={room.id} />
        </>
      )}
      {/* Messages */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoadingMessages ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : (
          <ChatMessageList
            messages={messages.filter(
              (m) =>
                (!pinned || m.pinned) &&
                (!saved || m.saved) &&
                m.content.toLowerCase().includes(query.toLowerCase()),
            )}
            currentUserId={user?.id}
          />
        )}
      </div>

      {/* Typing indicator */}
      {typingUsers.length > 0 && <ChatTypingIndicator users={typingUsers} />}

      <div aria-live="polite" className="max-h-32 overflow-auto">
        {pending
          .filter((m) => m.room === activeRoomId)
          .map((m) => (
            <div key={m.clientId} className="px-3 py-2 text-sm bg-amber-50 text-amber-900">
              <p className="truncate">{m.content || m.file?.name}</p>
              {m.state === 'failed'
                ? m.error
                : m.state === 'queued'
                  ? 'Offline · queued in this tab'
                  : 'Sending…'}
              {m.state !== 'sending' && (
                <>
                  <button className="ml-3 underline" onClick={() => retry(m.clientId)}>
                    Retry
                  </button>
                  <button className="ml-3" onClick={() => discard(m.clientId)}>
                    Discard
                  </button>
                </>
              )}
            </div>
          ))}
      </div>
      {/* Input */}
      <ChatInput />
    </div>
  );
}
