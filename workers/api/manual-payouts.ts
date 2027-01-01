import { telegramApi, type TelegramEnv } from './telegram';

type AlertEnv = TelegramEnv & { STUDIO_TELEGRAM_HANDLE?: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const receiptFormat = /^[A-Z0-9][A-Z0-9-]{5,49}$/;
const minimum = 100;
const maximum = 10_000;

export async function reservePayout(db: D1Database, user: string, data: Record<string,unknown>) {
  const {amount,provider,ending,requestId} = data;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < minimum ||
      amount > maximum || Number(amount.toFixed(2)) !== amount ||
      typeof provider !== 'string' || !['mtn','vodafone','airteltigo'].includes(provider) ||
      typeof ending !== 'string' || !/^\d{4}$/.test(ending) ||
      typeof requestId !== 'string' || !uuid.test(requestId)) return 'invalid';
  const id = crypto.randomUUID();
  const key = user + '/' + requestId.toLowerCase();
  // D1 executes the batch as a transaction. Only a newly inserted server ID can
  // reserve funds. A replay, stale wallet, daily limit or pending request inserts nothing.
  const [created] = await db.batch([
    db.prepare(`INSERT INTO affiliate_payouts
      (id,affiliate_id,amount,mobile_money_number,mobile_money_provider,status)
      SELECT ?,a.id,?,a.mobile_money_number,a.mobile_money_provider,'pending'
      FROM affiliate_profiles a WHERE a.user_id=? AND a.is_active=1
      AND ROUND(a.available_earnings,2)>=? AND a.mobile_money_provider=?
      AND a.mobile_money_number GLOB '0[235][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
      AND substr(a.mobile_money_number,-4)=?
      AND NOT EXISTS (SELECT 1 FROM manual_payout_reviews WHERE request_key=?)
      AND NOT EXISTS (SELECT 1 FROM affiliate_payouts WHERE affiliate_id=a.id AND status IN ('pending','processing'))
      AND (SELECT COUNT(*) FROM affiliate_payouts WHERE affiliate_id=a.id AND requested_at>datetime('now','-1 day'))<3`)
      .bind(id,amount,user,amount,provider,ending,key),
    db.prepare(`UPDATE affiliate_profiles SET available_earnings=ROUND(available_earnings-?,2)
      WHERE id=(SELECT affiliate_id FROM affiliate_payouts WHERE id=?)`).bind(amount,id),
    db.prepare('INSERT INTO manual_payout_reviews(payout_id,request_key) SELECT id,? FROM affiliate_payouts WHERE id=?').bind(key,id),
  ]);
  return created.meta.changes === 1 ? id : 'unavailable';
}

export async function decidePayout(db:D1Database, id:string, admin:string, data:Record<string,unknown>) {
  const paid = data.action === 'paid';
  const receipt = typeof data.receipt === 'string' ? data.receipt.trim().toUpperCase() : '';
  if (!admin || !uuid.test(id) || (paid ? !receiptFormat.test(receipt) : data.action !== 'decline' || receipt) ||
      data.confirmed !== true) return 'invalid';
  const decision = crypto.randomUUID();
  const [claimed] = await db.batch([
    db.prepare(`UPDATE manual_payout_reviews SET decision_id=?,decided_by=?,decided_at=CURRENT_TIMESTAMP,receipt=?
      WHERE payout_id=? AND decision_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM manual_payout_reviews WHERE receipt=?)
      AND EXISTS (SELECT 1 FROM affiliate_payouts p WHERE p.id=? AND p.status='pending'
        AND p.paystack_transfer_code IS NULL AND p.refund_applied_at IS NULL)`)
      .bind(decision,admin,paid ? receipt : null,id,paid ? receipt : null,id),
    db.prepare(`UPDATE affiliate_profiles SET
      available_earnings=ROUND(available_earnings + CASE WHEN ?=1 THEN 0 ELSE
        (SELECT amount FROM affiliate_payouts WHERE id=?) END,2),
      last_payout_at=CASE WHEN ?=1 THEN CURRENT_TIMESTAMP ELSE last_payout_at END
      WHERE id=(SELECT p.affiliate_id FROM affiliate_payouts p JOIN manual_payout_reviews r ON r.payout_id=p.id WHERE r.decision_id=?)`)
      .bind(Number(paid),id,Number(paid),decision),
    db.prepare(`UPDATE affiliate_payouts SET status=?,processed_at=CURRENT_TIMESTAMP,
      failure_reason=?,refund_applied_at=CASE WHEN ?=1 THEN NULL ELSE CURRENT_TIMESTAMP END
      WHERE id=(SELECT payout_id FROM manual_payout_reviews WHERE decision_id=?)`)
      .bind(paid?'completed':'failed',paid?null:'Declined. Reserved earnings returned.',Number(paid),decision),
  ]);
  return claimed.meta.changes === 1 ? 'recorded' : 'conflict';
}

