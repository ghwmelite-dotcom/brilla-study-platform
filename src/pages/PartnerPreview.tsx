import { useState } from 'react';
import { ArrowUpRight, ChevronRight, Info, Wallet } from 'lucide-react';
import tiers from '@/config/affiliate-tiers.json';
import { manualPayoutEstimate } from '@/config/partnerPayout';
import './partner-preview.css';

const tier = tiers[0];
const minimum = 100;
const prices = [50, 480];
const cash = (amount: number) =>
  'GH₵' + amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const metrics = {
  visits: 'Link visits',
  signups: 'Sign-ups',
  paid: 'Paid referrals',
  earned: 'Commission',
};
type Metric = keyof typeof metrics;
const dayLabel = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });
const signups = [1, 2, 0, 1, 1, 0, 2, 1, 0, 1, 0, 1, 2, 0];
const days = [8, 14, 6, 5, 10, 7, 16, 9, 6, 8, 4, 11, 9, 7].map((visits, i) => {
  const paid = Number([3, 6, 12].includes(i));
  const date = new Date(Date.now() - (13 - i) * 86400000);
  return { date, visits, signups: signups[i], paid, earned: (paid * prices[0] * tier.rate) / 100 };
});
const total = (metric: Metric) => days.reduce((sum, d) => sum + d[metric], 0);
const available = total('earned');
const pilot = [
  'Agree the rate and terms in writing. Test your link, then share one approved quiz on day 1.',
  'On day 7, remind learners to try 10 free questions. Use the same tracked link and disclosure.',
  'On day 14, review registrations, paid referrals and earnings together. A later first payment can still qualify.',
];

