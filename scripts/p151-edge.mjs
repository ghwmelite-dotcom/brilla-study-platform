import api from '../workers/api/index.ts';
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (
      request.method === 'OPTIONS' &&
      request.headers.get('Origin') === env.APP_URL
    )
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': env.APP_URL,
          'Access-Control-Allow-Headers':
            'Authorization,Content-Type,X-Studio-Gate',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
        },
      });
    if (
      !(Date.now() < Number(env.EXPIRES)) ||
      !env.QA_GATE ||
      request.headers.get('x-studio-gate') !== env.QA_GATE ||
      !/^\/api\/(auth\/(login|me)|studio(?:-mocks|\/[^/]+\/(desk|history|assign|edit|bank))?|papers(?:\/[\w-]+){0,3}|admin\/(users|subscriptions\/list|affiliates\/payouts|system\/health)|subjects|exam-types|paper-types|essays\/catalogue|questions\/studio_[\w-]+)$/.test(
        path,
      )
    )
      return new Response(null, { status: 404 });
    return api.fetch(request, env, ctx);
  },
};
