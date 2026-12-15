import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Check, Clock3, MapPin, RefreshCw, Users, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { Button, Card, EmptyState, PageHeader, StatusPill, cx, fieldClass } from '../components/ui';
import type { BadgeTone } from '../components/ui';
import { getAllowedRoles } from '../config/routeAccess';
import type { DiningArea, PagedResult, Reservation, ReservationStatus, RestaurantTable, TableStatus } from '../types';

const PAGE_SIZE = 100;
const RESERVATION_DURATION_MINUTES = 120;

const TABLE_STATUS_STYLES: Record<TableStatus, string> = {
  Available: 'border-success-line bg-success-tint text-success-ink',
  Reserved: 'border-gold-line bg-gold-tint text-gold-ink',
  Occupied: 'border-danger-line bg-danger-tint text-brand-dark',
  Billing: 'border-plum-line bg-plum-tint text-plum',
  Inactive: 'border-divider bg-sand text-muted',
};

const RESERVATION_STATUS_TONES: Record<ReservationStatus, BadgeTone> = {
  Pending: 'info',
  Confirmed: 'success',
  CheckedIn: 'plum',
  Completed: 'neutral',
  Cancelled: 'brand',
  NoShow: 'gold',
};

const fieldControl = cx(fieldClass, 'mt-1.5 block h-12');
const textareaControl = cx(fieldClass, 'mt-1.5 block py-3');

const toLocalDateTimeInput = (date: Date): string => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const getToday = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const formatDateTime = (value: string): string => new Date(value).toLocaleString();

