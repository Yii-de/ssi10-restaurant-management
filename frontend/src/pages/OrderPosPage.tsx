import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { Link, useLocation } from 'react-router-dom';
import { Beef, ChefHat, CupSoda, IceCreamCone, Minus, Plus, RefreshCw, Receipt, Salad, Send, Soup, Trash2, UtensilsCrossed } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { Badge, Button, Card, CategoryChip, ChipRow, Eyebrow, Notice, SearchInput, StatusPill, cx, fieldClass } from '../components/ui';
import type { BadgeTone } from '../components/ui';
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

const TICKET_STATUS_TONES: Record<KitchenTicketStatus, BadgeTone> = {
  Queued: 'info',
  Preparing: 'gold',
  Ready: 'success',
  Served: 'neutral',
  Cancelled: 'brand',
};

/** There is no image field on a dish, so each category gets a soft tile with a matching icon. */
const categoryIcon = (category: MenuCategory | undefined): React.ReactNode => {
  const key = `${category?.name ?? ''} ${category?.code ?? ''}`.toLowerCase();
  const cls = 'h-9 w-9';
  if (/salad|starter/.test(key)) return <Salad className={cls} aria-hidden="true" />;
  if (/soup/.test(key)) return <Soup className={cls} aria-hidden="true" />;
  if (/main|course|steak|beef|grill/.test(key)) return <Beef className={cls} aria-hidden="true" />;
  if (/beverage|drink|tea|juice|coffee/.test(key)) return <CupSoda className={cls} aria-hidden="true" />;
  if (/dessert|sweet|cake|ice/.test(key)) return <IceCreamCone className={cls} aria-hidden="true" />;
  return <UtensilsCrossed className={cls} aria-hidden="true" />;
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
    <li className="rounded-card border border-divider bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink">{name}</p>
          <p className="text-xs tabular-nums text-muted">{formatVnd(line.unitPrice)} each</p>
        </div>
        <p className="shrink-0 text-sm font-bold tabular-nums text-ink">{formatVnd(lineTotal(line))}</p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="inline-flex items-center rounded-full border border-divider-strong bg-paper">
          <button
            type="button"
            aria-label={`Decrease quantity of ${name}`}
            disabled={disabled || line.quantity <= 1}
            onClick={() => onQuantity(line.quantity - 1)}
            className="rounded-l-full p-2 text-ink-soft hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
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
            className="w-10 bg-transparent py-1 text-center text-sm font-bold tabular-nums focus:outline-none disabled:text-muted [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            aria-label={`Increase quantity of ${name}`}
            disabled={disabled || line.quantity >= MAX_QUANTITY}
            onClick={() => onQuantity(line.quantity + 1)}
            className="rounded-r-full p-2 text-ink-soft hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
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
          className={cx(fieldClass, 'h-9 min-w-0 flex-1 px-3')}
        />
        <button
          type="button"
          aria-label={`Remove ${name}`}
          disabled={disabled}
          onClick={onDelete}
          className="rounded-full p-2 text-brand hover:bg-danger-tint disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
};