type Chat = { id?:number; type?:string; username?:string };
type Reply = { ok?:boolean; result?:Chat & {chat?:Chat; message_id?:number} };
const maxRetrySeconds = 3600;
const reviewUrl = 'https://brillaprep.org/admin/affiliates?tab=payouts';

export async function alertPayout(env:AlertEnv,id:string) {
  const username = env.STUDIO_TELEGRAM_HANDLE?.trim().toLowerCase();
  if (env.ENVIRONMENT !== 'production' || !username || !env.TELEGRAM_BOT_TOKEN) return false;
  const db = env.DB;
  // Claim an expiring lease before any network call. A scheduled retry can recover
  // from an interrupted request. No name, phone, bank details or receipt go to Telegram.
  const lease = await db.prepare(`UPDATE manual_payout_reviews SET attempts=attempts+1,
    retry_at=unixepoch()+MIN(?,300*(1 << MIN(attempts,4)))
    WHERE payout_id=? AND alerted_at IS NULL AND retry_at<=unixepoch() RETURNING attempts`)
    .bind(maxRetrySeconds,id).first<{attempts:number}>();
  if (!lease) return false;
  const row = await db.prepare(`SELECT t.chat_id,p.amount,p.requested_at,p.status FROM affiliate_payouts p
    JOIN studio_telegram t ON t.singleton=1 AND t.enabled=1 AND t.confirmed=1 WHERE p.id=?`)
    .bind(id).first<{chat_id:string;amount:number;requested_at:string;status:string}>();
  if (!row || !/^\d+$/.test(row.chat_id)) return false;
  const matches = (chat?:Chat) => chat?.type==='private' && String(chat.id)===row.chat_id &&
    chat.username?.toLowerCase()===username;
  const lookup = await telegramApi(env,'getChat',{chat_id:row.chat_id});
  const recipient = lookup.result as Reply | undefined;
  if (!lookup.ok || !recipient?.ok || !matches(recipient.result)) return false;
  const text = ['Brilla Prep · Withdrawal request', 'GH₵'+row.amount.toFixed(2)+' · '+row.status,
    'Requested '+row.requested_at+' GMT', 'Reference '+id,
    'Check the current status and verify the wallet in Admin before paying manually.'].join('\n');
  const sent = await telegramApi(env,'sendMessage',{chat_id:row.chat_id,text,protect_content:true,
    reply_markup:{inline_keyboard:[[{text:'Review withdrawals',url:reviewUrl}]]}});
  const answer = sent.result as Reply | undefined;
  if (!sent.ok || !answer?.ok || !answer.result?.message_id || !matches(answer.result.chat)) return false;
  await db.prepare('UPDATE manual_payout_reviews SET alerted_at=CURRENT_TIMESTAMP WHERE payout_id=? AND attempts=?')
    .bind(id,lease.attempts).run();
  return true;
}

export async function retryPayoutAlerts(env:AlertEnv) {
  const due = await env.DB.prepare(`SELECT payout_id FROM manual_payout_reviews
    WHERE alerted_at IS NULL AND retry_at<=unixepoch() ORDER BY retry_at LIMIT 5`).all<{payout_id:string}>();
  for (const row of due.results) await alertPayout(env,row.payout_id);
}
