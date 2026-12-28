import { DurableObject } from 'cloudflare:workers';

// No message bodies, credentials or member names ever transit the socket.
export class CommunityLive extends DurableObject {
  override async fetch(request: Request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response(null, { status: 426 });
    const pair = new WebSocketPair();
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ until: Date.now() + 300000, member: request.headers.get('X-Member') });
    this.broadcast('presence');
    return new Response(null, {
      status: 101,
      webSocket: pair[0],
      headers: { 'Sec-WebSocket-Protocol': 'brilla' },
    });
  }
  broadcast(kind: string) {
    const active = this.ctx.getWebSockets().filter((s) => {
      if (s.deserializeAttachment().until > Date.now()) return true;
      s.close(1000, 'Renew');
      return false;
    });
    const online = new Set(active.map((s) => s.deserializeAttachment().member)).size;
    for (const s of active) {
      try {
        s.send(JSON.stringify({ kind, online }));
      } catch {
        s.close(1011);
      }
    }
  }
  override async webSocketMessage(socket: WebSocket) {
    socket.close(1008, 'Read only');
  }
  override async webSocketClose(socket: WebSocket) {
    socket.close();
    this.broadcast('presence');
  }
}
