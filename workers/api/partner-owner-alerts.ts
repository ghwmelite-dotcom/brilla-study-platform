import { telegramApi, type TelegramEnv } from './telegram';

type OwnerEnv = TelegramEnv & { STUDIO_TELEGRAM_HANDLE?: string };
type Chat = { id?: number; type?: string; username?: string };
type Reply = { ok?: boolean; result?: Chat & { chat?: Chat; message_id?: number } };
type Milestone = 'registered' | 'claimed' | 'premium' | 'signed';
type Kind = Milestone | 'test';
type EventInfo = {
  chat_id: string; name: string | null; happened_at: string;
  preference: string | null; trial_end: string | null; state: string | null;
};
const adminUrl = 'https://brillaprep.org/admin/affiliates';
const retryLimitSeconds = 3600;
const batchSize = 5;

function displayName(value: string | null) {
  // User input is plain text. Suppress contact details, links, control characters and long names.
  const label = value?.trim();
  return label && /^[\p{L}\p{M} '\u2019-]{1,64}$/u.test(label) ? label : 'Partner account';
}

function message(kind: Kind, event: EventInfo) {
  const time = event.happened_at.slice(0,16) + ' Accra';
  if (kind === 'test') return [
    'TEST · Brilla Prep Partner Hub',
    'Your private Telegram alerts are connected.',
    'Registration · Invitation claimed · Premium activated · Agreement signed',
    time, 'Test only. No partner action took place.',
  ].join('\n');
  const label = event.preference === 'independent' ? 'Independent affiliate' : 'Official partner';
  const details: Record<Milestone, string[]> = {
    registered: [label + ' registered', 'Registration only. Email verification is separate.'],
    claimed: ['Invitation claimed', 'The offer is linked to the verified account.'],
    premium: ['Complimentary Premium activated', event.trial_end
      ? 'Access ends ' + event.trial_end.slice(0,16).replace('T',' ') + ' Accra.'
      : 'Check access dates in Partner Hub.'],
    signed: ['Partner signed the agreement', event.state === 'signed'
      ? 'Review the agreement before countersigning.' : 'Check the latest agreement status in Admin.'],
  };
  const [title, next] = details[kind];
  return ['Brilla Prep · Partner Hub', title, displayName(event.name), time, next].join('\n');
}

function recipient(env: OwnerEnv) {
  const handle = env.STUDIO_TELEGRAM_HANDLE?.trim().toLowerCase();
  return env.ENVIRONMENT === 'production' && env.TELEGRAM_BOT_TOKEN &&
    handle && /^[a-z0-9_]{5,32}$/.test(handle) ? handle : undefined;
}

async function deliver(env: OwnerEnv, kind: Kind, source: string) {
  const owner = recipient(env);
  if (!owner) return;
  const db = env.DB;
  // Race-safe lease shared by the request and cron. A dropped Worker can be retried.
  const lease = await db.prepare(`UPDATE partner_owner_alerts SET attempts=attempts+1,
    retry_at=unixepoch()+MIN(?,300*(1 << MIN(attempts,4)))
    WHERE kind=? AND source_id=? AND delivered_at IS NULL AND retry_at<=unixepoch()
      AND (kind<>'test' OR attempts=0)
    RETURNING attempts`).bind(retryLimitSeconds,kind,source).first<{attempts:number}>();
  if (!lease) return;
  const event = await db.prepare(`SELECT t.chat_id,u.name,a.happened_at,e.preference,p.trial_end,p.state
    FROM partner_owner_alerts a
    JOIN studio_telegram t ON t.singleton=1 AND t.enabled=1 AND t.confirmed=1
    LEFT JOIN users u ON u.id=a.user_id
    LEFT JOIN partner_entries e ON e.user_id=a.user_id
    LEFT JOIN partner_pilots p ON p.id=a.source_id AND p.user_id=a.user_id
    WHERE a.kind=? AND a.source_id=? AND a.delivered_at IS NULL`)
    .bind(kind,source).first<EventInfo>();
  if (!event || !/^[1-9]\d+$/.test(event.chat_id)) return;
  const matches = (chat?: Chat) => chat?.type === 'private' && String(chat.id) === event.chat_id &&
    chat.username?.toLowerCase() === owner;
  const lookup = await telegramApi(env,'getChat',{chat_id:event.chat_id});
  const target = lookup.result as Reply | undefined;
  if (!lookup.ok || !target?.ok || !matches(target.result)) return;
  const sent = await telegramApi(env,'sendMessage',{
    chat_id:event.chat_id, text:message(kind,event), protect_content:true,
    link_preview_options:{is_disabled:true},
    reply_markup:{inline_keyboard:[[{text:'Open partner admin',url:adminUrl}]]},
  });
  const receipt = sent.result as Reply | undefined;
  if (!sent.ok || !receipt?.ok || !receipt.result?.message_id || !matches(receipt.result.chat)) return;
  await db.prepare(`UPDATE partner_owner_alerts SET delivered_at=CURRENT_TIMESTAMP
    WHERE kind=? AND source_id=? AND attempts=? AND delivered_at IS NULL`)
    .bind(kind,source,lease.attempts).run();
}

export async function dispatchPartnerAlert(env: OwnerEnv, kind: Milestone, source: string,
  schedule: (task: Promise<void>) => void) {
  if (!recipient(env)) return;
  const task = deliver(env,kind,source).catch(() => console.error('Partner alert deferred'));
  try { schedule(task); } catch { await task; }
}

export async function retryPartnerAlerts(env: OwnerEnv) {
  if (!recipient(env)) return;
  const due = await env.DB.prepare(`SELECT kind,source_id FROM partner_owner_alerts
    WHERE delivered_at IS NULL AND retry_at<=unixepoch() AND (kind<>'test' OR attempts=0)
    ORDER BY retry_at,happened_at,rowid LIMIT ?`).bind(batchSize).all<{kind:Kind;source_id:string}>();
  for (const row of due.results) {
    await deliver(env,row.kind,row.source_id).catch(() => console.error('Partner alert deferred'));
  }
}