export const TablesReservationsPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { hasRole } = useAuth();
  const canCreateReservations = hasRole(['Host', 'RestaurantManager', 'Administrator']);
  const canCheckInReservations = hasRole(['Host', 'Waiter', 'RestaurantManager', 'Administrator']);
  const canOpenWalkInTables = hasRole(['Waiter', 'Host', 'RestaurantManager', 'Administrator']);
  const canAccessPosOrders = hasRole(getAllowedRoles('/pos-orders'));
  const [areas, setAreas] = useState<DiningArea[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [selectedDate, setSelectedDate] = useState(getToday);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyReservationId, setBusyReservationId] = useState<string | null>(null);
  const [walkInTableId, setWalkInTableId] = useState<string | null>(null);
  const [selectedTableId, setSelectedTableId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [startTime, setStartTime] = useState(() => toLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [notes, setNotes] = useState('');

  const selectedTable = useMemo(
    () => tables.find((table) => table.id === selectedTableId),
    [tables, selectedTableId],
  );

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    else setRefreshing(true);

    try {
      const [areasResponse, tablesResponse, reservationsResponse] = await Promise.all([
        apiClient.get<DiningArea[]>('/areas', { params: { includeInactive: false } }),
        apiClient.get<RestaurantTable[]>('/tables'),
        apiClient.get<PagedResult<Reservation>>('/reservations', {
          params: { date: selectedDate, page, pageSize: PAGE_SIZE },
        }),
      ]);
      setAreas(areasResponse.data.filter((area) => area.isActive));
      setTables(tablesResponse.data);
      setReservations(reservationsResponse.data.items);
      setTotalPages(reservationsResponse.data.totalPages);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not load tables and reservations.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, selectedDate, toast]);

  useEffect(() => {
    void loadData(true);
  }, [loadData]);

  const handleCreateReservation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTable) {
      toast.error('Choose a table for the reservation.');
      return;
    }

    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error('Customer name and phone are required.');
      return;
    }

    if (!Number.isInteger(partySize) || partySize < 1 || partySize > selectedTable.capacity) {
      toast.error(`Party size must be between 1 and ${selectedTable.capacity} for ${selectedTable.code}.`);
      return;
    }

    const localStart = new Date(startTime);
    if (!startTime || Number.isNaN(localStart.getTime()) || localStart.getTime() <= Date.now()) {
      toast.error('Choose a valid reservation time in the future.');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post('/reservations', {
        restaurantTableId: selectedTable.id,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || null,
        partySize,
        startTime: localStart.toISOString(),
        durationMinutes: RESERVATION_DURATION_MINUTES,
        notes: notes.trim() || null,
      });
      toast.success(`Reservation created for ${selectedTable.code}.`);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setNotes('');
      await loadData();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not create reservation.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReservationAction = async (reservation: Reservation, action: 'check-in' | 'cancel' | 'no-show') => {
    const labels = { 'check-in': 'check in', cancel: 'cancel', 'no-show': 'mark as no-show' };
    if (!window.confirm(`Are you sure you want to ${labels[action]} reservation ${reservation.code}?`)) return;

    setBusyReservationId(reservation.id);
    try {
      await apiClient.patch(`/reservations/${reservation.id}/${action}`, {});
      toast.success(`Reservation ${reservation.code} updated.`);
      await loadData();
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Could not ${labels[action]} this reservation.`));
    } finally {
      setBusyReservationId(null);
    }
  };

  const handleOpenWalkIn = async (table: RestaurantTable) => {
    setWalkInTableId(table.id);
    try {
      const response = await apiClient.post('/orders/open-table', { restaurantTableId: table.id });
      toast.success(`Table ${table.code} opened for walk-in.`);
      if (canAccessPosOrders) {
        navigate('/pos-orders', { state: { orderId: response.data.id, tableId: table.id } });
      } else {
        await loadData();
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not open this table.'));
      await loadData();
    } finally {
      setWalkInTableId(null);
    }
  };

  const reservationsForDate = useMemo(
    () => [...reservations].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [reservations],
  );

  if (loading) return <LoadingSpinner label="Loading floor plan and reservations..." />;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Floor Plan & Reservations"
        subtitle="Manage table availability, 120-minute reservations and walk-in seating."
        actions={
          <Button variant="secondary" onClick={() => void loadData()} disabled={refreshing}>
            <RefreshCw className={cx('h-4 w-4', refreshing && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <Card as="section" variant="panel" className="!p-6" aria-labelledby="floor-plan-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="floor-plan-heading" className="text-2xl font-bold leading-[1.3] text-ink">Dining areas</h2>
            <p className="text-sm text-muted">Choose an available table to open it for a walk-in.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(['Available', 'Reserved', 'Occupied', 'Billing', 'Inactive'] as TableStatus[]).map((status) => (
              <span key={status} className={`rounded-full border px-3 py-1 font-semibold ${TABLE_STATUS_STYLES[status]}`}>
                {status}
              </span>
            ))}
          </div>
        </div>

        {areas.length === 0 ? (
          <EmptyState title="No active dining areas were found." />
        ) : (
          <div className="space-y-5">
            {areas.map((area) => {
              const areaTables = tables.filter((table) => table.diningAreaId === area.id);
              return (
                <div key={area.id}>
                  <h3 className="mb-3 flex items-center gap-2 text-[17px] font-bold text-ink">
                    <MapPin className="h-4 w-4 text-brand" aria-hidden="true" /> {area.name}
                    <span className="text-xs font-normal text-muted">{area.code}</span>
                  </h3>
                  {areaTables.length === 0 ? (
                    <p className="text-sm text-muted">No tables in this area.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-5 min-[768px]:grid-cols-3 min-[1200px]:grid-cols-4">
                      {areaTables.map((table) => {
                        const canOpenWalkIn = canOpenWalkInTables && (table.status === 'Available' || table.status === 'Reserved');
                        return (
                          <article key={table.id} className={`flex flex-col rounded-card border-2 p-4 shadow-soft-sm ${TABLE_STATUS_STYLES[table.status]}`}>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-xl font-extrabold">{table.code}</h4>
                                <p className="mt-1 flex items-center gap-1 text-sm"><Users className="h-4 w-4" aria-hidden="true" /> Seats {table.capacity}</p>
                              </div>
                              <span className="rounded-full bg-card/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide">{table.status}</span>
                            </div>
                            {canOpenWalkIn && (
                              <Button
                                size="sm"
                                onClick={() => void handleOpenWalkIn(table)}
                                disabled={walkInTableId !== null}
                                className="mt-4 w-full"
                              >
                                {walkInTableId === table.id ? 'Opening...' : 'Open walk-in table'}
                              </Button>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <section className="grid gap-6 min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(340px,0.8fr)]">
        <Card variant="panel" className="!p-6">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-brand" aria-hidden="true" />
            <h2 className="text-2xl font-bold leading-[1.3] text-ink">Reservations</h2>
          </div>
          <label className="mb-5 block max-w-xs text-sm font-semibold text-ink-soft">
            Reservation date
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => { setSelectedDate(event.target.value); setPage(1); }}
              className={fieldControl}
            />
          </label>

          {reservationsForDate.length === 0 ? (
            <EmptyState title="No reservations for this date." />
          ) : (
            <div className="space-y-3">
              {reservationsForDate.map((reservation) => {
                const canManage = reservation.status === 'Pending' || reservation.status === 'Confirmed';
                const isBusy = busyReservationId === reservation.id;
                return (
                  <article key={reservation.id} className="rounded-card border border-divider bg-paper p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-ink">{reservation.customer?.fullName ?? 'Guest'} · {reservation.restaurantTable?.code ?? 'Table'}</h3>
                        <p className="mt-1 text-sm text-ink-soft">{reservation.code} · {reservation.customer?.phone}</p>
                        <p className="mt-1 flex items-center gap-1 text-sm text-ink-soft"><Clock3 className="h-4 w-4" />{formatDateTime(reservation.startTime)} – {formatDateTime(reservation.endTime)}</p>
                        <p className="mt-1 text-sm text-ink-soft">Party of {reservation.partySize}{reservation.notes ? ` · ${reservation.notes}` : ''}</p>
                      </div>
                      <StatusPill tone={RESERVATION_STATUS_TONES[reservation.status]}>{reservation.status}</StatusPill>
                    </div>
                    {canManage && (canCheckInReservations || canCreateReservations) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {canCheckInReservations && (
                          <Button size="sm" disabled={isBusy} onClick={() => void handleReservationAction(reservation, 'check-in')} className="!bg-success hover:!bg-success-ink">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" /> Check in
                          </Button>
                        )}
                        {canCreateReservations && (
                          <>
                            <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => void handleReservationAction(reservation, 'cancel')} className="!border-danger-line !text-brand-dark hover:!bg-danger-tint">
                              <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
                            </Button>
                            <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => void handleReservationAction(reservation, 'no-show')}>
                              No-show
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>

        {canCreateReservations && (
        <form onSubmit={(event) => void handleCreateReservation(event)} className="h-fit rounded-panel bg-card p-6 shadow-soft-md">
          <h2 className="mb-4 text-xl font-bold text-ink">Create a 120-minute reservation</h2>
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-ink-soft">
              Table
              <select required value={selectedTableId} onChange={(event) => setSelectedTableId(event.target.value)} className={fieldControl}>
                <option value="">Select a table</option>
                {tables.filter((table) => table.status !== 'Inactive').map((table) => (
                  <option key={table.id} value={table.id}>{table.code} · {table.diningArea?.name ?? areas.find((area) => area.id === table.diningAreaId)?.name} · {table.capacity} seats</option>
                ))}
              </select>
            </label>
            {selectedTable && <p className="text-xs text-muted">Party size must not exceed this table’s capacity of {selectedTable.capacity}.</p>}
            <label className="block text-sm font-semibold text-ink-soft">
              Customer name
              <input required value={customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={120} className={fieldControl} />
            </label>
            <label className="block text-sm font-semibold text-ink-soft">
              Phone
              <input required type="tel" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} maxLength={40} className={fieldControl} />
            </label>
            <label className="block text-sm font-semibold text-ink-soft">
              Email <span className="font-normal text-muted">(optional)</span>
              <input type="email" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} maxLength={254} className={fieldControl} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-semibold text-ink-soft">
                Party size
                <input required type="number" min={1} max={selectedTable?.capacity ?? 50} value={partySize} onChange={(event) => setPartySize(Number(event.target.value))} className={fieldControl} />
              </label>
              <label className="block text-sm font-semibold text-ink-soft">
                Start time
                <input required type="datetime-local" min={toLocalDateTimeInput(new Date())} value={startTime} onChange={(event) => setStartTime(event.target.value)} className={fieldControl} />
              </label>
            </div>
            <label className="block text-sm font-semibold text-ink-soft">
              Notes <span className="font-normal text-muted">(optional)</span>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={2} className={textareaControl} />
            </label>
            <Button type="submit" size="lg" disabled={submitting || !selectedTable} className="w-full">
              {submitting ? 'Creating reservation...' : 'Create reservation'}
            </Button>
          </div>
        </form>
        )}
      </section>
    </div>
  );
};