export default function PartnerPreview() {
  const [metric, choose] = useState<Metric>('visits');
  const [index, focusDay] = useState(days.length - 1);
  const [plan, setPlan] = useState(0);
  const peak = Math.max(1, ...days.map((d) => d[metric]));
  const label = (value: number) => (metric === 'earned' ? cash(value) : String(value));
  const commission = (prices[plan] * tier.rate) / 100;
  return (
    <main id="main-content" className="bp-partners">
      <header>
        <a href="/" className="bp-name">
          <img src="/branding/logo.svg" width="34" height="34" alt="" />
          Brilla Prep
        </a>
        <span>Partners</span>
        <a className="bp-link" href="/readiness">
          Try free practice <ArrowUpRight size={17} />
        </a>
      </header>
      <div className="bp-title">
        <div>
          <div className="bp-kicker">INTERACTIVE PREVIEW / SAMPLE DATA</div>
          <h1>Partner dashboard</h1>
          <p>Explore 14 days of sample results. Your agreement sets your posting schedule.</p>
          <a className="bp-link" href="/register?affiliate=true">Join as a partner or affiliate <ArrowUpRight size={17} /></a><br />
          <a className="bp-link" href="/affiliate">Open my Partner Hub <ArrowUpRight size={17} /></a>
        </div>
        <a className="bp-outline" href="#pilot">
          Example partnership <ChevronRight size={17} />
        </a>
      </div>
      <div className="bp-grid">
        <div className="bp-main">
          <section className="bp-sheet">
            <div className="bp-line">
              <h2>Last 14 days</h2>
              <span>
                {dayLabel(days[0].date)} – {dayLabel(days[13].date)} · Accra
              </span>
            </div>
            <div className="bp-metrics">
              {(Object.keys(metrics) as Metric[]).map((k) => (
                <button
                  key={k}
                  aria-pressed={metric === k}
                  onClick={() => {
                    choose(k);
                    focusDay(13);
                  }}
                >
                  {metrics[k]}
                  <strong>{k === 'earned' ? cash(total(k)) : total(k)}</strong>
                </button>
              ))}
            </div>
            <div className="bp-line bp-sub">
              <strong>{metrics[metric]}</strong>
              <output>
                {dayLabel(days[index].date)} · {label(days[index][metric])}
              </output>
            </div>
            <div className="bp-plot" role="group" aria-label={metrics[metric] + ' by day'}>
              {days.map((d, i) => (
                <button
                  key={i}
                  aria-label={dayLabel(d.date) + ' · ' + label(d[metric])}
                  aria-pressed={i === index}
                  onFocus={() => focusDay(i)}
                  onClick={() => focusDay(i)}
                  onMouseEnter={() => focusDay(i)}
                >
                  <span style={{ height: (100 * d[metric]) / peak + '%' }} />
                </button>
              ))}
            </div>
            <div className="bp-axis">
              {days.map((d, i) => (
                <span key={i}>{i % 2 === 0 ? d.date.getUTCDate() : ''}</span>
              ))}
            </div>
            <p className="bp-note">
              Select a metric and a day to inspect it. Paid referrals count approved first payments,
              including those from earlier sign-ups.
            </p>
            <details>
              <summary>View all 14 days</summary>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Visits</th>
                    <th>Sign-ups</th>
                    <th>Paid</th>
                    <th>GHS</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d, i) => (
                    <tr key={i}>
                      <th scope="row">{dayLabel(d.date)}</th>
                      <td>{d.visits}</td>
                      <td>{d.signups}</td>
                      <td>{d.paid}</td>
                      <td>{d.earned.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
          <section className="bp-sheet">
            <h2>Sample commissions</h2>
            <p className="bp-note">Three students bought the monthly plan using the same referral code.</p>
            {days
              .filter((d) => d.paid)
              .reverse()
              .map((d) => (
                <div className="bp-row" key={d.date.toISOString()}>
                  <div>
                    <b>{dayLabel(d.date)} · Monthly</b>
                    <small>
                      {tier.rate}% of {cash(prices[0])}
                    </small>
                  </div>
                  <div>
                    <b>{cash(d.earned)}</b>
                    <small>Approved</small>
                  </div>
                </div>
              ))}
          </section>
          <section className="bp-sheet" id="pilot">
            <h2>Example partnership</h2>
            <p className="bp-note">Illustrative campaign · Your agreed terms may differ. Earnings are not guaranteed.</p>
            {pilot.map((t, i) => (
              <p className="bp-step" key={t}>
                <b>{i + 1}</b>
                {t}
              </p>
            ))}
            <details>
              <summary>What should I disclose?</summary>
              <p>
                Use the platform’s paid partnership label. Before the link, say “Ad • I may earn a
                commission if you use my link to sign up and buy a Brilla Prep subscription.”
              </p>
            </details>
            <details>
              <summary>Which payments count?</summary>
              <p>
                A new learner must register with your code. Their first settled individual subscription can
                earn commission at your applicable tier. Trials, renewals, school plans and duplicate or
                refunded payments are excluded. Flagged payments need review.
              </p>
            </details>
            <details>
              <summary>How are results tracked?</summary>
              <p>
                One personal link connects sign-ups to your code across posts. Compare the opening totals,
                day 7 and day 14. A visit alone earns no commission. Ask Brilla Prep to review any
                differences before settling the report.
              </p>
            </details>
          </section>
        </div>
        <aside>
          <section className="bp-wallet">
            <div className="bp-line">
              <span>
                <Wallet size={19} /> Sample balance
              </span>
              <b>{tier.rank}</b>
            </div>
            <strong>{cash(available)}</strong>
            <progress value={available} max={minimum} aria-label="Withdrawal threshold" />
            <p>{cash(minimum - available)} to the GH₵100 minimum</p>
            <div className="bp-line">
              <span>Under review</span>
              <b>{cash(0)}</b>
            </div>
            <div className="bp-line">
              <span>Total earned</span>
              <b>{cash(available)}</b>
            </div>
          </section>
          <section className="bp-sheet">
            <h2>Commission calculator</h2>
            <p className="bp-note">One new student at {tier.rate}% · illustrative prices</p>
            <div className="bp-toggle">
              {['Monthly', 'Yearly'].map((v, i) => (
                <button key={v} aria-pressed={plan === i} onClick={() => setPlan(i)}>
                  {v}
                </button>
              ))}
            </div>
            <div className="bp-line">
              <span>First payment</span>
              <b>{cash(prices[plan])}</b>
            </div>
            <div className="bp-line">
              <span>Your commission</span>
              <b aria-live="polite">{cash(commission)}</b>
            </div>
            <a href="/pricing" className="bp-link">
              Check student prices <ArrowUpRight size={16} />
            </a>
          </section>
          <section className="bp-sheet">
            <h2>Mobile Money</h2>
            <p className="bp-note">
              The withdrawal minimum is GH₵100 in available earnings. Smaller balances carry
              forward. {manualPayoutEstimate}
            </p>
            <p className="bp-sample">
              <Info size={18} />
              Preview only. Withdrawals are disabled.
            </p>
          </section>
        </aside>
      </div>
    </main>
  );
}
