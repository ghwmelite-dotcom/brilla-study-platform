import { useEffect } from 'react';
import { chatRequest, useChatStore as chat } from '@/stores/chatStore';
import { getApiUrl } from '@/lib/api';

export function useRoomLive(room: string | null, low: boolean) {
  useEffect(() => {
    if (!room) return;
    let done = false,
      socket: WebSocket | undefined,
      timer: number,
      attempt = 0,
      opening = false;
    const refresh = () => {
      if (!done && navigator.onLine && !document.hidden) void chat.getState().fetchMessages(room);
    };
    const connect = async () => {
      if (done || low || opening || socket || !navigator.onLine || document.hidden) return;
      opening = true;
      const retry = () => {
        if (done) return;
        socket = undefined;
        chat.setState({ isConnected: false, online: 0 });
        timer = window.setTimeout(connect, Math.min(60000, 1500 * 2 ** attempt++));
      };
      try {
        const url = getApiUrl('/chat/rooms/' + room + '/live').replace(/^http/, 'ws');
        const token = await chatRequest<string>('/rooms/' + room + '/ticket', 'POST');
        if (done) return;
        socket = new WebSocket(url, ['brilla', token]);
        socket.onopen = () => {
          if (done) return;
          attempt = 0;
          chat.setState({ isConnected: true });
          refresh();
        };
        socket.onmessage = (event) => {
          if (done) return;
          const { kind, online } = JSON.parse(event.data);
          chat.setState({ online });
          if (kind === 'refresh') refresh();
        };
        socket.onclose = retry;
      } catch {
        retry();
      } finally {
        opening = false;
      }
    };
    const resume = () => {
      refresh();
      void connect();
    };
    const interval = window.setInterval(
      () => {
        if (!socket || socket.readyState !== 1) refresh();
      },
      low ? 30000 : 5000,
    );
    const reconcile = window.setInterval(refresh, 45000);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    void connect();
    return () => {
      done = true;
      socket?.close();
      window.clearTimeout(timer);
      window.clearInterval(interval);
      window.clearInterval(reconcile);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
      chat.setState({ isConnected: false, online: 0 });
    };
  }, [room, low]);
}
