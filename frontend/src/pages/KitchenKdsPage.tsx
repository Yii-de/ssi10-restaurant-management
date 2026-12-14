import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChefHat, Clock, Flame, RefreshCw, Utensils, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import type { KdsTicket, KdsTicketStatus } from '../types';

const POLL_INTERVAL_MS = 8000;
const CLOCK_TICK_MS = 15000;
const HISTORY_LIMIT = 50;
const REASON_MAX_LENGTH = 200;
/** Minutes after which a ticket that is still on the board is flagged (amber, then red). */
const WARN_MINUTES = 15;
const LATE_MINUTES = 25;

const BOARD_COLUMNS: { status: KdsTicketStatus; title: string; accent: string }[] = [
  { status: 'Queued', title: 'Queued', accent: 'border-sky-300 bg-sky-50' },
  { status: 'Preparing', title: 'Preparing', accent: 'border-amber-300 bg-amber-50' },
  { status: 'Ready', title: 'Ready', accent: 'border-emerald-300 bg-emerald-50' },
];
const BOARD_STATUSES = BOARD_COLUMNS.map((c) => c.status);
const HISTORY_STATUSES: KdsTicketStatus[] = ['Served', 'Cancelled'];

type Tab = 'board' | 'history';

const minutesSince = (iso: string, now: number): number => Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

const formatClock = (date: Date): string =>
  date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** Last timestamp the ticket carries; used to order the history tab (a cancelled ticket has no own timestamp). */
const lastActivity = (t: KdsTicket): number =>
  new Date(t.servedAt ?? t.readyAt ?? t.preparingAt ?? t.sentAt).getTime();

const fetchByStatus = async (statuses: KdsTicketStatus[]): Promise<KdsTicket[]> => {
  const responses = await Promise.all(
    statuses.map((status) => apiClient.get<KdsTicket[]>('/kitchen-tickets', { params: { status } })),
  );
  return responses.flatMap((r) => r.data);
};

interface CancelDialogProps {
  ticket: KdsTicket;
  busy: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

/** Asks for the reason of a cancellation. The reason is required and is stored in the status history. */
const CancelDialog: React.FC<CancelDialogProps> = ({ ticket, busy, onConfirm, onClose }) => {
  const [reason, setReason] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = reason.trim();

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-ticket-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (trimmed) onConfirm(trimmed);
        }}
      >
        <h2 id="cancel-ticket-title" className="text-lg font-semibold text-slate-900">
          Cancel ticket {ticket.ticketNumber}?
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Table {ticket.order?.restaurantTable?.code ?? '?'} · currently {ticket.status}. Its dishes are cancelled and will not be billed.
        </p>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Reason (required)
          <textarea
            ref={inputRef}
            value={reason}
            maxLength={REASON_MAX_LENGTH}
            rows={3}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Guest changed their mind"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Keep ticket
          </button>
          <button
            type="submit"
            disabled={busy || !trimmed}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Working...' : 'Cancel ticket'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface TicketCardProps {
  ticket: KdsTicket;
  now: number;
  busy: boolean;
  /** Disables every button while another action is running. */
  locked: boolean;
  canStart: boolean;
  canReady: boolean;
  canServe: boolean;
  canCancel: boolean;
  onAdvance: (ticket: KdsTicket, next: KdsTicketStatus) => void;
  onCancel: (ticket: KdsTicket) => void;
}

