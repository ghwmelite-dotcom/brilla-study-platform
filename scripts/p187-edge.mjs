import worker from '../workers/api/index.ts';

const reads = new Set([
  '/api/auth/me', '/api/growth/daily-goal', '/api/growth/study-week',
  '/api/growth/study-pulse', '/api/questions', '/api/progress', '/api/subjects', '/api/topics',
]);

export default {
  fetch(req, env, ctx) {
    const path = new URL(req.url).pathname;
    const allowed = req.method === 'GET' ? reads.has(path)
      : req.method === 'PUT' && path === '/api/growth/daily-goal';
    if (!allowed || env.ENVIRONMENT !== 'staging' || !env.QA_GATE ||
      !(Date.now() < Number(env.EXPIRES)) || req.headers.get('x-qa-gate') !== env.QA_GATE)
      return new Response(null, { status: 404 });
    return worker.fetch(req, env, ctx);
  },
};
