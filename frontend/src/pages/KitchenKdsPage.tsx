import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChefHat, Clock, Flame, RefreshCw, Utensils, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card, EmptyState, Eyebrow, Modal, Notice, PageHeader, StatusPill, Tabs, Textarea, cx } from '../components/ui';
import type { BadgeTone } from '../components/ui';
import type { KdsTicket, KdsTicketStatus } from '../types';

const POLL_INTERVAL_MS = 8000;
const CLOCK_TICK_MS = 15000;
const HISTORY_LIMIT = 50;
const REASON_MAX_LENGTH = 200;
/** Minutes after which a ticket that is still on the board is flagged (amber, then red). */
const WARN_MINUTES = 15;
const LATE_MINUTES = 25;

const BOARD_COLUMNS: { status: KdsTicketStatus; title: string; tone: BadgeTone }[] = [
  { status: 'Queued', title: 'Queued', tone: 'info' },
  { status: 'Preparing', title: 'Preparing', tone: 'gold' },
  { status: 'Ready', title: 'Ready', tone: 'success' },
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

  return (
    <Modal title={`Cancel ticket ${ticket.ticketNumber}?`} titleId="cancel-ticket-title" busy={busy} onClose={onClose} initialFocus={inputRef}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (trimmed) onConfirm(trimmed);
        }}
      >
        <p className="mt-1 text-sm text-ink-soft">
          Table {ticket.order?.restaurantTable?.code ?? '?'} · currently {ticket.status}. Its dishes are cancelled and will not be billed.
        </p>
        <label className="mt-4 block text-sm font-semibold text-ink-soft">
          Reason (required)
          <Textarea
            ref={inputRef}
            value={reason}
            maxLength={REASON_MAX_LENGTH}
            rows={3}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Guest changed their mind"
            className="mt-1.5"
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Keep ticket
          </Button>
          <Button type="submit" disabled={busy || !trimmed}>
            {busy ? 'Working...' : 'Cancel ticket'}
          </Button>
        </div>
      </form>
    </Modal>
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
      ? 'bg-sand text-ink-soft'
      : minutes >= LATE_MINUTES
        ? 'bg-danger-tint text-brand-dark'
        : minutes >= WARN_MINUTES
          ? 'bg-gold-tint text-gold-ink'
          : 'bg-sand text-ink-soft';
  const accent = ticket.status === 'Cancelled' ? 'border-l-brand' : ticket.status === 'Ready' || ticket.status === 'Served' ? 'border-l-success' : ticket.status === 'Preparing' ? 'border-l-gold' : 'border-l-info';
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
    <Card as="li" className={cx('border-l-[6px] !p-4', accent)}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xl font-extrabold text-ink">Table {table}</p>
          <p className="text-[13px] text-muted">
            {ticket.ticketNumber} · sent {formatTime(ticket.sentAt)}
          </p>
        </div>
        {open ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-sm font-bold tabular-nums ${clockStyle}`}
            title={ticket.status === 'Ready' ? 'Minutes since the ticket was sent' : undefined}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            {minutes < 1 ? '<1 min' : `${minutes} min`}
          </span>
        ) : (
          <StatusPill tone={ticket.status === 'Cancelled' ? 'brand' : 'neutral'} className="shrink-0">
            {ticket.status}
          </StatusPill>
        )}
      </div>

      <ul className="mt-3 space-y-2">
        {ticket.lines.map((line) => (
          <li key={line.id} className={`text-base leading-snug ${line.status === 'Cancelled' ? 'text-faint line-through' : 'text-ink'}`}>
            <span className="font-extrabold">{line.quantity} ×</span> {line.dish?.name ?? 'Dish'}
            {line.note && <span className="block text-sm font-semibold italic text-gold-ink">Note: {line.note}</span>}
          </li>
        ))}
      </ul>
      {ticket.notes && <p className="mt-2 text-sm italic text-muted">{ticket.notes}</p>}

      {open && (primary || showCancel) && (
        <div className="mt-4 flex gap-2">
          {primary && (
            <Button
              disabled={locked}
              aria-label={`${primary.label} for ${ticket.ticketNumber}`}
              onClick={() => onAdvance(ticket, primary.next)}
              className="flex-1"
            >
              {primary.icon}
              {busy ? 'Working...' : primary.label}
            </Button>
          )}
          {showCancel && (
            <Button variant="secondary" disabled={locked} aria-label={`Cancel ${ticket.ticketNumber}`} onClick={() => onCancel(ticket)} className="!border-danger-line !text-brand-dark hover:!bg-danger-tint">
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
          )}
        </div>
      )}
      {open && !primary && !showCancel && (
        <p className="mt-3 text-sm text-muted">{ticket.status === 'Ready' ? 'Waiting for service.' : 'Waiting for the kitchen.'}</p>
      )}
    </Card>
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
    <div className="space-y-6">
      <PageHeader
        title="Kitchen Display (KDS)"
        subtitle={`Tickets sent from the tables appear here automatically (refresh every ${POLL_INTERVAL_MS / 1000} seconds).`}
        actions={
          <>
            <p className="text-sm text-muted" aria-live="off">
              {lastUpdated ? `Updated ${formatClock(lastUpdated)}` : 'Loading...'}
            </p>
            <Button variant="secondary" onClick={() => void loadRef.current()} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </Button>
          </>
        }
      />

      <Tabs
        label="Ticket view"
        value={tab}
        onChange={changeTab}
        tabs={[
          { id: 'board', label: 'Active board' },
          { id: 'history', label: 'Served / Cancelled' },
        ]}
      />

      {refreshError && (
        <Notice tone="danger">
          {refreshError}
          {lastUpdated ? ` Showing the data from ${formatClock(lastUpdated)}; trying again automatically.` : ''}
        </Notice>
      )}

      {!ready && !refreshError && <LoadingSpinner label="Loading tickets..." />}

      {ready && tab === 'board' && (
        <div className="grid grid-cols-1 gap-5 min-[992px]:grid-cols-3">
          {BOARD_COLUMNS.map((column) => {
            const items = byStatus.get(column.status) ?? [];
            return (
              <section key={column.status} aria-label={`${column.title} tickets`} className="rounded-panel bg-sand p-4">
                <h2 className="mb-4 flex items-center justify-between text-lg font-extrabold text-ink">
                  <span className="inline-flex items-center gap-2">
                    <ChefHat className="h-5 w-5 text-brand" aria-hidden="true" />
                    {column.title}
                  </span>
                  <Badge tone={column.tone} className="!text-[13px] tabular-nums">
                    {items.length}
                  </Badge>
                </h2>
                {items.length === 0 ? (
                  <EmptyState title="No tickets" className="rounded-card border-2 border-dashed border-divider-strong bg-card/60 !py-6" />
                ) : (
                  <ul className="space-y-4">{items.map(renderCard)}</ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {ready && tab === 'history' && (
        <section aria-label="Served and cancelled tickets" className="rounded-panel bg-sand p-4">
          <Eyebrow className="mb-3 !normal-case !tracking-normal text-sm">
            <span className="text-lg font-extrabold text-ink">Served and cancelled</span>{' '}
            <span className="font-normal text-muted">(latest {HISTORY_LIMIT}, newest first)</span>
          </Eyebrow>
          {history.length === 0 ? (
            <EmptyState title="No served or cancelled tickets yet." className="rounded-card border-2 border-dashed border-divider-strong bg-card/60 !py-6" />
          ) : (
            <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[1200px]:grid-cols-3">{history.map(renderCard)}</ul>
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
