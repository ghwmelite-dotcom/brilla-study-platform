import worker from '../workers/api/index.ts';
export default {
  fetch(req,env,ctx){
    const path=new URL(req.url).pathname;
    if(env.ENVIRONMENT!=='staging'||!env.QA_GATE||!(Date.now()<Number(env.EXPIRES))||
      req.headers.get('x-qa-gate')!==env.QA_GATE||
      !/^\/api\/(?:auth\/me|exam-drafts|papers\/attempts\/(active|expired)\/(answer|submit|results)|questions\/mc\/attempt|practice\/sessions|progress)$/.test(path))
      return new Response(null,{status:404});
    return worker.fetch(req,env,ctx);
  }
};
