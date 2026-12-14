import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { Link, useLocation } from 'react-router-dom';
import { ChefHat, Minus, Plus, RefreshCw, Receipt, Search, Send, Trash2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { getAllowedRoles } from '../config/routeAccess';
import { useAuth } from '../context/AuthContext';
import type {
  Dish,
  DishPage,
  KitchenTicket,
  KitchenTicketStatus,
  MenuCategory,
  Order,
  OrderLine,
} from '../types';
import { formatVnd } from '../utils/format';

/** UI guards: the API only requires a quantity above zero. */
const MAX_QUANTITY = 99;
const NOTE_MAX_LENGTH = 200;
const DISH_PAGE_SIZE = 100;

interface LocationState {
  orderId?: string;
  tableId?: string;
}

const TICKET_STATUS_STYLES: Record<KitchenTicketStatus, string> = {
  Queued: 'bg-sky-100 text-sky-800',
  Preparing: 'bg-amber-100 text-amber-800',
  Ready: 'bg-emerald-100 text-emerald-800',
  Served: 'bg-slate-100 text-slate-600',
  Cancelled: 'bg-rose-100 text-rose-800',
};

const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

const lineTotal = (line: OrderLine): number => line.quantity * line.unitPrice;

/** The dish list is paged (max 100 per page); load every page so search and filters see the whole menu. */
const fetchAllDishes = async (): Promise<Dish[]> => {
  const all: Dish[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await apiClient.get<DishPage>('/menu/dishes', {
      params: { page, pageSize: DISH_PAGE_SIZE, sortBy: 'name', sortDir: 'asc' },
    });
    all.push(...res.data.items);
    totalPages = res.data.totalPages;
    page += 1;
  } while (page <= totalPages);
  return all;
};

interface DraftLineRowProps {
  line: OrderLine;
  disabled: boolean;
  onQuantity: (quantity: number) => void;
  onNote: (note: string) => void;
  onDelete: () => void;
  onInvalidQuantity: () => void;
}

/** One editable Draft line. Quantity is a whole number from 1 to MAX_QUANTITY; deleting is a separate action. */
const DraftLineRow: React.FC<DraftLineRowProps> = ({
  line,
  disabled,
  onQuantity,
  onNote,
  onDelete,
  onInvalidQuantity,
}) => {
  const [qtyText, setQtyText] = useState(String(line.quantity));
  const [noteText, setNoteText] = useState(line.note ?? '');
  const name = line.dish?.name ?? 'Dish';

  const commitQuantity = () => {
    const value = Number(qtyText);
    if (qtyText.trim() === '' || !Number.isInteger(value) || value < 1 || value > MAX_QUANTITY) {
      setQtyText(String(line.quantity));
      onInvalidQuantity();
      return;
    }
    if (value !== line.quantity) onQuantity(value);
  };

  const commitNote = () => {
    const next = noteText.trim();
    if (next !== (line.note ?? '')) onNote(next);
  };

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">{name}</p>
          <p className="text-xs text-slate-500">{formatVnd(line.unitPrice)} each</p>
        </div>
        <p className="shrink-0 text-sm font-semibold text-slate-900">{formatVnd(lineTotal(line))}</p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="inline-flex items-center rounded-lg border border-slate-300">
          <button
            type="button"
            aria-label={`Decrease quantity of ${name}`}
            disabled={disabled || line.quantity <= 1}
            onClick={() => onQuantity(line.quantity - 1)}
            className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QUANTITY}
            step={1}
            aria-label={`Quantity of ${name}`}
            value={qtyText}
            disabled={disabled}
            onChange={(e) => setQtyText(e.target.value)}
            onBlur={commitQuantity}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            className="w-12 border-x border-slate-300 py-1 text-center text-sm focus:outline-none disabled:bg-slate-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            aria-label={`Increase quantity of ${name}`}
            disabled={disabled || line.quantity >= MAX_QUANTITY}
            onClick={() => onQuantity(line.quantity + 1)}
            className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <input
          type="text"
          aria-label={`Note for ${name}`}
          placeholder="Note (e.g. no onions)"
          maxLength={NOTE_MAX_LENGTH}
          value={noteText}
          disabled={disabled}
          onChange={(e) => setNoteText(e.target.value)}
          onBlur={commitNote}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:bg-slate-50"
        />
        <button
          type="button"
          aria-label={`Remove ${name}`}
          disabled={disabled}
          onClick={onDelete}
          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
};

