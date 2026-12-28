import { it, expect, vi, afterEach } from 'vitest';
import { studyText, daily, broadcast, dayIndex, exerciseIndex } from '../../../shared/community-daily';
import { telegramWebhookApp } from '../telegram';
import { createMockD1 } from './helpers/mockD1';
import { studyReply } from '../telegram-study';
afterEach(() => vi.unstubAllGlobals());
it('previews 90 distinct channel posts with matching lesson links and answer feedback', () => {
  const ids = new Set<string>();
  for (let i = 0; i < 90; i++) {
    const post = broadcast(Date.UTC(2026, 11, 29 + i, 16));
    ids.add(post.id);
    expect(post.parse_mode).toBe('HTML');
    for (const letter of 'ABC') {
      const reply = studyReply(letter + ' · Day ' + (i + 1));
      expect(reply).toEqual(studyReply('/check_' + i + '_' + letter));
      expect(reply?.text).toContain(studyText(daily[i].why));
    }
    expect(post.text).toContain(studyText(daily[i].question));
    expect(post.reply_markup.inline_keyboard[0][0].url).toContain('?q=' + i + '&');
    for (let k = 0; k < 3; k++)
      expect(studyReply('/check_' + i + '_' + 'ABC'[k])?.text.startsWith('<b>Correct.')).toBe(
        k === daily[i].key,
      );
  }
  expect(ids.size).toBe(90);
  expect(new Set(daily.map(d => d.question)).size).toBe(90);
  expect(daily).toHaveLength(90);
  daily.forEach((d, i) => {
    expect(d.exam).toBe(i % 2 ? 'WASSCE' : 'BECE');
    expect(new Set(d.options).size).toBe(3);
    expect(d.why.length).toBeGreaterThan(30);
    expect(exerciseIndex(String(i))).toBe(i);
  });
  expect([0,1,2].map(k => daily.filter(d => d.key === k).length)).toEqual([30,30,30]);
  for (const v of ['00','-1','90','01','1.0','89x','']) {
    expect(exerciseIndex(v)).toBeUndefined();
    expect(studyReply('/check_' + v + '_A')).toBeNull();
  }
  expect(dayIndex(Date.UTC(2026,11,29)-1)).toBe(89);
  expect(dayIndex(Date.UTC(2026,11,29+90))).toBe(0);
});
it('only replies to enabled private study commands through the authenticated webhook', async () => {
  const send = vi.fn(async () => Response.json({ ok: true }));
  vi.stubGlobal('fetch', send);
  const call = (text: string, type = 'private', enabled = 'true', secret = 'synthetic') =>
    telegramWebhookApp.request(
      '/webhook',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret },
        body: JSON.stringify({ message: { chat: { type, id: 44 }, text } }),
      },
      {
        DB: createMockD1([]),
        TELEGRAM_WEBHOOK_SECRET: 'synthetic',
        TELEGRAM_BOT_TOKEN: 'local',
        TELEGRAM_STUDY_ENABLED: enabled,
      },
    );
  await call('/quiz', 'group');
  await call('/study', 'private', 'false');
  await call('/check_90_A');
  expect((await call('/quiz', 'private', 'true', 'bad')).status).toBe(401);
  expect(send).not.toHaveBeenCalled();
  await call('/quiz');
  await call('/study');
  await call('/check_0_B');
  await call('/check_89_C');
  expect(send).toHaveBeenCalledTimes(4);
  expect(JSON.stringify(send.mock.calls)).toContain('web_app');
  expect(JSON.stringify(send.mock.calls)).toContain('Correct.');
});

it('installs and verifies the default production menu, not a single-user override', async () => {
  const send = vi.fn(async () => Response.json({ ok: true, result: true }))
    .mockResolvedValueOnce(Response.json({ ok: true, result: {type:'commands'} }))
    .mockResolvedValueOnce(Response.json({ ok: true, result: true }))
    .mockResolvedValueOnce(Response.json({ ok: true, result: {
      type:'web_app', text:'Study Minute', web_app:{url:'https://brillaprep.org/study-minute?src=telegram-menu'}
    }}));
  vi.stubGlobal('fetch', send);
  const start = () => telegramWebhookApp.request('/webhook', {
    method:'POST', headers:{'Content-Type':'application/json','X-Telegram-Bot-Api-Secret-Token':'test'},
    body:JSON.stringify({message:{chat:{id:44,type:'private'},text:'/start'}}),
  }, { DB:createMockD1([]), ENVIRONMENT:'production', TELEGRAM_BOT_USERNAME:'BrillaPrepCommunityBot',
       TELEGRAM_BOT_TOKEN:'local', TELEGRAM_STUDY_ENABLED:'true', TELEGRAM_WEBHOOK_SECRET:'test' });
  await start();
  await start();
  const calls = send.mock.calls as unknown as [string,{body:string}][];
  expect(calls.map(([url])=>url.split('/').pop())).toEqual([
    'getChatMenuButton','setChatMenuButton','getChatMenuButton','sendMessage','sendMessage'
  ]);
  expect(JSON.parse(calls[1][1].body)).toEqual({menu_button:{
    type:'web_app',text:'Study Minute',web_app:{url:'https://brillaprep.org/study-minute?src=telegram-menu'}
  }});
});
