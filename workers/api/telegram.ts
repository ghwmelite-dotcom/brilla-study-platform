import { plan, studentForChat, saveMinute } from './minute';
import {exerciseIndex} from '../../shared/community-daily';
import { studyMenu, studyReply } from './telegram-study';
import { Hono } from 'hono';
import { constantTimeEqual } from './auth-middleware';
import { currentPeriod, getActiveCycleForUser } from './points';
import { checkRateLimit, type RateLimitConfig } from './rate-limit';
import { createNotification } from './notifications';

// Telegram core module: bot API client + webhook receiver + link-token
// handshake. The webhook is deliberately unauthenticated (Telegram cannot
// hold a user JWT); it is guarded by TELEGRAM_WEBHOOK_SECRET via the
// X-Telegram-Bot-Api-Secret-Token header instead.

export interface TelegramEnv {
  DB: D1Database;
  ENVIRONMENT?: string;
  TELEGRAM_STUDY_ENABLED?: string;
  P17_ENABLED?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_PLATFORM_CHANNEL_ID?: string;
  TELEGRAM_COMMUNITY_URL?: string;
  TELEGRAM_BOT_USERNAME?: string; // needed to build t.me/<bot>?start= links
}

export const CONNECT_POINTS = 100;
export const LINK_TOKEN_TTL_MS = 10 * 60 * 1000;
const TOKEN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function mintLinkToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(22));
  return [...bytes].map((b) => TOKEN_ALPHABET[b % 64]).join('');
}

// Bot API call. Parses the Bot API envelope ({ ok, result, ... }); network
// and HTTP failures collapse to { ok: false } so callers never throw.
export async function telegramApi(
  env: TelegramEnv,
  method: string,
  payload: unknown,
): Promise<{ ok: boolean; status?: number; result?: unknown }> {
  if (!env.TELEGRAM_BOT_TOKEN) return { ok: false };
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return { ok: res.ok, status: res.status, result: await res.json().catch(() => null) };
  } catch {
    console.error(`telegramApi ${method} failed`);
    return { ok: false };
  }
}

// Install the default once per deployment as needed, never per student.
let menuReady: Promise<boolean> | undefined;
async function ensureStudyMenu(env: TelegramEnv) {
  const read = async () => {
    const response = await telegramApi(env, 'getChatMenuButton', {});
    const body = response.result as { ok?: boolean; result?: {type: string; text?: string; web_app?: {url: string}} } | null;
    return response.ok && body?.ok ? body.result : undefined;
  };
  const matches = (menu: Awaited<ReturnType<typeof read>>) =>
    menu?.type === studyMenu.type && menu.text === studyMenu.text && menu.web_app?.url === studyMenu.web_app.url;
  const current = await read();
  if (matches(current)) return true;
  if (!current || !['commands', 'default'].includes(current.type)) return false;
  const saved = await telegramApi(env, 'setChatMenuButton', { menu_button: studyMenu });
  return saved.ok && matches(await read());
}

export const telegramWebhookApp = new Hono<{ Bindings: TelegramEnv }>();

