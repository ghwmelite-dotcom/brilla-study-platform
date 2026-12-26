type Send = (email: string, title: string, html: string, key: string) => Promise<boolean>;
type Due = { id: string; expiry: string; days: number; delivery: string; email: string | null };

// Only the current, settled individual grant. A seat, trial, refund or superseded
// payment must never generate a personal renewal request.
const currentGrant = `
  SELECT u.id, u.subscription_expires_at expiry,
    CASE WHEN u.email_verified=1 THEN nullif(trim(u.email),'') END email
  FROM users u JOIN subscription_tiers t ON t.id=u.subscription_tier_id
  WHERE u.role='student' AND u.status='approved' AND u.is_active=1
    AND coalesce(u.is_demo,0)=0 AND t.user_type='student' AND t.id<>'tier_free'
    AND EXISTS (SELECT 1 FROM payment_transactions p
      WHERE p.user_id=u.id AND p.plan_id=t.id AND p.status='success'
      AND p.settlement_applied_at IS NOT NULL AND p.paystack_subscription_code IS NULL
      AND p.refunded_at IS NULL
      AND CASE WHEN json_valid(p.metadata) THEN
        CASE WHEN json_type(p.metadata,'$.grantedExpiry') IS NOT NULL
          THEN json_extract(p.metadata,'$.grantedExpiry')=u.subscription_expires_at
          ELSE
            -- Pre-#66 grants used JS month/year rollover. D1 recorded settlement
            -- at second precision just after the Worker computed the expiry.
            json_type(p.metadata)='object' AND p.plan_type='student'
            AND p.settlement_source IN ('callback','webhook','reconciliation')
            AND p.settlement_applied_at < '2026-12-26 00:44:26'
            AND abs(unixepoch(u.subscription_expires_at) - unixepoch(p.settlement_applied_at,
              CASE p.billing_cycle WHEN 'monthly' THEN '+1 month' WHEN 'yearly' THEN '+1 year' END)) <= 1
            AND NOT EXISTS (SELECT 1 FROM payment_transactions other
              WHERE other.user_id=u.id AND other.id<>p.id
                AND other.status IN ('success','refunded')
                AND julianday(coalesce(other.settlement_applied_at,other.created_at))>=julianday(p.settlement_applied_at))
            AND NOT EXISTS (SELECT 1 FROM payment_webhook_receipts r
              WHERE r.transaction_reference=p.reference AND r.event_type LIKE 'refund.%')
        END
      END)
`;

export async function sendStudentRenewalReminders(db: D1Database, send?: Send, now = new Date()) {
  const counts = { notifications: 0, emails: 0, failed: 0 };
  // Six-hour scheduler; each milestone has a 24-hour catch-up window.
  const due = await db.prepare(`
    WITH grants AS (${currentGrant}), windows AS (
      SELECT *, julianday(expiry)-julianday(?) delta FROM grants
    ), stages AS (
      SELECT *, CASE WHEN delta>6 AND delta<=7 THEN 7 WHEN delta>2 AND delta<=3 THEN 3
        WHEN delta>0 AND delta<=1 THEN 1 WHEN delta>-1 AND delta<=0 THEN 0 END days
      FROM windows
    ), notices AS (
      SELECT *, 'renew:'||id||':'||expiry||':'||days delivery FROM stages WHERE days IS NOT NULL
    )
    SELECT * FROM notices WHERE
      NOT EXISTS(SELECT 1 FROM reminder_history WHERE id=delivery||':app')
      OR (?=1 AND email IS NOT NULL AND NOT EXISTS(SELECT 1 FROM reminder_history WHERE id=delivery||':email'))
    ORDER BY expiry,id LIMIT 40
  `).bind(now.toISOString(), send ? 1 : 0).all<Due>();
  for (const row of due.results) {
    const { id, expiry, days, delivery } = row;
    const date = new Date(expiry).toLocaleString('en-GB', {
      timeZone: 'Africa/Accra', dateStyle: 'long', timeStyle: 'short',
    });
    const title = days ? `Student plan expires in ${days} day${days === 1 ? '' : 's'}` : 'Your student plan has expired';
    const message = `Your Brilla Prep access ${days ? 'expires' : 'expired'} on ${date} GMT. No automatic charge. ${days ? 'Renew manually after expiry.' : 'Choose a plan to renew.'}`;
    const appId = delivery + ':app';
    const emailId = delivery + ':email';
    const history = (key: string, channel: string) => db.prepare(`
      INSERT INTO reminder_history (id,user_id,reminder_type,channel,title,message)
      VALUES (?,?,'custom',?,?,?) ON CONFLICT(id) DO NOTHING
    `).bind(key,id,channel,title,message);
    const current = await db.prepare(`
      SELECT email FROM (${currentGrant}) WHERE id=? AND expiry=?
    `).bind(id,expiry).first<{ email: string | null }>();
    if (!current) continue;
    const [notice] = await db.batch([
      db.prepare(`INSERT INTO notifications (id,user_id,type,title,message,link)
        SELECT ?,?,'reminder',?,?,'/pricing'
        WHERE NOT EXISTS(SELECT 1 FROM reminder_history WHERE id=?)
        ON CONFLICT(id) DO NOTHING`).bind(appId,id,title,message,appId),
      history(appId,'in_app'),
    ]);
    counts.notifications += notice.meta.changes;
    if (!send || !current.email || await db.prepare('SELECT 1 FROM reminder_history WHERE id=?').bind(emailId).first()) continue;
    const html = `<p>${message}</p><p><a href="https://brillaprep.org/pricing">${days ? 'View plans' : 'Renew subscription'}</a></p>`;
    if (await send(current.email, title, html, emailId)) {
      await history(emailId,'email').run();
      counts.emails++;
    } else counts.failed++;
  }
  return counts;
}
