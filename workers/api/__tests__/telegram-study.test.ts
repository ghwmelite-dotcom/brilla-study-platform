import { it, expect, vi, afterEach } from 'vitest';
import { daily, broadcast } from '../../../shared/community-daily';
import { telegramWebhookApp } from '../telegram';
import { createMockD1 } from './helpers/mockD1';
import { studyReply } from '../telegram-study';
afterEach(() => vi.unstubAllGlobals());
it('previews seven distinct channel posts with matching lesson links and answer feedback', () => {
  const ids = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const post = broadcast(i * 86400000);
    ids.add(post.id);
    expect(post.text).toContain(daily[i].question);
    expect(post.reply_markup.inline_keyboard[0][0].url).toContain('?q=' + i + '&');
    for (let k = 0; k < 3; k++)
      expect(studyReply('/check_' + i + '_' + 'ABC'[k])?.text.startsWith('Correct.')).toBe(
        k === daily[i].key,
      );
  }
  expect(ids.size).toBe(7);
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
  await call('/check_9_A');
  expect((await call('/quiz', 'private', 'true', 'bad')).status).toBe(401);
  expect(send).not.toHaveBeenCalled();
  await call('/quiz');
  await call('/study');
  await call('/check_0_B');
  expect(send).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(send.mock.calls)).toContain('web_app');
  expect(JSON.stringify(send.mock.calls)).toContain('Correct.');
});
