import {WorkerEntrypoint} from 'cloudflare:workers';
import type {Env} from './index';
import {searchReport} from './searchSessions';
import {videoReport} from './videoGrowth';

// Private service binding for the reviewer dashboard. No public HTTP route.
export class StudioGrowth extends WorkerEntrypoint<Env> {
  override async fetch(request: Request) {
    const url=new URL(request.url);
    if(request.method==='GET'&&url.pathname==='/search')return searchReport(this.env.DB);
    if(request.method!=='GET'||url.pathname!=='/growth')return new Response(null,{status:404});
    return videoReport(this.env.DB,url.searchParams);
  }
}