export const OrderPosPage: React.FC = () => {
  const toast = useToast();
  const { hasRole, user } = useAuth();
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

  const firstName = (user?.fullName ?? '').split(/\s+/)[0] || 'there';
  const categoryOf = (dish: Dish) => categories.find((c) => c.id === dish.menuCategoryId);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[32px] font-extrabold leading-[1.2] tracking-tight text-ink">Hello, {firstName}! 👋</h1>
          <p className="mt-1 text-[15px] text-muted">Which table are we serving? Add dishes and send the drafts to the kitchen in as many rounds as needed.</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 min-[768px]:w-auto">
          {selectedId && (
            <SearchInput
              label="Search dishes"
              placeholder="Search by name or code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              wrapperClassName="w-full min-[768px]:w-[420px]"
            />
          )}
          <Button variant="secondary" onClick={reload} disabled={busy}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </header>

      {!canEdit && (
        <Notice tone="info">
          Your role can view orders and request a bill, but only Waiters and Managers can change items or send them to the kitchen.
        </Notice>
      )}

      <section aria-label="Open tables">
        <h2 className="mb-3 text-2xl font-bold leading-[1.3] text-ink">Open tables</h2>
        {ordersLoading && <LoadingSpinner label="Loading open tables..." className="p-2" />}
        {ordersError && <Notice tone="danger">{ordersError}</Notice>}
        {!ordersLoading && !ordersError && openOrders.length === 0 && (
          <Card>
            <p className="text-sm text-muted">
              No table is open right now. Open a walk-in or reservation table in{' '}
              <Link to="/tables-reservations" className="font-bold text-brand underline">
                Tables & Reservations
              </Link>
              .
            </p>
          </Card>
        )}
        <ChipRow className="gap-3 pb-2">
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
                  className={cx(
                    'min-w-40 shrink-0 rounded-card border-2 p-4 text-left shadow-soft-sm transition duration-200 ease-out cursor-pointer',
                    selected ? 'border-brand bg-brand/8' : 'border-transparent bg-card hover:-translate-y-0.5 hover:shadow-soft-md motion-reduce:hover:translate-y-0',
                  )}
                >
                  <p className={cx('text-[17px] font-bold', selected ? 'text-brand' : 'text-ink')}>{o.restaurantTable?.code ?? 'Table'}</p>
                  <p className="text-xs text-muted">{o.restaurantTable?.diningArea?.name ?? ''}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-soft">
                    {items} item{items === 1 ? '' : 's'}
                    {drafts > 0 && <Badge tone="gold">{drafts} draft</Badge>}
                  </p>
                </button>
              );
            })}
        </ChipRow>
      </section>

      {!selectedId ? (
        openOrders.length > 0 && (
          <p className="rounded-panel border-2 border-dashed border-divider-strong p-10 text-center text-sm text-muted">
            Select a table above to start ordering.
          </p>
        )
      ) : (
        <div className="grid grid-cols-1 gap-6 min-[1200px]:grid-cols-[minmax(0,1fr)_24rem]">
          <section aria-label="Menu" className="space-y-5">
            <div role="group" aria-label="Filter by category">
              <ChipRow>
                {[{ id: '', name: 'All' }, ...categories].map((c) => (
                  <CategoryChip key={c.id || 'all'} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                    {c.name}
                  </CategoryChip>
                ))}
              </ChipRow>
            </div>

            {menuError && <Notice tone="danger">{menuError}</Notice>}
            {!menuError && dishes.length === 0 && <LoadingSpinner label="Loading menu..." />}
            {dishes.length > 0 && visibleDishes.length === 0 && <p className="p-8 text-center text-sm text-muted">No dish matches your search.</p>}

            <ul className="grid grid-cols-2 gap-5 min-[768px]:grid-cols-3">
              {visibleDishes.map((dish) => {
                const inCart = draftLines.filter((l) => l.dishId === dish.id).reduce((sum, l) => sum + l.quantity, 0);
                const disabled = !dish.isAvailable || !canMutate;
                const category = categoryOf(dish);
                return (
                  <Card as="li" key={dish.id} interactive={!disabled} className={cx('flex flex-col !p-3', !dish.isAvailable && 'opacity-70')}>
                    <div className={cx('relative flex h-24 items-center justify-center rounded-input', dish.isAvailable ? 'bg-sand text-brand' : 'bg-sand/60 text-faint')}>
                      {categoryIcon(category)}
                      {category && <Badge className="absolute left-2 top-2 bg-card/90 text-ink-soft">{category.name}</Badge>}
                      {inCart > 0 && <Badge tone="brand" className="absolute right-2 top-2 !bg-brand !text-white">×{inCart}</Badge>}
                    </div>
                    <h3 className={cx('mt-3 text-[17px] font-bold leading-snug', dish.isAvailable ? 'text-ink' : 'text-muted')}>{dish.name}</h3>
                    <p className="mt-0.5 line-clamp-2 min-h-[2.4em] text-[13px] text-muted">{dish.description || dish.code}</p>
                    <div className="mt-3 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-xl font-extrabold tabular-nums text-ink">{formatVnd(dish.currentPrice)}</p>
                        {!dish.isAvailable && <Badge tone="brand" className="mt-1">Out of stock</Badge>}
                      </div>
                      <button
                        type="button"
                        onClick={() => addDish(dish)}
                        disabled={disabled}
                        aria-label={dish.isAvailable ? `Add ${dish.name}` : `${dish.name} is out of stock`}
                        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-input bg-brand text-white shadow-soft-sm transition-colors duration-200 hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-divider-strong cursor-pointer"
                      >
                        <Plus className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </ul>
          </section>

          <aside aria-label="Order" className="min-[1200px]:sticky min-[1200px]:top-[108px] min-[1200px]:self-start">
            {orderLoading || !order ? (
              <Card variant="panel">
                <LoadingSpinner label="Loading order..." />
              </Card>
            ) : (
              <Card variant="panel" className="!p-6" aria-busy={busy}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-ink">Table {tableLabel}</h2>
                    <p className="text-xs text-muted">
                      {order.orderNumber} · opened {formatTime(order.openedAt)}
                      {order.reservation?.customer ? ` · ${order.reservation.customer.fullName}` : ''}
                    </p>
                  </div>
                  <StatusPill tone={isOpen ? 'success' : 'plum'}>{order.status}</StatusPill>
                </div>

                {!isOpen && (
                  <Notice tone="warning" role="status" className="mt-3 !border-plum-line !bg-plum-tint !text-plum">
                    {order.status === 'Billing'
                      ? 'The bill has been requested, so this order is locked.'
                      : `This order is ${order.status.toLowerCase()} and cannot be changed.`}{' '}
                    {order.status === 'Billing' && canOpenBilling && (
                      <Link to="/billing" className="font-bold underline">
                        Go to Billing & Cashier
                      </Link>
                    )}
                  </Notice>
                )}

                <div className="mt-5">
                  <Eyebrow className="mb-2">Draft ({draftLines.length})</Eyebrow>
                  {draftLines.length === 0 ? (
                    <p className="rounded-card border-2 border-dashed border-divider-strong p-3 text-center text-sm text-muted">
                      {canMutate ? 'Pick dishes from the menu to add them here.' : 'No draft items.'}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {draftLines.map((line) => (
                        <DraftLineRow
                          key={`${line.id}:${line.quantity}:${line.note ?? ''}`}
                          line={line}
                          disabled={!canMutate}
                          onQuantity={(quantity) => void run(() => apiClient.patch(`/orders/${order.id}/lines/${line.id}`, { quantity }))}
                          onNote={(note) => void run(() => apiClient.patch(`/orders/${order.id}/lines/${line.id}`, { note }))}
                          onDelete={() => void run(() => apiClient.delete(`/orders/${order.id}/lines/${line.id}`))}
                          onInvalidQuantity={() => toast.error(`Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`)}
                        />
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-5">
                  <Eyebrow className="mb-2">Sent to kitchen</Eyebrow>
                  {sentGroups.length === 0 ? (
                    <p className="text-sm text-muted">Nothing sent yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {sentGroups.map((group, i) => (
                        <div key={group.ticket?.id ?? `none-${i}`} className="rounded-card bg-sand p-3">
                          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 font-bold text-ink-soft">
                              <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
                              {group.ticket ? `${group.ticket.ticketNumber} · ${formatTime(group.ticket.sentAt)}` : 'Earlier items'}
                            </span>
                            {group.ticket && <StatusPill tone={TICKET_STATUS_TONES[group.ticket.status]}>{group.ticket.status}</StatusPill>}
                          </div>
                          <ul className="space-y-1">
                            {group.lines.map((line) => (
                              <li
                                key={line.id}
                                className={cx('flex items-start justify-between gap-2 text-sm', line.status === 'Cancelled' ? 'text-faint line-through' : 'text-ink-soft')}
                              >
                                <span className="min-w-0">
                                  {line.quantity} × {line.dish?.name ?? 'Dish'}
                                  {line.note && <span className="block text-xs italic text-muted">{line.note}</span>}
                                </span>
                                <span className="shrink-0 tabular-nums">{formatVnd(lineTotal(line))}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-divider pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-ink-soft">Items subtotal</span>
                    <span className="text-2xl font-extrabold tabular-nums text-brand">{formatVnd(subTotal)}</span>
                  </div>
                  <p className="text-xs text-muted">Before discount, 5% service charge and 8% VAT, which the bill adds.</p>

                  <div className="mt-4 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 min-[1200px]:grid-cols-1">
                    <Button size="lg" onClick={sendToKitchen} disabled={!canMutate || draftLines.length === 0}>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      Send to Kitchen{draftLines.length > 0 ? ` (${draftLines.length})` : ''}
                    </Button>
                    <Button size="lg" variant="secondary" onClick={() => setConfirmBill(true)} disabled={!canClickRequestBill}>
                      <Receipt className="h-4 w-4" aria-hidden="true" />
                      Request Bill
                    </Button>
                  </div>
                  {isOpen && canRequestBill && billBlockedReason && <p className="mt-2 text-xs text-muted">{billBlockedReason}</p>}
                </div>
              </Card>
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