export const OrderPosPage: React.FC = () => {
  const toast = useToast();
  const { hasRole } = useAuth();
  const location = useLocation();
  // The API only lets these roles change lines and send tickets; the Cashier can open the screen read-only.
  const canEdit = hasRole(['Waiter', 'RestaurantManager', 'Administrator']);
  const canRequestBill = hasRole(['Cashier', 'Waiter', 'RestaurantManager', 'Administrator']);
  const canOpenBilling = hasRole(getAllowedRoles('/billing'));

  const [dishes, setDishes] = useState<Dish[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [openOrders, setOpenOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => (location.state as LocationState | null)?.orderId ?? null,
  );
  const [order, setOrder] = useState<Order | null>(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [confirmBill, setConfirmBill] = useState(false);
  const shownOrderId = useRef<string | null>(null);

  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAllDishes(), apiClient.get<MenuCategory[]>('/menu/categories')])
      .then(([allDishes, categoryRes]) => {
        if (cancelled) return;
        setDishes(allDishes);
        setCategories(categoryRes.data.filter((c) => c.isActive));
      })
      .catch((err: unknown) => {
        if (!cancelled) setMenuError(getApiErrorMessage(err, 'Could not load the menu.'));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<Order[]>('/orders', { params: { status: 'Open' } })
      .then((res) => {
        if (cancelled) return;
        setOpenOrders(res.data);
        setOrdersError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setOrdersError(getApiErrorMessage(err, 'Could not load the open tables.'));
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  useEffect(() => {
    if (!selectedId) {
      shownOrderId.current = null;
      setOrder(null);
      return;
    }
    let cancelled = false;
    // Only show the spinner when switching orders, not on every refresh after an edit.
    if (shownOrderId.current !== selectedId) setOrderLoading(true);
    apiClient
      .get<Order>(`/orders/${selectedId}`)
      .then((res) => {
        if (cancelled) return;
        shownOrderId.current = selectedId;
        setOrder(res.data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          toast.info('That order is no longer available.');
          setSelectedId(null);
        } else {
          toast.error(getApiErrorMessage(err, 'Could not load the order.'));
        }
      })
      .finally(() => {
        if (!cancelled) setOrderLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, version, toast]);

  const selectOrder = (id: string) => {
    if (id === selectedId) return;
    shownOrderId.current = null;
    setOrder(null);
    setSelectedId(id);
  };

  /** Runs one API action, then reloads so the screen always reflects the server (also after a failure). */
  const run = async (action: () => Promise<unknown>, successMessage?: string, failureMessage = 'The action failed.') => {
    setBusy(true);
    try {
      await action();
      if (successMessage) toast.success(successMessage);
    } catch (err) {
      toast.error(getApiErrorMessage(err, failureMessage));
    } finally {
      setBusy(false);
      reload();
    }
  };

  const lines = useMemo(() => order?.lines ?? [], [order]);
  const draftLines = useMemo(() => lines.filter((l) => l.status === 'Draft'), [lines]);
  const activeLines = useMemo(() => lines.filter((l) => l.status !== 'Cancelled'), [lines]);
  const subTotal = useMemo(() => activeLines.reduce((sum, l) => sum + lineTotal(l), 0), [activeLines]);

  const sentGroups = useMemo(() => {
    const tickets = new Map<string, KitchenTicket>((order?.kitchenTickets ?? []).map((t) => [t.id, t]));
    const groups = new Map<string, { ticket: KitchenTicket | null; lines: OrderLine[] }>();
    for (const line of lines.filter((l) => l.status !== 'Draft')) {
      const key = line.kitchenTicketId ?? 'none';
      const group = groups.get(key) ?? { ticket: line.kitchenTicketId ? (tickets.get(line.kitchenTicketId) ?? null) : null, lines: [] };
      group.lines.push(line);
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => (a.ticket?.sentAt ?? '').localeCompare(b.ticket?.sentAt ?? ''));
  }, [lines, order]);

  const isOpen = order?.status === 'Open';
  const canMutate = canEdit && isOpen && !busy;

  const term = search.trim().toLowerCase();
  const visibleDishes = useMemo(
    () =>
      dishes.filter(
        (d) =>
          (categoryId === '' || d.menuCategoryId === categoryId) &&
          (term === '' || d.name.toLowerCase().includes(term) || d.code.toLowerCase().includes(term)),
      ),
    [dishes, categoryId, term],
  );

  const addDish = (dish: Dish) => {
    if (!order || !canMutate) return;
    if (!dish.isAvailable) {
      toast.error(`${dish.name} is out of stock.`);
      return;
    }
    // Same dish without a note already waiting as a Draft: raise its quantity instead of adding a duplicate line.
    const existing = draftLines.find((l) => l.dishId === dish.id && !l.note);
    if (existing) {
      if (existing.quantity >= MAX_QUANTITY) {
        toast.error(`The maximum is ${MAX_QUANTITY} per line.`);
        return;
      }
      void run(() => apiClient.patch(`/orders/${order.id}/lines/${existing.id}`, { quantity: existing.quantity + 1 }));
      return;
    }
    void run(() => apiClient.post(`/orders/${order.id}/lines`, { dishId: dish.id, quantity: 1 }));
  };

  const sendToKitchen = () => {
    if (!order || !canMutate || draftLines.length === 0) return;
    void run(
      () => apiClient.post(`/orders/${order.id}/send-to-kitchen`),
      `Sent ${draftLines.length} item${draftLines.length === 1 ? '' : 's'} to the kitchen.`,
      'Could not send to the kitchen.',
    );
  };

  const requestBill = () => {
    if (!order) return;
    setConfirmBill(false);
    void run(
      async () => {
        const res = await apiClient.post<{ billCode: string }>(`/bills/generate/${order.id}`);
        toast.success(`Bill ${res.data.billCode} requested for table ${order.restaurantTable?.code ?? ''}.`);
      },
      undefined,
      'Could not request the bill.',
    );
  };

  const billBlockedReason =
    draftLines.length > 0
      ? 'Send or remove the draft items first: a bill counts every line on the order.'
      : activeLines.length === 0
        ? 'Add and send at least one item before requesting the bill.'
        : null;
  const canClickRequestBill = canRequestBill && isOpen && !busy && billBlockedReason === null;

  const tableLabel = order?.restaurantTable
    ? `${order.restaurantTable.code}${order.restaurantTable.diningArea ? ` · ${order.restaurantTable.diningArea.name}` : ''}`
    : '';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Table Ordering (POS)</h2>
          <p className="text-sm text-slate-500">
            Pick an open table, add dishes, and send the drafts to the kitchen in as many rounds as needed.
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

      {!canEdit && (
        <p role="status" className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800">
          Your role can view orders and request a bill, but only Waiters and Managers can change items or send them to the kitchen.
        </p>
      )}

      <section aria-label="Open tables" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Open tables</h3>
        {ordersLoading && <LoadingSpinner label="Loading open tables..." className="p-2" />}
        {ordersError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {ordersError}
          </p>
        )}
        {!ordersLoading && !ordersError && openOrders.length === 0 && (
          <p className="text-sm text-slate-500">
            No table is open right now. Open a walk-in or reservation table in{' '}
            <Link to="/tables-reservations" className="font-medium text-amber-700 underline">
              Tables & Reservations
            </Link>
            .
          </p>
        )}
        <div className="flex gap-3 overflow-x-auto pb-1">
          {[...openOrders]
            .sort((a, b) => (a.restaurantTable?.code ?? '').localeCompare(b.restaurantTable?.code ?? ''))
            .map((o) => {
              const items = o.lines.filter((l) => l.status !== 'Cancelled').length;
              const drafts = o.lines.filter((l) => l.status === 'Draft').length;
              const selected = o.id === selectedId;
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectOrder(o.id)}
                  className={`min-w-40 shrink-0 rounded-lg border p-3 text-left cursor-pointer ${
                    selected ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500' : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">{o.restaurantTable?.code ?? 'Table'}</p>
                  <p className="text-xs text-slate-500">{o.restaurantTable?.diningArea?.name ?? ''}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {items} item{items === 1 ? '' : 's'}
                    {drafts > 0 && <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">{drafts} draft</span>}
                  </p>
                </button>
              );
            })}
        </div>
      </section>

      {!selectedId ? (
        openOrders.length > 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            Select a table above to start ordering.
          </p>
        )
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_26rem]">
          <section aria-label="Menu" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-48 flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search dishes"
                  placeholder="Search by name or code"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
                {[{ id: '', name: 'All' }, ...categories].map((c) => (
                  <button
                    key={c.id || 'all'}
                    type="button"
                    aria-pressed={categoryId === c.id}
                    onClick={() => setCategoryId(c.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                      categoryId === c.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {menuError && (
              <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {menuError}
              </p>
            )}
            {!menuError && dishes.length === 0 && <LoadingSpinner label="Loading menu..." />}
            {dishes.length > 0 && visibleDishes.length === 0 && (
              <p className="p-8 text-center text-sm text-slate-500">No dish matches your search.</p>
            )}

            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleDishes.map((dish) => {
                const inCart = draftLines.filter((l) => l.dishId === dish.id).reduce((s, l) => s + l.quantity, 0);
                const disabled = !dish.isAvailable || !canMutate;
                return (
                  <li key={dish.id}>
                    <button
                      type="button"
                      onClick={() => addDish(dish)}
                      disabled={disabled}
                      aria-label={dish.isAvailable ? `Add ${dish.name}` : `${dish.name} is out of stock`}
                      className={`flex h-full w-full flex-col rounded-lg border p-3 text-left ${
                        dish.isAvailable
                          ? 'border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50 disabled:hover:border-slate-200 disabled:hover:bg-white'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                      } disabled:cursor-not-allowed ${canMutate && dish.isAvailable ? 'cursor-pointer' : ''}`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className={`text-sm font-medium ${dish.isAvailable ? 'text-slate-900' : 'text-slate-500'}`}>{dish.name}</span>
                        {inCart > 0 && (
                          <span className="shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-slate-950">×{inCart}</span>
                        )}
                      </span>
                      <span className="text-xs text-slate-500">{dish.code}</span>
                      <span className="mt-2 flex items-center justify-between text-sm">
                        <span className="font-semibold">{formatVnd(dish.currentPrice)}</span>
                        {!dish.isAvailable && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-xs font-medium text-rose-800">Out of stock</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <aside aria-label="Order" className="space-y-4 lg:sticky lg:top-4 lg:self-start">
            {orderLoading || !order ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <LoadingSpinner label="Loading order..." />
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" aria-busy={busy}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">Table {tableLabel}</h3>
                    <p className="text-xs text-slate-500">
                      {order.orderNumber} · opened {formatTime(order.openedAt)}
                      {order.reservation?.customer ? ` · ${order.reservation.customer.fullName}` : ''}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-violet-100 text-violet-800'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                {!isOpen && (
                  <p role="status" className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">
                    {order.status === 'Billing'
                      ? 'The bill has been requested, so this order is locked.'
                      : `This order is ${order.status.toLowerCase()} and cannot be changed.`}{' '}
                    {order.status === 'Billing' && canOpenBilling && (
                      <Link to="/billing" className="font-medium underline">
                        Go to Billing & Cashier
                      </Link>
                    )}
                  </p>
                )}

                <div className="mt-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Draft ({draftLines.length})
                  </h4>
                  {draftLines.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-sm text-slate-500">
                      {canMutate ? 'Pick dishes from the menu to add them here.' : 'No draft items.'}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {draftLines.map((line) => (
                        <DraftLineRow
                          key={`${line.id}:${line.quantity}:${line.note ?? ''}`}
                          line={line}
                          disabled={!canMutate}
                          onQuantity={(quantity) =>
                            void run(() => apiClient.patch(`/orders/${order.id}/lines/${line.id}`, { quantity }))
                          }
                          onNote={(note) => void run(() => apiClient.patch(`/orders/${order.id}/lines/${line.id}`, { note }))}
                          onDelete={() => void run(() => apiClient.delete(`/orders/${order.id}/lines/${line.id}`))}
                          onInvalidQuantity={() => toast.error(`Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`)}
                        />
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Sent to kitchen</h4>
                  {sentGroups.length === 0 ? (
                    <p className="text-sm text-slate-500">Nothing sent yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {sentGroups.map((group, i) => (
                        <div key={group.ticket?.id ?? `none-${i}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                              <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
                              {group.ticket ? `${group.ticket.ticketNumber} · ${formatTime(group.ticket.sentAt)}` : 'Earlier items'}
                            </span>
                            {group.ticket && (
                              <span className={`rounded-full px-2 py-0.5 font-semibold ${TICKET_STATUS_STYLES[group.ticket.status]}`}>
                                {group.ticket.status}
                              </span>
                            )}
                          </div>
                          <ul className="space-y-1">
                            {group.lines.map((line) => (
                              <li
                                key={line.id}
                                className={`flex items-start justify-between gap-2 text-sm ${
                                  line.status === 'Cancelled' ? 'text-slate-400 line-through' : 'text-slate-700'
                                }`}
                              >
                                <span className="min-w-0">
                                  {line.quantity} × {line.dish?.name ?? 'Dish'}
                                  {line.note && <span className="block text-xs italic text-slate-500">{line.note}</span>}
                                </span>
                                <span className="shrink-0">{formatVnd(lineTotal(line))}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-200 pt-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-slate-700">Items subtotal</span>
                    <span className="text-lg font-bold text-slate-900">{formatVnd(subTotal)}</span>
                  </div>
                  <p className="text-xs text-slate-500">Before discount, 5% service charge and 8% VAT, which the bill adds.</p>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={sendToKitchen}
                      disabled={!canMutate || draftLines.length === 0}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      Send to Kitchen{draftLines.length > 0 ? ` (${draftLines.length})` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBill(true)}
                      disabled={!canClickRequestBill}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Receipt className="h-4 w-4" aria-hidden="true" />
                      Request Bill
                    </button>
                  </div>
                  {isOpen && canRequestBill && billBlockedReason && (
                    <p className="mt-2 text-xs text-slate-500">{billBlockedReason}</p>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      <ConfirmModal
        open={confirmBill}
        title={`Request the bill for table ${order?.restaurantTable?.code ?? ''}?`}
        message={
          <>
            The bill is calculated from {activeLines.length} item{activeLines.length === 1 ? '' : 's'} ({formatVnd(subTotal)} before
            service charge and VAT). The order is then locked, so no more dishes can be added.
          </>
        }
        confirmLabel="Request Bill"
        loading={busy}
        onConfirm={requestBill}
        onCancel={() => setConfirmBill(false)}
      />
    </div>
  );
};
