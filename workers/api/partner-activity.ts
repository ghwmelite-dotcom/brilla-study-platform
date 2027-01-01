// Accra uses UTC year-round. Count each event on its own day, including
// first payments by people who signed up before the reporting period.
export const activitySql = `
WITH params(owner, today) AS (VALUES (?, date(?))),
dates AS (SELECT owner, today, date(today, '-13 days') AS first FROM params),
settled AS (
 SELECT r.id AS referral, r.affiliate_id AS owner, p.id AS payment,
        date(p.settlement_applied_at) AS day
 FROM affiliate_referrals r
 JOIN dates d ON d.owner = r.affiliate_id
 JOIN payment_transactions p ON p.id = r.first_payment_id AND p.user_id = r.referred_user_id
 WHERE p.status = 'success' AND p.settlement_applied_at IS NOT NULL AND p.refunded_at IS NULL
),
events(day, clicks, signups, payments, pesewas) AS (
 SELECT date(clicked_at), 1, 0, 0, 0 FROM affiliate_clicks JOIN dates ON affiliate_id = owner
 WHERE clicked_at >= dates.first
 UNION ALL
 SELECT date(signup_at), 0, 1, 0, 0 FROM affiliate_referrals JOIN dates ON affiliate_id = owner
 WHERE signup_at >= dates.first
 UNION ALL
 SELECT day, 0, 0, 1, 0 FROM settled
 UNION ALL
 SELECT date(coalesce(c.approved_at,c.created_at)), 0, 0, 0, CAST(round(c.amount * 100) AS INTEGER)
 FROM affiliate_commissions c JOIN settled s
 ON c.referral_id=s.referral AND c.transaction_id=s.payment AND c.affiliate_id=s.owner
 WHERE c.status IN ('approved','paid')
)
SELECT day, sum(clicks) AS clicks, sum(signups) AS signups, sum(payments) AS payments, sum(pesewas) AS pesewas
FROM events CROSS JOIN dates WHERE day BETWEEN dates.first AND dates.today
GROUP BY day ORDER BY day`

type Activity = {day:string; clicks:number; signups:number; payments:number; pesewas:number}

export async function partnerActivity(db:D1Database, owner:string, asOf=new Date()) {
  const {results} = await db.prepare(activitySql).bind(owner,asOf.toISOString()).all<Activity>()
  const byDate = new Map(results.map(row=>[row.day,row]))
  return Array.from({length:14},(_,i)=>{
    const day=new Date(asOf.getTime()-(13-i)*86400000).toISOString().slice(0,10)
    return byDate.get(day) ?? {day,clicks:0,signups:0,payments:0,pesewas:0}
  })
}
