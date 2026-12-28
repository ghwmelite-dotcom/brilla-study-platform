import { create } from 'zustand';
import { useAuthStore } from './authStore';
import type { ChatRoom, ChatMessage, ChatTypingUser, CreateRoomData, ChatRoomType } from '@/types';
import { getApiUrl, fetchWithAuth } from '@/lib/api';
interface ChatState {
  // Connection state
  isConnected: boolean;
  connectionError: string | null;
  roomFilter: string;
  draft: string;
  pending: Pending[];
  online: number;
  lowData: boolean;
  retry: (id: string) => Promise<void>;
  discard: (id: string) => void;
  // Data
  rooms: ChatRoom[];
  activeRoomId: string | null;
  messagesByRoom: Record<string, ChatMessage[]>;
  typingUsers: ChatTypingUser[];

  // UI State
  isChatOpen: boolean;
  isRoomListOpen: boolean;
  activeTab: 'chats' | 'rooms' | 'people';
  searchQuery: string;
  replyingTo: ChatMessage | null;

  // Loading states
  isLoadingRooms: boolean;
  isLoadingMessages: boolean;
  isSendingMessage: boolean;

  // Actions
  openChat: () => void;
  closeChat: () => void;
  toggleChat: () => void;
  setActiveTab: (tab: 'chats' | 'rooms' | 'people') => void;
  setSearchQuery: (query: string) => void;
  setReplyingTo: (message: ChatMessage | null) => void;

  // Room actions
  fetchRooms: () => Promise<void>;
  fetchMessages: (roomId: string) => Promise<void>;
  setActiveRoom: (roomId: string | null) => void;
  createRoom: (data: CreateRoomData) => Promise<ChatRoom>;
  joinRoom: (roomId: string) => Promise<void>;
  leaveRoom: (roomId: string) => Promise<void>;
  startDM: (userId: string, userName: string) => Promise<ChatRoom>;

