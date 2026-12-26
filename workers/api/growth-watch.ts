// Fixed one-off pilot. Never re-arm on deploy or on KV expiry.
export const start = Date.parse('2026-12-26T13:20:00Z');
const hour = 3600000;
const day = 24 * hour;
const end = start + 7 * day;
export const watchKey = 'growth:20261226:v1';
type Send = (subject: string, body: string, key: string) => Promise<boolean>;
type Metrics = Record<string, number>;
type Snapshot = { through: number; delivered: number; week: Metrics; previous: Metrics; latest?: string };

// Calendar activity and new-student conversions are distinct. Only totals leave D1.
export const growthSQL = `WITH
  members AS (
    SELECT id, datetime(created_at) joined FROM users
    WHERE role='student' AND coalesce(is_demo,0)=0 AND datetime(created_at) < datetime(?2)
  ),
  practice AS (
    SELECT user_id, count(*) sessions, count(DISTINCT date(completed_at)) days
    FROM practice_sessions WHERE questions_count>0 AND coalesce(is_demo_data,0)=0
      AND datetime(completed_at)>=datetime(?1) AND datetime(completed_at)<datetime(?2)
    GROUP BY user_id
  ),
  trials AS (
    SELECT user_id,min(datetime(started_at)) trial FROM user_trials
    WHERE datetime(started_at)>=datetime(?1) AND datetime(started_at)<datetime(?2)
    GROUP BY user_id
  ),
  paid AS (
    SELECT user_id,min(datetime(settlement_applied_at)) first_paid,
      max(datetime(settlement_applied_at)) latest_paid
    FROM payment_transactions
    WHERE plan_type='student' AND reference GLOB 'SUB_*' AND status='success'
      AND datetime(settlement_applied_at)<datetime(?2)
      AND CASE WHEN json_valid(metadata) THEN coalesce(json_extract(metadata,'$.oneOffLiveTest'),0)=0 ELSE 1 END
    GROUP BY user_id
  ),
  learners AS (
    SELECT count(CASE WHEN joined>=datetime(?1) THEN 1 END) registrations,
      count(sessions) active, coalesce(sum(sessions),0) sessions,
      count(CASE WHEN days>1 THEN 1 END) returning_students,
      count(CASE WHEN joined>=datetime(?1) THEN sessions END) activated,
      count(trial) trials, count(CASE WHEN first_paid>=trial THEN 1 END) trial_buyers,
      count(CASE WHEN latest_paid>=datetime(?1) THEN 1 END) buyers,
      count(CASE WHEN first_paid>=datetime(?1) THEN 1 END) first_buyers,
      count(CASE WHEN joined>=datetime(?1) AND first_paid>=joined THEN 1 END) new_student_buyers
    FROM members m LEFT JOIN practice p ON p.user_id=m.id
    LEFT JOIN trials t ON t.user_id=m.id LEFT JOIN paid b ON b.user_id=m.id
  ),
  browsers AS (
    SELECT count(*) visits,
      count(CASE WHEN started<datetime(?2) THEN 1 END) starts,
      count(CASE WHEN finished<datetime(?2) THEN 1 END) finishes,
      count(CASE WHEN finished<=joined THEN 1 END) registered_after_check
    FROM growth_visits v LEFT JOIN members m ON v.student=m.id
    WHERE first_seen>=datetime(?1) AND first_seen<datetime(?2)
  ) SELECT * FROM browsers CROSS JOIN learners`;

function format(m: Metrics) {
  const rate = (n: number, d: number) => d ? n+'/'+d+' ('+(100*n/d).toFixed(1)+'%)' : 'n/a';
  return [
    'First visits (browsers): '+m.visits+' | readiness starts: '+m.starts+' | finishes: '+m.finishes,
    'Check completion: '+rate(m.finishes,m.starts)+' | registered after check: '+rate(m.registered_after_check,m.finishes),
    'Student registrations: '+m.registrations+' | practiced: '+rate(m.activated,m.registrations)+' | paid: '+rate(m.new_student_buyers,m.registrations),
    'Practicing students: '+m.active+' | sessions: '+m.sessions+' | practiced on multiple UTC dates: '+m.returning_students,
    'Trials started: '+m.trials+' | converted: '+rate(m.trial_buyers,m.trials),
    'Settled buyers: '+m.buyers+' | first-time buyers: '+m.first_buyers,
  ].join('\n');
}

export async function runGrowthWatch(db: D1Database, kv: KVNamespace, at: number, send: Send) {
  // One day of delivery grace; no events after end enter the report.
  if (at < start || at >= end + day) return;
  const iso = (t: number) => new Date(t).toISOString();
  const read = async (from: number, to: number) => {
    const row = await db.prepare(growthSQL).bind(iso(from),iso(to)).first<Metrics>();
    if (!row || !Number.isInteger(row.visits)) throw Error('Missing growth totals');
    return row;
  };
  const last = await kv.get<Snapshot>(watchKey,'json');
  if (last?.delivered === 7 || (last && last.through >= at)) return;
  const delivered = last?.delivered ?? 0;
  const due = delivered < Math.floor((at-start)/day);
  const through = Math.min(end, start + Math.floor((at-start)/hour)*hour);
  if (!due && last && through <= last.through) return;
  const previous = last?.previous ?? await read(start-7*day,start);
  const week = await read(start,through);
  const next: Snapshot = {through,delivered,week,previous,latest:last?.latest};
  if (due) {
    const n = delivered+1;
    const cutoff = start+n*day;
    const today = await read(cutoff-day,cutoff);
    const cumulative = through===cutoff ? week : await read(start,cutoff);
    const title = 'BrillaPrep | Student growth '+n+'/7'+(n===7?' — final':'');
    const body = [
      '24 hours ending '+iso(cutoff),format(today),
      'Since '+iso(start)+' through this cutoff',format(cumulative),
      ...(n===7 ? ['Previous 7 days (readiness tracking incomplete)',format(previous)] : []),
      'First-visit cohorts only for readiness. Conversions count within each window; later conversions may not yet appear.',
      'Practice excludes demos. Buyers require successful settlement; flagged one-off tests excluded. No automatic action.',
    ].join('\n\n');
    if (!await send(title,body,watchKey+'-day-'+n)) throw Error('Growth report not accepted');
    next.delivered=n;
    next.latest=body;
  }
  await kv.put(watchKey,JSON.stringify(next),{expirationTtl:30*86400});
  console.log('Growth checkpoint',iso(through),next.delivered);
}