const TicketCard: React.FC<TicketCardProps> = ({
  ticket,
  now,
  busy,
  locked,
  canStart,
  canReady,
  canServe,
  canCancel,
  onAdvance,
  onCancel,
}) => {
  const open = ticket.status === 'Queued' || ticket.status === 'Preparing' || ticket.status === 'Ready';
  const minutes = minutesSince(ticket.sentAt, now);
  const clockStyle =
    !open || ticket.status === 'Ready'
      ? 'bg-slate-100 text-slate-700'
      : minutes >= LATE_MINUTES
        ? 'bg-red-100 text-red-800'
        : minutes >= WARN_MINUTES
          ? 'bg-amber-100 text-amber-800'
          : 'bg-slate-100 text-slate-700';
  const table = ticket.order?.restaurantTable?.code ?? '?';

  const primary =
    ticket.status === 'Queued' && canStart
      ? { label: 'Start Preparing', next: 'Preparing' as const, icon: <Flame className="h-4 w-4" aria-hidden="true" /> }
      : ticket.status === 'Preparing' && canReady
        ? { label: 'Mark Ready', next: 'Ready' as const, icon: <Check className="h-4 w-4" aria-hidden="true" /> }
        : ticket.status === 'Ready' && canServe
          ? { label: 'Mark Served', next: 'Served' as const, icon: <Utensils className="h-4 w-4" aria-hidden="true" /> }
          : null;
  const showCancel = canCancel && (ticket.status === 'Queued' || ticket.status === 'Preparing');

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-slate-900">Table {table}</p>
          <p className="text-xs text-slate-500">
            {ticket.ticketNumber} · sent {formatTime(ticket.sentAt)}
          </p>
        </div>
        {open ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${clockStyle}`}
            title={ticket.status === 'Ready' ? 'Minutes since the ticket was sent' : undefined}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {minutes < 1 ? '<1 min' : `${minutes} min`}
          </span>
        ) : (
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
              ticket.status === 'Cancelled' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {ticket.status}
          </span>
        )}
      </div>

      <ul className="mt-3 space-y-1.5">
        {ticket.lines.map((line) => (
          <li
            key={line.id}
            className={`text-sm ${line.status === 'Cancelled' ? 'text-slate-400 line-through' : 'text-slate-800'}`}
          >
            <span className="font-semibold">{line.quantity} ×</span> {line.dish?.name ?? 'Dish'}
            {line.note && <span className="block text-xs font-medium italic text-amber-700">Note: {line.note}</span>}
          </li>
        ))}
      </ul>
      {ticket.notes && <p className="mt-2 text-xs italic text-slate-500">{ticket.notes}</p>}

      {open && (primary || showCancel) && (
        <div className="mt-3 flex gap-2">
          {primary && (
            <button
              type="button"
              disabled={locked}
              aria-label={`${primary.label} for ${ticket.ticketNumber}`}
              onClick={() => onAdvance(ticket, primary.next)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {primary.icon}
              {busy ? 'Working...' : primary.label}
            </button>
          )}
          {showCancel && (
            <button
              type="button"
              disabled={locked}
              aria-label={`Cancel ${ticket.ticketNumber}`}
              onClick={() => onCancel(ticket)}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-300 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </button>
          )}
        </div>
      )}
      {open && !primary && !showCancel && (
        <p className="mt-3 text-xs text-slate-400">
          {ticket.status === 'Ready' ? 'Waiting for service.' : 'Waiting for the kitchen.'}
        </p>
      )}
    </li>
  );
};

export const KitchenKdsPage: React.FC = () => {
  const toast = useToast();
  const { hasRole } = useAuth();
  // Mirrors the screen's role rules. The API itself is more permissive, but also enforces who may cancel a Preparing ticket.
  const canStart = hasRole(['KitchenStaff', 'RestaurantManager', 'Administrator']);
  const canReady = canStart;
  const canServe = hasRole(['Waiter', 'RestaurantManager', 'Administrator']);
  const canCancelQueued = hasRole(['Waiter', 'RestaurantManager', 'Administrator']);
  const canCancelPreparing = hasRole(['RestaurantManager', 'Administrator']);

  const [tab, setTab] = useState<Tab>('board');
  const [tickets, setTickets] = useState<KdsTicket[]>([]);
  const [loaded, setLoaded] = useState<Tab | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<KdsTicket | null>(null);
  const loadRef = useRef<() => Promise<void>>(async () => undefined);

  // Poll the active tab every 8 s (skipped while the browser tab is hidden), and refresh at once when it comes back.
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const statuses = tab === 'board' ? BOARD_STATUSES : HISTORY_STATUSES;

    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      setRefreshing(true);
      try {
        const data = await fetchByStatus(statuses);
        if (cancelled) return;
        setTickets(data);
        setLoaded(tab);
        setLastUpdated(new Date());
        setNow(Date.now());
        setRefreshError(null);
      } catch (err) {
        if (!cancelled) setRefreshError(getApiErrorMessage(err, 'Could not refresh the tickets.'));
      } finally {
        inFlight = false;
        if (!cancelled) setRefreshing(false);
      }
    };

    loadRef.current = load;
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [tab]);

  // The minute counters move on their own clock, so they stay current between two polls.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const changeTab = (next: Tab) => {
    if (next === tab) return;
    setTickets([]);
    setLoaded(null);
    setRefreshError(null);
    setTab(next);
  };

  const updateStatus = async (ticket: KdsTicket, newStatus: KdsTicketStatus, reason?: string): Promise<boolean> => {
    setBusyId(ticket.id);
    try {
      await apiClient.patch(`/kitchen-tickets/${ticket.id}/status`, { newStatus, reason });
      toast.success(`${ticket.ticketNumber}: ${newStatus}.`);
      return true;
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update the ticket.'));
      return false;
    } finally {
      setBusyId(null);
      void loadRef.current();
    }
  };

  const confirmCancel = async (reason: string) => {
    if (!cancelTarget) return;
    // Close on success and on failure alike: the reload shows the ticket's real state either way.
    await updateStatus(cancelTarget, 'Cancelled', reason);
    setCancelTarget(null);
  };

  const byStatus = useMemo(() => {
    const map = new Map<KdsTicketStatus, KdsTicket[]>();
    for (const t of tickets) map.set(t.status, [...(map.get(t.status) ?? []), t]);
    return map;
  }, [tickets]);

  const history = useMemo(
    () => [...tickets].sort((a, b) => lastActivity(b) - lastActivity(a)).slice(0, HISTORY_LIMIT),
    [tickets],
  );

  const ready = loaded === tab;
  const locked = busyId !== null;

  const renderCard = (ticket: KdsTicket) => (
    <TicketCard
      key={ticket.id}
      ticket={ticket}
      now={now}
      busy={busyId === ticket.id}
      locked={locked}
      canStart={canStart}
      canReady={canReady}
      canServe={canServe}
      canCancel={ticket.status === 'Queued' ? canCancelQueued : canCancelPreparing}
      onAdvance={(t, next) => void updateStatus(t, next)}
      onCancel={setCancelTarget}
    />
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Kitchen Display (KDS)</h2>
          <p className="text-sm text-slate-500">
            Tickets sent from the tables appear here automatically (refresh every {POLL_INTERVAL_MS / 1000} seconds).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-slate-500" aria-live="off">
            {lastUpdated ? `Updated ${formatClock(lastUpdated)}` : 'Loading...'}
          </p>
          <button
            type="button"
            onClick={() => void loadRef.current()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </header>

      <div role="tablist" aria-label="Ticket view" className="inline-flex rounded-lg border border-slate-300 bg-white p-1">
        {(
          [
            ['board', 'Active board'],
            ['history', 'Served / Cancelled'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => changeTab(key)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium cursor-pointer ${
              tab === key ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {refreshError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {refreshError}
          {lastUpdated ? ` Showing the data from ${formatClock(lastUpdated)}; trying again automatically.` : ''}
        </p>
      )}

      {!ready && !refreshError && <LoadingSpinner label="Loading tickets..." />}

      {ready && tab === 'board' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {BOARD_COLUMNS.map((column) => {
            const items = byStatus.get(column.status) ?? [];
            return (
              <section
                key={column.status}
                aria-label={`${column.title} tickets`}
                className={`rounded-xl border p-3 ${column.accent}`}
              >
                <h3 className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-800">
                  <span className="inline-flex items-center gap-1.5">
                    <ChefHat className="h-4 w-4" aria-hidden="true" />
                    {column.title}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-700">{items.length}</span>
                </h3>
                {items.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-white/60 p-4 text-center text-sm text-slate-500">
                    No tickets
                  </p>
                ) : (
                  <ul className="space-y-3">{items.map(renderCard)}</ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {ready && tab === 'history' && (
        <section aria-label="Served and cancelled tickets" className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">
            Served and cancelled <span className="font-normal text-slate-500">(latest {HISTORY_LIMIT}, newest first)</span>
          </h3>
          {history.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 bg-white/60 p-4 text-center text-sm text-slate-500">
              No served or cancelled tickets yet.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{history.map(renderCard)}</ul>
          )}
        </section>
      )}

      {cancelTarget && (
        <CancelDialog
          ticket={cancelTarget}
          busy={busyId === cancelTarget.id}
          onConfirm={(reason) => void confirmCancel(reason)}
          onClose={() => setCancelTarget(null)}
        />
      )}
    </div>
  );
};
