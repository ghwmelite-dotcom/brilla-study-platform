import api from '../workers/api/index.ts';
export { CommunityLive } from '../workers/api/community-live.ts';
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (env.ENVIRONMENT !== 'staging' || !(Date.now() < Number(env.EXPIRES)) || !env.QA_GATE)
      return new Response(null, { status: 404 });
    if (path.startsWith('/client/'))
      return new Response('<!doctype html><meta charset=utf-8><main></main>', {
        headers: { 'content-type': 'text/html', 'Permissions-Policy': 'microphone=(self)' },
      });
    const socket = path.endsWith('/live') && request.headers.get('Upgrade') === 'websocket';
    if (
      !/^\/api\/(auth\/(login|me)|chat\/.+)$/.test(path) ||
      (!socket && request.headers.get('x-p16-gate') !== env.QA_GATE)
    )
      return new Response(null, { status: 404 });
    return api.fetch(request, env, ctx);
  },
};
