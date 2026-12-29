import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const html = () => new Response('<html>', {headers:{'Content-Type':'text/html'}});
function setup(cached?: Response) {
  const cache = {match:vi.fn(async()=>cached), put:vi.fn(async()=>{}), delete:vi.fn(async()=>true)};
  const fetch = vi.fn();
  const origin='https://qa.invalid';
  const handlers: Record<string,(event:unknown)=>void>={};
  const self = { location:new URL(origin), addEventListener(name:string,fn:(event:unknown)=>void){handlers[name]=fn;} };
  runInNewContext(readFileSync('public/sw.js','utf8'),{self,URL,Request,Response,fetch,caches:{open:async()=>cache}});
  async function load(path:string) {
    const respondWith=vi.fn();
    const tasks:Promise<unknown>[]=[];
    handlers.fetch({request:new Request(new URL(path,origin)),respondWith,waitUntil:(p:Promise<unknown>)=>tasks.push(p)});
    const result=await respondWith.mock.calls[0]?.[0];
    await Promise.all(tasks);
    return result;
  }
  return {load,fetch,cache};
}

it('does not give a missing chunk a year of immutable caching',()=>{
  expect(readFileSync('public/_headers','utf8')).toMatch(/\/assets\/\*\s+Cache-Control: [^\n]*must-revalidate/);
});

it.each([['js','application/javascript'],['css','text/css']])('recovers %s once and stores only the correct MIME',async(ext,type)=>{
  const {load,fetch,cache}=setup(html());
  fetch.mockResolvedValueOnce(html()).mockResolvedValueOnce(new Response('real',{headers:{'Content-Type':type}}));
  expect(await (await load('/assets/module.'+ext)).text()).toBe('real');
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.put).toHaveBeenCalledTimes(1);
});

it('fails closed on repeated HTML responses',async()=>{
  const {load,fetch,cache}=setup();
  fetch.mockImplementation(async()=>html());
  expect((await load('/assets/module.js')).ok).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.put).not.toHaveBeenCalled();
});

it('retains working offline modules and ignores remote and API requests',async()=>{
  const {load,fetch}=setup(new Response('offline',{headers:{'Content-Type':'text/javascript; charset=UTF-8'}}));
  fetch.mockRejectedValue(new Error('offline'));
  expect(await (await load('/assets/app.js')).text()).toBe('offline');
  expect(await load('/api/test')).toBeUndefined();
  expect(await load('https://external.invalid/app.js')).toBeUndefined();
});