telegramWebhookApp.post('/webhook', async (c) => {
  const secret = c.req.header('X-Telegram-Bot-Api-Secret-Token') ?? '';
  if (!c.env.TELEGRAM_WEBHOOK_SECRET || !constantTimeEqual(secret, c.env.TELEGRAM_WEBHOOK_SECRET)) {
    return c.json({ success: false, error: 'Unauthorized' }, 401);
  }

  // Always 200 to Telegram after the secret check (prevents redelivery storms).
  const update = await c.req.json().catch(() => null);
  const msg = update?.message;
  const text: string = msg?.text ?? '';
  const chatId = msg?.chat?.id != null ? String(msg.chat.id) : null;
  if (!chatId || msg?.chat?.type !== 'private' || typeof text !== 'string') return c.json({ ok: true });
  const command = text.trim();
  const study = c.env.TELEGRAM_STUDY_ENABLED === 'true';
  const start = /^\/start(?:@(\w+))?(?:\s+([\s\S]+))?$/.exec(command);
  if (start?.[1] && start[1].toLowerCase() !== c.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, '').toLowerCase()) {
    return c.json({ ok: true });
  }
  if (!start?.[2]) {
    const action = start ? '/study' : command;
    let exercise = study ? studyReply(action) : null;
    if (exercise && c.env.P17_ENABLED === 'true' && String(msg.from?.id) === chatId && !msg.from?.is_bot) {
      try {
        const id = await studentForChat(c.env.DB,chatId);
        if(id){
          const state=await plan(c.env.DB,id);
          const answer=/^([ABC]) · Day ([1-9]\d?)$/.exec(command);
          const old=/^\/check_(\d+)_([ABC])$/.exec(command);
          if(state && (answer||old)){
            const index=exerciseIndex(old?.[1]??String(Number(answer?.[2])-1));
            const points=index===undefined?0:await saveMinute(c.env.DB,id,index,'ABC'.indexOf(old?.[2]??answer?.[1]??''),'bot');
            exercise.text+=points?'\n\nSaved · +'+points+' XP':'\n\nPractice only · no extra XP.';
          } else if(state) exercise=studyReply(action,state.index);
        }
      } catch { if(exercise) exercise.text+='\n\nSync unavailable. Check your dashboard.'; }
    }
    if (start || exercise) {
      const notifications = 'To connect notifications, open Settings → Notifications in BrillaPrep and use your personal Telegram link.';
      if (start && study && c.env.ENVIRONMENT === 'production' &&
          c.env.TELEGRAM_BOT_USERNAME === 'BrillaPrepCommunityBot') {
        menuReady ??= ensureStudyMenu(c.env);
        if (!(await menuReady)) {
          menuReady = undefined;
          console.warn('Study Minute menu could not be verified');
        }
      }
      const welcome = study
        ? '<b>Welcome to BrillaPrep!</b>\n<i>BECE and WASSCE · One free question a day</i>\n\n<b>Open Study Minute</b> to try today’s question and see the solution. No sign-in needed.\n\n<b>Prefer to stay in chat?</b>\n/quiz  ·  Answer here\n/study  ·  Open today’s exercise'
        : 'Welcome to BrillaPrep! You can receive study notifications here.';
      await telegramApi(c.env, 'sendMessage', {
        chat_id: chatId,
        ...(exercise ?? { reply_markup: { inline_keyboard: [[{ text: 'Open BrillaPrep', url: 'https://brillaprep.org/' }]] } }),
        ...(start ? { text: welcome + '\n\n' + (study ? '<i>' + notifications + '</i>' : notifications) } : {}),
      });
    }
    return c.json({ ok: true });
  }

  const token = start[2];
  const reply = (t: string) => telegramApi(c.env, 'sendMessage', { chat_id: chatId, text: t });
  if (!/^[A-Za-z0-9_-]{22}$/.test(token)) {
    await reply('Invalid link code. Generate a new one from Settings → Notifications in BrillaPrep.');
    return c.json({ ok: true });
  }

  const db = c.env.DB;
  const row = await db.prepare(
    'SELECT token, user_id, expires_at, used_at FROM telegram_link_tokens WHERE token = ?'
  ).bind(token).first<{ user_id: string; expires_at: string; used_at: string | null }>();

  const expired = !row || new Date(row.expires_at) < new Date();
  if (expired) {
    await reply('That link code expired. Generate a new one in Settings.');
    return c.json({ ok: true });
  }

  // Idempotent consume: Telegram redelivers webhooks at least once. Only the
  // first delivery flips used_at (meta.changes === 1).
  const consumed = await db.prepare(
    "UPDATE telegram_link_tokens SET used_at = datetime('now') WHERE token = ? AND used_at IS NULL"
  ).bind(token).run();
  if (consumed.meta.changes === 0) {
    await reply('This link code was already used. Check your connection in Settings.');
    return c.json({ ok: true });
  }

  // chat_id UNIQUE: one Telegram account can only ever earn connect points once.
  const holder = await db.prepare('SELECT user_id FROM telegram_links WHERE chat_id = ?')
    .bind(chatId).first<{ user_id: string }>();
  if (holder && holder.user_id !== row.user_id) {
    await reply('This Telegram account is already linked to a different BrillaPrep account.');
    return c.json({ ok: true });
  }

  const existing = await db.prepare('SELECT user_id FROM telegram_links WHERE user_id = ?')
    .bind(row.user_id).first();
  const link = db.prepare(`
    INSERT INTO telegram_links (user_id, chat_id, username, linked_at, stale)
    VALUES (?, ?, ?, datetime('now'), 0)
    ON CONFLICT(user_id) DO UPDATE SET chat_id = excluded.chat_id,
      username = excluded.username, linked_at = excluded.linked_at, stale = 0
  `).bind(row.user_id, chatId, msg.from?.username ?? null);
  let awarded = false;
  try {
    if (existing) {
      await link.run();
    } else {
      const id = row.user_id;
      const cycle = await getActiveCycleForUser(db, id);
      const receipt = 'pl_' + crypto.randomUUID();
      // The ledger survives failed legacy connections. Only this batch's new
      // receipt can authorise XP, a house bonus or a race crossing.
      const writes = [
        db.prepare(`INSERT INTO points_ledger (id,user_id,points,source,source_ref,cycle_id,is_demo_data)
          SELECT ?,?,?,?,?,?,0 WHERE NOT EXISTS (
            SELECT 1 FROM points_ledger WHERE source='notification_subscribe' AND (user_id=? OR source_ref=?)
          ) AND NOT EXISTS (SELECT 1 FROM telegram_links l WHERE l.user_id=?)`)
          .bind(receipt,id,CONNECT_POINTS,'notification_subscribe',chatId,cycle?.id ?? null,id,chatId,id),
        link,
        db.prepare(`UPDATE users SET xp_points=coalesce(xp_points,0)+?
          WHERE id=? AND EXISTS (SELECT 1 FROM points_ledger WHERE id=?)`).bind(CONNECT_POINTS,id,receipt),
        db.prepare(`INSERT INTO house_points (id,house_id,user_id,points,source,source_id,period,is_demo_data)
          SELECT ?,h.id,p.user_id,p.points,'bonus',p.source_ref,?,0 FROM points_ledger p
          JOIN users u ON u.id=p.user_id JOIN houses h ON h.id=u.house WHERE p.id=?`)
          .bind('hp_'+crypto.randomUUID(),currentPeriod(),receipt),
      ];
      if (cycle) {
        writes.push(
          db.prepare(`INSERT OR IGNORE INTO race_crossings (cycle_id,user_id)
            SELECT ?,? WHERE EXISTS (SELECT 1 FROM points_ledger WHERE id=?)
            AND (SELECT coalesce(sum(points),0) FROM points_ledger WHERE user_id=?
              AND created_at>=? AND created_at<? AND is_demo_data=0)>=?`)
            .bind(cycle.id,id,receipt,id,cycle.starts_at,cycle.ends_at,cycle.target_points),
          db.prepare(`UPDATE race_cycles SET target_hit_at=datetime('now') WHERE id=? AND target_hit_at IS NULL
            AND EXISTS (SELECT 1 FROM points_ledger WHERE id=?)
            AND EXISTS (SELECT 1 FROM race_crossings WHERE cycle_id=? AND user_id=?)`)
            .bind(cycle.id,receipt,cycle.id,id),
        );
      }
      const [credit] = await db.batch(writes);
      awarded = credit.meta.changes === 1;
    }
  } catch {
    console.error('Telegram connection transaction failed');
    await reply('Something went wrong connecting your Telegram. Generate a new link code in Settings and try again.');
    return c.json({ ok: true });
  }
  await reply(awarded ? `Connected! +${CONNECT_POINTS} XP added to your race score 🎉` : 'Telegram reconnected ✅');
  return c.json({ ok: true });
});

