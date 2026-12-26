import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { AdminButton, AdminCard } from '@/components/admin';

const actions = {
  pending: ['Pending over 15 minutes', 'Check the reference in Paystack before suggesting another payment.'],
  verification: ['Verification issue', 'Compare the provider result, amount and currency with the settlement.'],
  late: ['Late confirmation', 'Check for a replacement plan before granting access or considering a refund.'],
  refund: ['Refund exception', 'Compare refund receipts with the original charge and any paid commissions.'],
  commission: ['Commission discrepancy', 'Check the referral and payout ledger before releasing funds.'],
};
interface ReviewPage {
  total: number;
  items: Array<{ kind: keyof typeof actions; reference: string; occurred: string; amount: number | null; currency: string | null }>;
}

export function PaymentReview({ refreshing }: { refreshing: boolean }) {
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<ReviewPage | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setPage(null);
    setFailed(false);
    if (!refreshing) {
      void api.get<ReviewPage>('/admin/subscriptions/exceptions?offset=' + offset).then(result => {
        if (!active) return;
        if (!result.success || !result.data) setFailed(true);
        else if (offset && !result.data.items.length) setOffset(0);
        else setPage(result.data);
      }).catch(() => { if (active) setFailed(true); });
    }
    return () => { active = false; };
  }, [offset, refreshing]);

  return <AdminCard>
    <h2 className="text-lg font-semibold text-admin-text">Payments to review{page && ` (${page.total})`}</h2>
    <p className="mt-1 text-sm text-admin-text-secondary">Read-only. Use the reference to investigate in Paystack. Times are in GMT.</p>
    {failed ? <p className="mt-4 text-admin-text" role="alert">Could not load payments. Select Refresh to retry.</p>
      : !page ? <p role="status" className="mt-4 text-admin-text">Checking payments…</p>
      : !page.total ? <p role="status" className="mt-4 text-admin-text">No payment exceptions found.</p>
      : <>
        <ul className="mt-4 divide-y divide-admin-border">
          {page.items.map(item => <li key={item.kind + ':' + item.reference}
            className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto]">
            <div>
              <div className="font-semibold text-admin-text">{actions[item.kind][0]}</div>
              <time className="text-sm text-admin-text-secondary">{item.occurred.replace('T',' ').slice(0,16)}</time>
            </div>
            <div className="min-w-0">
              <code className="select-all break-all text-sm text-admin-accent-cyan">{item.reference}</code>
              <p className="mt-1 text-sm text-admin-text-secondary">{actions[item.kind][1]}</p>
            </div>
            <span className="font-medium tabular-nums text-admin-text">{item.amount == null ? 'Amount unknown' : `${item.currency} ${item.amount.toFixed(2)}`}</span>
          </li>)}
        </ul>
        {page.total > 20 && <div className="flex items-center justify-between gap-2">
          <AdminButton disabled={!offset} onClick={() => setOffset(offset - 20)}>Previous</AdminButton>
          <span className="text-sm text-admin-text">{offset + 1}–{offset + page.items.length} of {page.total}</span>
          <AdminButton disabled={offset + 20 >= page.total} onClick={() => setOffset(offset + 20)}>Next</AdminButton>
        </div>}
      </>}
  </AdminCard>;
}
