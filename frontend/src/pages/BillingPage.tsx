import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { Banknote, CreditCard, Landmark, Lock, Receipt, RefreshCw, RotateCcw, Search, Tag } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import type {
  BillDetail,
  BillListResponse,
  BillingOrder,
  BillStatus,
  BillSummary,
  DiscountInfo,
  PaymentMethod,
} from '../types';

const PAGE_SIZE = 10;
const REASON_MIN_LENGTH = 10;
const REASON_MAX_LENGTH = 300;
const SERVICE_CHARGE_LABEL = '5%';
const VAT_LABEL = '8%';

const STATUS_FILTERS: { value: '' | BillStatus; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Paid', label: 'Paid' },
  { value: 'Reopened', label: 'Reopened' },
];

const STATUS_STYLES: Record<BillStatus, string> = {
  Draft: 'bg-sky-100 text-sky-800',
  Paid: 'bg-emerald-100 text-emerald-800',
  Reopened: 'bg-amber-100 text-amber-800',
  Voided: 'bg-slate-100 text-slate-600',
};

const METHODS: { value: PaymentMethod; label: string; icon: React.ReactNode }[] = [
  { value: 'Cash', label: 'Cash', icon: <Banknote className="h-4 w-4" aria-hidden="true" /> },
  { value: 'Card', label: 'Card', icon: <CreditCard className="h-4 w-4" aria-hidden="true" /> },
  { value: 'Transfer', label: 'Transfer', icon: <Landmark className="h-4 w-4" aria-hidden="true" /> },
];

/** Bill amounts carry two decimals (service charge and VAT are rounded to cents), so show them. */
const moneyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const money = (amount: number): string => moneyFormatter.format(Number.isFinite(amount) ? amount : 0);

const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/** A 403 from the API has no body, so spell it out; other errors use the shared extractor. */
const explain = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.status === 403) {
    const body = error.response.data as { message?: unknown } | undefined;
    const detail =
      typeof body?.message === 'string' && body.message.trim() ? body.message : 'your role is not allowed to do this.';
    return `403 Forbidden: ${detail}`;
  }
  return getApiErrorMessage(error, fallback);
};

const StatusBadge: React.FC<{ status: BillStatus }> = ({ status }) => (
  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}>{status}</span>
);

/** Why a discount cannot be applied to this bill right now, or null when it can. */
const discountBlockReason = (d: DiscountInfo, subTotal: number, now: number): string | null => {
  if (!d.isActive) return 'inactive';
  if (now < new Date(d.validFrom).getTime() || now >= new Date(d.validTo).getTime()) return 'outside its validity period';
  if (subTotal < d.minOrderAmount) return `needs a subtotal of at least ${money(d.minOrderAmount)}`;
  return null;
};

const describeDiscount = (d: DiscountInfo): string =>
  d.type === 'Percentage'
    ? `${d.value}% off${d.maxDiscountAmount ? `, up to ${money(d.maxDiscountAmount)}` : ''}`
    : `${money(d.value)} off`;

interface ReopenDialogProps {
  bill: BillDetail;
  onSubmit: (reason: string) => Promise<string | null>;
  onClose: () => void;
}