// =============================================
// OUTBOUND NOTIFIERS
// =============================================
// All three helpers never throw (catch + console.error) and return whether a
// message was actually sent, so fan-out callers (Task 4 / cron) can wrap them
// in ctx.waitUntil without defensive try/catch at every call site.

// Max bot DMs per user per rolling 24h. The checkRateLimit call itself records
// the send when allowed, so one call = check + consume.
export const NOTIFY_DM_LIMIT: RateLimitConfig = { maxRequests: 3, windowMs: 24 * 60 * 60 * 1000 };

export async function notifyUser(db: D1Database, env: TelegramEnv, userId: string, text: string): Promise<boolean> {
  try {
    const link = await db.prepare('SELECT chat_id FROM telegram_links WHERE user_id = ? AND stale = 0')
      .bind(userId).first<{ chat_id: string }>();
    if (!link) return false;
    const budget = await checkRateLimit(db, userId, 'notify', NOTIFY_DM_LIMIT);
    if (!budget.allowed) return false;
    const res = await telegramApi(env, 'sendMessage', { chat_id: link.chat_id, text });
    if (!res.ok) {
      if (res.status === 403) {
        await db.prepare('UPDATE telegram_links SET stale = 1 WHERE user_id = ?').bind(userId).run();
        console.error('notifyUser: recipient blocked the bot; link marked stale');
      } else {
        console.error(`notifyUser: sendMessage failed with status ${res.status}`);
      }
      return false;
    }
    return true;
  } catch { console.error('notifyUser failed'); return false; }
}

export async function notifySchoolChannel(db: D1Database, env: TelegramEnv, schoolId: string, text: string): Promise<boolean> {
  try {
    const ch = await db.prepare('SELECT channel_id FROM school_channels WHERE school_id = ? AND broken = 0')
      .bind(schoolId).first<{ channel_id: string }>();
    if (!ch) return false;
    const res = await telegramApi(env, 'sendMessage', { chat_id: ch.channel_id, text });
    if (!res.ok) {
      if (res.status === 400 || res.status === 403) {
        await db.prepare('UPDATE school_channels SET broken = 1 WHERE school_id = ?').bind(schoolId).run();
        const admins = await db.prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1")
          .bind().all<{ id: string }>();
        for (const a of admins.results) {
          await createNotification(db, a.id, 'system', 'Telegram school channel broken',
            `The Telegram channel for school ${schoolId} rejected a post. Re-add the bot as admin, then re-save the channel.`,
            { icon: 'alert-triangle', link: '/admin/schools' });
        }
      }
      console.error(`notifySchoolChannel: post failed with status ${res.status}`);
      return false;
    }
    return true;
  } catch { console.error('notifySchoolChannel failed'); return false; }
}

export async function notifyPlatformChannel(env: TelegramEnv, text: string): Promise<boolean> {
  try {
    if (!env.TELEGRAM_PLATFORM_CHANNEL_ID) return false;
    const res = await telegramApi(env, 'sendMessage', { chat_id: env.TELEGRAM_PLATFORM_CHANNEL_ID, text });
    if (!res.ok) console.error(`notifyPlatformChannel: post failed (status ${res.status})`);
    return res.ok;
  } catch { console.error('notifyPlatformChannel failed'); return false; }
}
