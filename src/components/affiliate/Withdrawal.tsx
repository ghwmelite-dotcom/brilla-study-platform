import { useRef, useState } from 'react';
import { fetchWithAuth, getApiUrl } from '@/lib/api';

export const minimum = 100;
const maximum = 10_000;
export const cash = (amount: number) =>
  'GH₵' + amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const network = (id: string) =>
  ({ mtn: 'MTN', vodafone: 'Telecel', airteltigo: 'AT' })[id] || 'MoMo';

type Props = {
  available: number;
  provider: string;
  ending: string;
  pending?: boolean;
  refresh: () => Promise<void>;
};

export function Withdrawal({ available, provider, ending, pending, refresh }: Props) {
  const lock = useRef(false);
  const [review, setReview] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [value, setValue] = useState('');
  const ceiling = Math.min(maximum, Math.round(available * 100) / 100);
  const amount = Number(value);
  const valid = /^\d+(\.\d{1,2})?$/.test(value) && amount >= minimum && amount <= ceiling;
  async function submit() {
    if (lock.current || pending || !valid || submitted) return;
    lock.current = true;
    setSending(true);
    setMessage('');
    try {
      const res = await fetchWithAuth(getApiUrl('/payments/payout/request'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, provider, ending, requestId: crypto.randomUUID() }),
      });
      const body = await res.json();
      if (res.ok && body.success) {
        setSubmitted(true);
        setMessage('Request received. Check payout history for confirmation.');
      } else if (res.status >= 400 && res.status < 500) {
        setMessage(body.error || 'Request declined. Check your wallet.');
      } else throw new Error();
    } catch {
      setSubmitted(true);
      setMessage('We could not confirm the result. Check payout history before trying again.');
    } finally {
      setReview(false);
      setSending(false);
      lock.current = false;
      await refresh();
    }
  }
  const unavailable = pending || ceiling < minimum || submitted || !/^\d{4}$/.test(ending);
  return (
    <div className="w-full space-y-3">
      {review ? (
        <div className="space-y-3 rounded-xl p-4 bg-white text-neutral-900 border border-neutral-300">
          <label className="block font-semibold">
            Amount in Ghana cedis
            <input
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              disabled={sending}
              className="mt-1 w-full rounded-lg border border-neutral-400 p-3 text-neutral-900 bg-white"
            />
          </label>
          <p className="text-sm">
            {cash(minimum)} to {cash(ceiling)} · {network(provider)} ending {ending}
          </p>
          <p className="text-sm">Confirm only if this is your wallet. This reserves your earnings for a manual MoMo payment.</p>
          <button
            type="button"
            disabled={sending || unavailable || !valid}
            onClick={submit}
            className="w-full min-h-12 bg-emerald-900 text-white font-bold rounded-xl disabled:opacity-50"
          >
            {sending ? 'Requesting…' : valid ? 'Confirm ' + cash(amount) : 'Enter a valid amount'}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => setReview(false)}
            className="min-h-12 w-full underline"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={unavailable}
          onClick={() => {
            setValue(ceiling.toFixed(2));
            setReview(true);
            setMessage('');
          }}
          className="w-full min-h-12 bg-emerald-900 text-white font-bold rounded-xl disabled:opacity-70"
        >
          {pending
            ? 'Payout in progress'
            : submitted
              ? 'Check payout history'
              : ceiling < minimum
                ? 'Minimum withdrawal: 100 GHS'
                : 'Review withdrawal'}
        </button>
      )}
      <p role="status" className="text-sm">
        {message}
      </p>
    </div>
  );
}