/** Authorised Reopen: needs a written reason of at least 10 characters, which goes to the status history. */
const ReopenDialog: React.FC<ReopenDialogProps> = ({ bill, onSubmit, onClose }) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const length = reason.trim().length;
  const valid = length >= REASON_MIN_LENGTH;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !working) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [working, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => !working && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="reopen-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || working) return;
          setWorking(true);
          setError(null);
          const failure = await onSubmit(reason.trim());
          setWorking(false);
          if (failure) setError(failure);
        }}
      >
        <h2 id="reopen-title" className="text-lg font-semibold text-slate-900">
          Authorised Reopen: {bill.billCode}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          The payment is voided and the bill becomes Reopened so it can be corrected and settled again. The reason is kept in the
          audit trail.
        </p>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Reason (at least {REASON_MIN_LENGTH} characters)
          <textarea
            ref={inputRef}
            value={reason}
            rows={3}
            maxLength={REASON_MAX_LENGTH}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Wrong discount code applied at the till"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </label>
        <p className={`mt-1 text-xs ${valid ? 'text-emerald-700' : 'text-slate-500'}`}>
          {length}/{REASON_MIN_LENGTH} characters{valid ? '' : ' minimum'}
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={working}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Keep paid
          </button>
          <button
            type="submit"
            disabled={!valid || working}
            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {working ? 'Working...' : 'Reopen bill'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface SettlementProps {
  bill: BillDetail;
  discounts: DiscountInfo[];
  busy: boolean;
  onApplyDiscount: (code: string) => void;
  onPay: (method: PaymentMethod, received: number, reference: string) => void;
}

/** Discount and payment form for a Draft or Reopened bill. Remounted (via `key`) whenever the bill changes. */
const SettlementPanel: React.FC<SettlementProps> = ({ bill, discounts, busy, onApplyDiscount, onPay }) => {
  const [code, setCode] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [received, setReceived] = useState('');
  const [reference, setReference] = useState('');
  const now = useMemo(() => Date.now(), []);

  const receivedNumber = received.trim() === '' ? NaN : Number(received);
  const enough = Number.isFinite(receivedNumber) && receivedNumber >= bill.grandTotal;
  const change = enough ? receivedNumber - bill.grandTotal : 0;
  const showShortfall = received.trim() !== '' && !enough;
  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:bg-slate-50';

  return (
    <div className="space-y-5">
      <section aria-label="Discount">
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Tag className="h-3.5 w-3.5" aria-hidden="true" />
          Discount
        </h4>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) onApplyDiscount(code.trim());
          }}
        >
          <label className="min-w-44 flex-1 text-sm font-medium text-slate-700">
            Pick a discount
            <select
              value={discounts.some((d) => d.code === code) ? code : ''}
              onChange={(e) => setCode(e.target.value)}
              disabled={busy}
              className={inputClass}
            >
              <option value="">Choose...</option>
              {discounts.map((d) => {
                const reason = discountBlockReason(d, bill.subTotal, now);
                return (
                  <option key={d.id} value={d.code} disabled={reason !== null}>
                    {d.code} · {describeDiscount(d)}
                    {reason ? ` (${reason})` : ''}
                  </option>
                );
              })}
            </select>
          </label>
          <label className="min-w-36 flex-1 text-sm font-medium text-slate-700">
            or type a code
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              disabled={busy}
              maxLength={40}
              placeholder="e.g. WELCOME10"
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            disabled={busy || code.trim() === ''}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            Apply
          </button>
        </form>
        {bill.discount && (
          <p className="mt-2 text-xs text-slate-500">
            Applied: <span className="font-semibold text-slate-700">{bill.discount.code}</span> ({bill.discount.name}). Applying
            another code replaces it.
          </p>
        )}
      </section>

      <section aria-label="Payment">
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Payment</h4>
        <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
          {METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={method === m.value}
              disabled={busy}
              onClick={() => {
                setMethod(m.value);
                // Card and transfer are charged for the exact amount; cash needs the amount the guest handed over.
                if (m.value !== 'Cash') setReceived(String(bill.grandTotal));
                else setReceived('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium cursor-pointer ${
                method === m.value
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Amount received (VND)
            <div className="flex gap-2">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={received}
                disabled={busy}
                onChange={(e) => setReceived(e.target.value)}
                aria-invalid={showShortfall}
                className={inputClass}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => setReceived(String(bill.grandTotal))}
                className="mt-1 shrink-0 rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Exact
              </button>
            </div>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Reference (optional)
            <input
              type="text"
              value={reference}
              maxLength={60}
              disabled={busy || method === 'Cash'}
              onChange={(e) => setReference(e.target.value)}
              placeholder={method === 'Cash' ? 'Not needed for cash' : 'Slip or transaction no.'}
              className={inputClass}
            />
          </label>
        </div>

        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Due (GrandTotal)</span>
            <span className="font-semibold text-slate-900">{money(bill.grandTotal)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-slate-600">Change to return</span>
            <span className="font-semibold text-slate-900">{money(change)}</span>
          </div>
        </div>
        {showShortfall && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            The amount received must be at least {money(bill.grandTotal)}.
          </p>
        )}

        <button
          type="button"
          disabled={busy || !enough}
          onClick={() => onPay(method, receivedNumber, reference.trim())}
          className="mt-3 w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          Take payment
        </button>
      </section>
    </div>
  );
};

export const BillingPage: React.FC = () => {
  const toast = useToast();
  const { hasRole } = useAuth();
  // Mirrors the API: anyone here may start a bill; only Cashier/Manager/Admin take discounts and payments; only Manager/Admin reopen.
  const canGenerate = hasRole(['Cashier', 'Waiter', 'RestaurantManager', 'Administrator']);
  const canSettle = hasRole(['Cashier', 'RestaurantManager', 'Administrator']);
  const canReopen = hasRole(['RestaurantManager', 'Administrator']);

  const [statusFilter, setStatusFilter] = useState<'' | BillStatus>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [bills, setBills] = useState<BillListResponse | null>(null);
  const [billsError, setBillsError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<BillingOrder[]>([]);
  const [waitingError, setWaitingError] = useState<string | null>(null);
  const [discounts, setDiscounts] = useState<DiscountInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<BillDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [generateFor, setGenerateFor] = useState<BillingOrder | null>(null);
  const [payRequest, setPayRequest] = useState<{ method: PaymentMethod; received: number; reference: string } | null>(null);
  const [reopening, setReopening] = useState(false);
  const shownId = useRef<string | null>(null);

  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!canSettle) return;
    let cancelled = false;
    apiClient
      .get<DiscountInfo[]>('/discounts')
      .then((res) => {
        if (!cancelled) setDiscounts(res.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) toast.error(explain(err, 'Could not load the discount list.'));
      });
    return () => {
      cancelled = true;
    };
  }, [canSettle, toast]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<BillListResponse>('/bills', {
        params: { page, pageSize: PAGE_SIZE, ...(statusFilter ? { status: statusFilter } : {}), ...(search ? { search } : {}) },
      })
      .then((res) => {
        if (cancelled) return;
        setBills(res.data);
        setBillsError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setBillsError(explain(err, 'Could not load the bills.'));
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter, search, page, version]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<BillingOrder[]>('/orders', { params: { activeOnly: true } })
      .then((res) => {
        if (cancelled) return;
        setWaiting(res.data.filter((o) => !o.bill));
        setWaitingError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setWaitingError(explain(err, 'Could not load the open tables.'));
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  useEffect(() => {
    if (!selectedId) {
      shownId.current = null;
      setDetail(null);
      return;
    }
    let cancelled = false;
    if (shownId.current !== selectedId) setDetailLoading(true);
    apiClient
      .get<BillDetail>(`/bills/${selectedId}`)
      .then((res) => {
        if (cancelled) return;
        shownId.current = selectedId;
        setDetail(res.data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          toast.info('That bill no longer exists.');
          setSelectedId(null);
        } else {
          toast.error(explain(err, 'Could not load the bill.'));
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, version, toast]);

  const selectBill = (id: string) => {
    if (id === selectedId) return;
    shownId.current = null;
    setDetail(null);
    setSelectedId(id);
  };

  /** Runs one API action, then reloads so the screen reflects the server (also after a failure). */
  const run = async (action: () => Promise<unknown>, success: string, failure: string): Promise<boolean> => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      return true;
    } catch (err) {
      toast.error(explain(err, failure));
      return false;
    } finally {
      setBusy(false);
      reload();
    }
  };

  const generateBill = async () => {
    const order = generateFor;
    setGenerateFor(null);
    if (!order) return;
    let newId: string | null = null;
    const ok = await run(
      async () => {
        const res = await apiClient.post<{ id: string }>(`/bills/generate/${order.id}`);
        newId = res.data.id;
      },
      `Bill created for table ${order.restaurantTable?.code ?? ''}.`,
      'Could not create the bill.',
    );
    if (ok && newId) selectBill(newId);
  };

  const applyDiscount = (discountCode: string) => {
    if (!detail) return;
    void run(
      () => apiClient.put(`/bills/${detail.id}/apply-discount`, { discountCode }),
      `Discount ${discountCode} applied.`,
      'Could not apply the discount.',
    );
  };

  const confirmPay = async () => {
    const request = payRequest;
    setPayRequest(null);
    if (!detail || !request) return;
    await run(
      () =>
        apiClient.post(`/bills/${detail.id}/pay`, {
          method: request.method,
          amount: request.received,
          referenceCode: request.reference || undefined,
        }),
      `${detail.billCode} paid by ${request.method}.`,
      'Could not take the payment.',
    );
  };

  /** Returns an error message for the dialog to show, or null when the bill was reopened. */
  const reopenBill = async (reason: string): Promise<string | null> => {
    if (!detail) return 'No bill selected.';
    try {
      await apiClient.post(`/bills/${detail.id}/reopen`, { reason });
      toast.success(`${detail.billCode} reopened.`);
      setReopening(false);
      reload();
      return null;
    } catch (err) {
      reload();
      return explain(err, 'Could not reopen the bill.');
    }
  };

  const locked = detail?.status === 'Paid';
  const editable = detail?.status === 'Draft' || detail?.status === 'Reopened';
  const totalPages = bills ? Math.max(1, Math.ceil(bills.totalCount / bills.pageSize)) : 1;
  const generateDrafts = generateFor ? generateFor.lines.filter((l) => l.status === 'Draft').length : 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Billing & Cashier</h2>
          <p className="text-sm text-slate-500">
            Create bills, apply a discount, take payment and close the table. Paid bills are locked; only a Manager can reopen one.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-5">
          <section aria-label="Tables without a bill" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Tables without a bill</h3>
            {waitingError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {waitingError}
              </p>
            )}
            {!waitingError && waiting.length === 0 && <p className="text-sm text-slate-500">Every open table already has a bill.</p>}
            <ul className="space-y-2">
              {waiting.map((o) => {
                const active = o.lines.filter((l) => l.status !== 'Cancelled');
                const drafts = o.lines.filter((l) => l.status === 'Draft').length;
                const sub = active.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
                return (
                  <li key={o.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Table {o.restaurantTable?.code ?? '?'}
                          <span className="ml-1 font-normal text-slate-500">{o.restaurantTable?.diningArea?.name ?? ''}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {o.orderNumber} · {active.length} item{active.length === 1 ? '' : 's'} · {money(sub)} before charges
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canGenerate || busy || drafts > 0 || active.length === 0}
                        onClick={() => setGenerateFor(o)}
                        aria-label={`Create bill for table ${o.restaurantTable?.code ?? ''}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                        Create bill
                      </button>
                    </div>
                    {drafts > 0 && (
                      <p className="mt-1 text-xs text-amber-700">
                        {drafts} draft item{drafts === 1 ? ' is' : 's are'} not sent to the kitchen yet; a bill counts every line.
                      </p>
                    )}
                    {drafts === 0 && active.length === 0 && <p className="mt-1 text-xs text-slate-500">No items on this order.</p>}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-label="Bills" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Bills</h3>
            <div role="group" aria-label="Filter by status" className="mb-3 flex flex-wrap gap-2">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.label}
                  type="button"
                  aria-pressed={statusFilter === f.value}
                  onClick={() => {
                    setStatusFilter(f.value);
                    setPage(1);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                    statusFilter === f.value
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search bills"
                placeholder="Bill code, order or table"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            {billsError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {billsError}
              </p>
            )}
            {!bills && !billsError && <LoadingSpinner label="Loading bills..." className="p-3" />}
            {bills && bills.items.length === 0 && <p className="py-4 text-center text-sm text-slate-500">No bills match.</p>}
            <ul className="space-y-2">
              {bills?.items.map((b: BillSummary) => (
                <li key={b.id}>
                  <button
                    type="button"
                    aria-pressed={b.id === selectedId}
                    onClick={() => selectBill(b.id)}
                    className={`w-full rounded-lg border p-3 text-left cursor-pointer ${
                      b.id === selectedId ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">Table {b.tableCode}</span>
                      <StatusBadge status={b.status} />
                    </span>
                    <span className="mt-0.5 block font-mono text-xs text-slate-500">{b.billCode}</span>
                    <span className="mt-1 flex items-center justify-between text-xs text-slate-600">
                      <span>{formatDateTime(b.createdAt)}</span>
                      <span className="text-sm font-semibold text-slate-900">{money(b.grandTotal)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {bills && bills.totalCount > PAGE_SIZE && (
              <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  Previous
                </button>
                <span>
                  Page {page} of {totalPages} · {bills.totalCount} bills
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </section>
        </div>

        <section aria-label="Bill detail" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:self-start">
          {!selectedId && (
            <p className="p-10 text-center text-sm text-slate-500">Select a bill, or create one for a table, to see its details.</p>
          )}
          {selectedId && (detailLoading || !detail) && <LoadingSpinner label="Loading bill..." />}
          {selectedId && !detailLoading && detail && (
            <div className="space-y-5" aria-busy={busy}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Table {detail.order.tableCode} · <span className="font-mono text-base">{detail.billCode}</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    {detail.order.orderNumber} · created {formatDateTime(detail.createdAt)}
                    {detail.paidAt ? ` · paid ${formatDateTime(detail.paidAt)}` : ''}
                  </p>
                </div>
                <StatusBadge status={detail.status} />
              </div>

              {locked && (
                <p role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>This bill is paid and locked: discount and payment cannot be changed. The table has been released.</span>
                </p>
              )}
              {detail.status === 'Reopened' && (
                <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  Reopened for correction. The previous payment is voided; apply the right discount if needed and take payment again.
                </p>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Dish</th>
                      <th className="py-2 pr-3 text-right">Qty</th>
                      <th className="py-2 pr-3 text-right">Unit price</th>
                      <th className="py-2 text-right">Line total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.order.lines.map((l) => {
                      const cancelled = l.status === 'Cancelled';
                      return (
                        <tr key={l.id} className={cancelled ? 'text-slate-400 line-through' : ''}>
                          <td className="py-2 pr-3">
                            {l.dishName} <span className="text-xs text-slate-400">{l.dishCode}</span>
                            {cancelled && <span className="ml-2 text-xs no-underline">(cancelled, not billed)</span>}
                            {l.note && <span className="block text-xs italic text-slate-500">{l.note}</span>}
                          </td>
                          <td className="py-2 pr-3 text-right">{l.quantity}</td>
                          <td className="py-2 pr-3 text-right">{money(l.unitPrice)}</td>
                          <td className="py-2 text-right">{money(l.quantity * l.unitPrice)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <dl aria-label="Bill totals" className="space-y-1.5 rounded-lg bg-slate-50 p-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">SubTotal</dt>
                  <dd className="font-medium text-slate-900" data-testid="subtotal">{money(detail.subTotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">DiscountAmount{detail.discount ? ` (${detail.discount.code})` : ''}</dt>
                  <dd className="font-medium text-slate-900" data-testid="discount">{detail.discountAmount > 0 ? '-' : ''}{money(detail.discountAmount)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">ServiceCharge ({SERVICE_CHARGE_LABEL})</dt>
                  <dd className="font-medium text-slate-900" data-testid="service">{money(detail.serviceCharge)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">TaxAmount ({VAT_LABEL})</dt>
                  <dd className="font-medium text-slate-900" data-testid="tax">{money(detail.taxAmount)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-2 text-base">
                  <dt className="font-semibold text-slate-900">GrandTotal</dt>
                  <dd className="font-bold text-slate-900" data-testid="grand">{money(detail.grandTotal)}</dd>
                </div>
              </dl>

              {editable && canSettle && (
                <SettlementPanel
                  key={`${detail.id}:${detail.status}:${detail.grandTotal}:${detail.discount?.id ?? ''}`}
                  bill={detail}
                  discounts={discounts}
                  busy={busy}
                  onApplyDiscount={applyDiscount}
                  onPay={(method, received, reference) => setPayRequest({ method, received, reference })}
                />
              )}
              {editable && !canSettle && (
                <p role="status" className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800">
                  Your role can create and view bills. Discounts and payments are taken by the Cashier or a Manager.
                </p>
              )}

              {detail.payments.length > 0 && (
                <section aria-label="Payments">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Payments</h4>
                  <ul className="space-y-1.5 text-sm">
                    {detail.payments.map((p) => (
                      <li
                        key={p.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 ${
                          p.status === 'Voided' ? 'text-slate-400 line-through' : 'text-slate-800'
                        }`}
                      >
                        <span>
                          {p.method} · {formatDateTime(p.paidAt)}
                          {p.referenceCode ? ` · ${p.referenceCode}` : ''}
                          {p.status === 'Voided' && <span className="ml-2 text-xs no-underline">(voided)</span>}
                        </span>
                        <span className="font-semibold">{money(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {locked && (
                <div className="border-t border-slate-200 pt-4">
                  {canReopen ? (
                    <button
                      type="button"
                      onClick={() => setReopening(true)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Authorised Reopen
                    </button>
                  ) : (
                    <p className="text-sm text-slate-500">Only a Manager or Administrator can reopen a paid bill.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ConfirmModal
        open={generateFor !== null}
        title={`Create the bill for table ${generateFor?.restaurantTable?.code ?? ''}?`}
        message={
          generateDrafts > 0
            ? 'Send or remove the draft items first.'
            : 'The bill is calculated from the items on the order. The order is then locked, so no more dishes can be added.'
        }
        confirmLabel="Create bill"
        loading={busy}
        onConfirm={() => void generateBill()}
        onCancel={() => setGenerateFor(null)}
      />
      <ConfirmModal
        open={payRequest !== null}
        title="Take this payment?"
        message={
          detail && payRequest ? (
            <>
              {payRequest.method} payment for {detail.billCode} (table {detail.order.tableCode}). Due {money(detail.grandTotal)}, received{' '}
              {money(payRequest.received)}, change {money(payRequest.received - detail.grandTotal)}. The bill is then locked and the
              table released; only a Manager can reopen it.
            </>
          ) : null
        }
        confirmLabel="Take payment"
        loading={busy}
        onConfirm={() => void confirmPay()}
        onCancel={() => setPayRequest(null)}
      />
      {reopening && detail && <ReopenDialog bill={detail} onSubmit={reopenBill} onClose={() => setReopening(false)} />}
    </div>
  );
};