  // Message actions
  sendMessage: (content: string, replyToId?: string, file?: File) => Promise<void>;
  editMessage: (messageId: string, newContent: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  addReaction: (messageId: string, emoji: string) => void;
  removeReaction: (messageId: string, emoji: string) => void;

  // Typing indicators
  setTyping: (isTyping: boolean) => void;

  // Utility
  markAsRead: (roomId: string) => void;
  clearError: () => void;
  getRoomsByType: (type: ChatRoomType | 'all') => ChatRoom[];
  getUnreadCount: () => number;
  clearAllData: () => void;
}

export class ChatFailure extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function chatRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetchWithAuth(getApiUrl('/chat' + path), {
    method,
    cache: 'no-store',
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || !result.success)
    throw new ChatFailure(response.status, result.error || 'Unable to update conversation.');
  return result.data as T;
}
type Pending = {
  room: string;
  owner: string;
  clientId: string;
  content: string;
  replyToId?: string;
  file?: File;
  state: 'queued' | 'sending' | 'failed';
  error?: string;
};
let epoch = 0;
let read = 0;
const initial = {
  roomFilter: '',
  isConnected: false,
  connectionError: null,
  rooms: [],
  activeRoomId: null,
  messagesByRoom: {},
  typingUsers: [],
  isChatOpen: false,
  isRoomListOpen: true,
  activeTab: 'chats' as const,
  searchQuery: '',
  replyingTo: null,
  isLoadingRooms: false,
  isLoadingMessages: false,
  isSendingMessage: false,
  pending: [],
  draft: '',
  online: 0,
  lowData: false,
};
const current = () => useAuthStore.getState().user?.id;
const failure = (e: unknown) =>
  e instanceof ChatFailure ? e.message : 'Connection lost. Please try again.';
export const useChatStore = create<ChatState>()((set, get) => {
  async function action<T>(url: string, method = 'POST', body?: unknown) {
    const session = epoch;
    try {
      const data = await chatRequest<T>(url, method, body);
      if (session !== epoch) throw new Error('Session changed');
      return data;
    } catch (e) {
      if (session === epoch) set({ connectionError: failure(e) });
      throw e;
    }
  }
  async function change(path: string, method: string, body?: unknown) {
    const room = get().activeRoomId;
    try {
      await action(path, method, body);
      if (room === get().activeRoomId && room) await get().fetchMessages(room);
    } catch {
      /* error displayed */
    }
  }
  return {
    ...initial,
    openChat: () => {
      set({ isChatOpen: true });
      void get().fetchRooms();
    },
    closeChat: () =>
      set({ isChatOpen: false, activeRoomId: null, replyingTo: null, connectionError: null }),
    toggleChat: () => (get().isChatOpen ? get().closeChat() : get().openChat()),
    setActiveTab: (activeTab) => set({ activeTab, searchQuery: '' }),
    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setReplyingTo: (replyingTo) => set({ replyingTo }),
    fetchRooms: async () => {
      if (!current()) return;
      const session = epoch;
      set({ isLoadingRooms: true });
      try {
        const rooms = await action<ChatRoom[]>('/rooms', 'GET');
        set({ rooms, connectionError: null });
      } catch {
        /* no synthetic rooms */
      } finally {
        if (session === epoch) set({ isLoadingRooms: false });
      }
    },
    fetchMessages: async (room) => {
      if (!current() || room !== get().activeRoomId) return;
      const seq = ++read;
      if (!get().messagesByRoom[room]) set({ isLoadingMessages: true });
      try {
        const messages = await chatRequest<ChatMessage[]>(
          '/rooms/' + room + '/messages' + get().roomFilter,
        );
        if (seq !== read || room !== get().activeRoomId) return;
        set({
          messagesByRoom: { ...get().messagesByRoom, [room]: messages },
          isLoadingMessages: false,
          connectionError: null,
        });
        const ids = messages
          .filter((m) => !m.delivered && m.senderId !== current() && !m.isDeleted)
          .map((m) => m.id);
        if (ids.length)
          void chatRequest('/rooms/' + room + '/received', 'POST', { ids }).catch(() => {});
      } catch (e) {
        if (seq !== read || room !== get().activeRoomId) return;
        if (e instanceof ChatFailure && [401, 403, 404].includes(e.status))
          set({ messagesByRoom: {}, activeRoomId: null, replyingTo: null });
        set({ isLoadingMessages: false, connectionError: failure(e) });
      }
    },
    setActiveRoom: (room) => {
      read++;
      set({
        roomFilter: '',
        draft: '',
        activeRoomId: room,
        replyingTo: null,
        typingUsers: [],
        connectionError: null,
        online: 0,
        isConnected: false,
      });
      if (room) {
        get().markAsRead(room);
        void get().fetchMessages(room);
      }
    },
    createRoom: async (data) => {
      const created = await action<ChatRoom>('/rooms', 'POST', data);
      await get().fetchRooms();
      return created;
    },
    joinRoom: async (id) => {
      await action('/rooms/' + id + '/join');
      await get().fetchRooms();
      get().setActiveRoom(id);
    },
    leaveRoom: async (id) => {
      await action('/rooms/' + id + '/leave');
      get().setActiveRoom(null);
      set({ messagesByRoom: {}, pending: get().pending.filter((m) => m.room !== id) });
      await get().fetchRooms();
    },
    startDM: async (targetUserId) => {
      const { roomId } = await action<{ roomId: string }>('/dm', 'POST', { targetUserId });
      await get().fetchRooms();
      const room = get().rooms.find((r) => r.id === roomId);
      if (!room) throw new Error('Room unavailable');
      get().setActiveRoom(roomId);
      return room;
    },
    sendMessage: async (content, replyToId, file) => {
      const room = get().activeRoomId,
        owner = current();
      if (!room || !owner || (!content.trim() && !file)) return;
      const clientId = crypto.randomUUID();
      set({
        pending: [
          ...get().pending,
          {
            owner,
            room,
            content,
            clientId,
            file,
            replyToId: replyToId || get().replyingTo?.id,
            state: 'queued',
          },
        ],
        replyingTo: null,
      });
      await get().retry(clientId);
    },
    discard: (id) => set({ pending: get().pending.filter((m) => m.clientId !== id) }),
    retry: async (id) => {
      const item = get().pending.find((m) => m.clientId === id);
      if (!item || item.state === 'sending' || item.owner !== current() || !navigator.onLine) return;
      const update = (state: Pending['state'], error?: string) =>
        set({ pending: get().pending.map((m) => (m.clientId === id ? { ...m, state, error } : m)) });
      update('sending');
      const { room, content, clientId, replyToId, file } = item;
      const payload = { content, clientId, replyToId };
      const form = new FormData();
      if (file) {
        form.append('attachment', file);
        for (const [k, v] of Object.entries(payload)) if (v !== undefined) form.append(k, v);
      }
      try {
        await chatRequest('/rooms/' + room + '/messages', 'POST', file ? form : payload);
        if (current() !== item.owner) return;
        get().discard(id);
        await get().fetchMessages(room);
        void get().fetchRooms();
      } catch (e) {
        update(navigator.onLine ? 'failed' : 'queued', failure(e));
      }
    },
    editMessage: (id, content) => change('/messages/' + id, 'PUT', { content }),
    deleteMessage: (id) => change('/messages/' + id, 'DELETE'),
    addReaction: (id, emoji) => void change('/messages/' + id + '/reactions', 'POST', { emoji }),
    removeReaction: (id, emoji) =>
      void change('/messages/' + id + '/reactions/' + encodeURIComponent(emoji), 'DELETE'),
    setTyping: (typing) => {
      const room = get().activeRoomId;
      if (room && typing && !get().lowData)
        void chatRequest('/rooms/' + room + '/typing', 'POST').catch(() => {});
    },
    markAsRead: (id) =>
      set({ rooms: get().rooms.map((room) => (room.id === id ? { ...room, unreadCount: 0 } : room)) }),
    clearError: () => set({ connectionError: null }),
    getRoomsByType: (type) =>
      get().rooms.filter(
        (r) =>
          (type === 'all' || r.type === type) &&
          [r.name, r.description, r.otherUser?.name]
            .join(' ')
            .toLowerCase()
            .includes(get().searchQuery.trim().toLowerCase()),
      ),
    getUnreadCount: () => get().rooms.reduce((n, r) => n + (r.unreadCount || 0), 0),
    clearAllData: () => {
      epoch++;
      read++;
      set(initial);
    },
  };
});
useAuthStore.subscribe((state, old) => {
  if (state.user?.id !== old.user?.id || (!state.isAuthenticated && old.isAuthenticated))
    useChatStore.getState().clearAllData();
});
