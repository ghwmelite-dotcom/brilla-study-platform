import { expect, it, vi } from 'vitest';
import { sign } from 'hono/jwt';
import { libraryApp } from '../library';

const JWT_SECRET = crypto.randomUUID();
async function fixture(path: string, access: string | null, role = 'student') {
  const get = vi.fn(async () => ({body:'example',httpMetadata:{contentType:'application/pdf'}}));
  const queries: string[] = [];
  const DB = {
    prepare(sql: string) {
      queries.push(sql);
      return { bind: () => ({
        first: async () => {
          if (sql.includes('FROM users')) return {role,status:'approved',is_active:1};
          if (sql.includes('COUNT(*)')) return {total:1};
          return access ? {access_level:access} : null;
        },
        all: async () => ({results:[{access_level:access,content_url:'private.pdf'}]}),
      }) };
    },
  } as unknown as D1Database;
  const token = await sign({userId:'local',role,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+60},JWT_SECRET);
  const res = await libraryApp.fetch(new Request('https://example.invalid'+path,{
    headers:role ? {Authorization:'Bearer '+token} : {},
  }),{DB,JWT_SECRET,LIBRARY_BUCKET:{get} as unknown as R2Bucket});
  return {res,get,queries};
}

const file='/files/resources/card.pdf';
it('requires a login for study files but keeps avatar images public', async () => {
  expect((await fixture(file,'free','')).res.status).toBe(401);
  expect((await fixture('/files/avatars/test.png',null,'')).res.status).toBe(200);
});
it('never fetches unlisted or restricted objects for a free student', async () => {
  for(const access of [null,'premium','basic']){
    const {res,get,queries}=await fixture(file,access);
    expect(res.status).toBe(access ? 403 : 404);
    expect(get).not.toHaveBeenCalled();
    expect(queries.join(' ')).toContain('expires_at');
  }
});
it('serves entitled files without shared caching', async () => {
  for(const [role,access] of [['teacher','premium'],['student','free']]){
    const {res,get}=await fixture(file,access,role);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(get).toHaveBeenCalledWith('resources/card.pdf');
  }
});
it('filters counts and hides premium URLs from free search', async ()=>{
  const {res,queries}=await fixture('/resources?search=cocoa&topicId=t','premium');
  expect(res.status).toBe(200);
  expect(await res.text()).not.toContain('private.pdf');
  expect(queries.find(q=>q.includes('COUNT(*)'))).toMatch(/title LIKE.*topic_id/s);
});
