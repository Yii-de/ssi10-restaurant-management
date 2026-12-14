import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Check, Clock3, MapPin, RefreshCw, Users, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { getAllowedRoles } from '../config/routeAccess';
import type { DiningArea, PagedResult, Reservation, ReservationStatus, RestaurantTable, TableStatus } from '../types';

const PAGE_SIZE = 100;
const RESERVATION_DURATION_MINUTES = 120;

const TABLE_STATUS_STYLES: Record<TableStatus, string> = {
  Available: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Reserved: 'border-amber-200 bg-amber-50 text-amber-800',
  Occupied: 'border-rose-200 bg-rose-50 text-rose-800',
  Billing: 'border-violet-200 bg-violet-50 text-violet-800',
  Inactive: 'border-slate-200 bg-slate-100 text-slate-500',
};

const RESERVATION_STATUS_STYLES: Record<ReservationStatus, string> = {
  Pending: 'bg-sky-100 text-sky-800',
  Confirmed: 'bg-emerald-100 text-emerald-800',
  CheckedIn: 'bg-violet-100 text-violet-800',
  Completed: 'bg-slate-100 text-slate-600',
  Cancelled: 'bg-rose-100 text-rose-800',
  NoShow: 'bg-orange-100 text-orange-800',
};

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
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Floor Plan & Reservations</h2>
          <p className="mt-1 text-sm text-slate-500">Manage table availability, 120-minute reservations and walk-in seating.</p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="floor-plan-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="floor-plan-heading" className="text-lg font-semibold text-slate-900">Dining areas</h3>
            <p className="text-sm text-slate-500">Choose an available table to open it for a walk-in.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(['Available', 'Reserved', 'Occupied', 'Billing', 'Inactive'] as TableStatus[]).map((status) => (
              <span key={status} className={`rounded-full border px-2.5 py-1 font-medium ${TABLE_STATUS_STYLES[status]}`}>
                {status}
              </span>
            ))}
          </div>
        </div>

        {areas.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No active dining areas were found.</p>
        ) : (
          <div className="space-y-5">
            {areas.map((area) => {
              const areaTables = tables.filter((table) => table.diningAreaId === area.id);
              return (
                <div key={area.id}>
                  <h4 className="mb-2 flex items-center gap-2 font-semibold text-slate-800">
                    <MapPin className="h-4 w-4 text-amber-600" /> {area.name}
                    <span className="text-xs font-normal text-slate-400">{area.code}</span>
                  </h4>
                  {areaTables.length === 0 ? (
                    <p className="text-sm text-slate-500">No tables in this area.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {areaTables.map((table) => {
                        const canOpenWalkIn = canOpenWalkInTables && (table.status === 'Available' || table.status === 'Reserved');
                        return (
                          <article key={table.id} className={`rounded-xl border p-4 ${TABLE_STATUS_STYLES[table.status]}`}>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h5 className="text-lg font-bold">{table.code}</h5>
                                <p className="mt-1 flex items-center gap-1 text-sm"><Users className="h-4 w-4" /> Seats {table.capacity}</p>
                              </div>
                              <span className="rounded-full bg-white/70 px-2 py-1 text-xs font-semibold">{table.status}</span>
                            </div>
                            {canOpenWalkIn && (
                              <button
                                type="button"
                                onClick={() => void handleOpenWalkIn(table)}
                                disabled={walkInTableId !== null}
                                className="mt-4 w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {walkInTableId === table.id ? 'Opening...' : 'Open walk-in table'}
                              </button>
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
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.8fr)]">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-amber-600" />
            <h3 className="text-lg font-semibold text-slate-900">Reservations</h3>
          </div>
          <label className="mb-4 block max-w-xs text-sm font-medium text-slate-700">
            Reservation date
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => { setSelectedDate(event.target.value); setPage(1); }}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          {reservationsForDate.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No reservations for this date.</p>
          ) : (
            <div className="space-y-3">
              {reservationsForDate.map((reservation) => {
                const canManage = reservation.status === 'Pending' || reservation.status === 'Confirmed';
                const isBusy = busyReservationId === reservation.id;
                return (
                  <article key={reservation.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-slate-900">{reservation.customer?.fullName ?? 'Guest'} · {reservation.restaurantTable?.code ?? 'Table'}</h4>
                        <p className="mt-1 text-sm text-slate-600">{reservation.code} · {reservation.customer?.phone}</p>
                        <p className="mt-1 flex items-center gap-1 text-sm text-slate-600"><Clock3 className="h-4 w-4" />{formatDateTime(reservation.startTime)} – {formatDateTime(reservation.endTime)}</p>
                        <p className="mt-1 text-sm text-slate-600">Party of {reservation.partySize}{reservation.notes ? ` · ${reservation.notes}` : ''}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${RESERVATION_STATUS_STYLES[reservation.status]}`}>
                        {reservation.status}
                      </span>
                    </div>
                    {canManage && (canCheckInReservations || canCreateReservations) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {canCheckInReservations && (
                          <button type="button" disabled={isBusy} onClick={() => void handleReservationAction(reservation, 'check-in')} className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
                            <Check className="h-3.5 w-3.5" /> Check in
                          </button>
                        )}
                        {canCreateReservations && (
                          <>
                            <button type="button" disabled={isBusy} onClick={() => void handleReservationAction(reservation, 'cancel')} className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60">
                              <X className="h-3.5 w-3.5" /> Cancel
                            </button>
                            <button type="button" disabled={isBusy} onClick={() => void handleReservationAction(reservation, 'no-show')} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                              No-show
                            </button>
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
              <span className="text-slate-500">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-md border px-3 py-1.5 disabled:opacity-40">Previous</button>
                <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-md border px-3 py-1.5 disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </div>

        {canCreateReservations && (
        <form onSubmit={(event) => void handleCreateReservation(event)} className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-slate-900">Create a 120-minute reservation</h3>
          <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              Table
              <select required value={selectedTableId} onChange={(event) => setSelectedTableId(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option value="">Select a table</option>
                {tables.filter((table) => table.status !== 'Inactive').map((table) => (
                  <option key={table.id} value={table.id}>{table.code} · {table.diningArea?.name ?? areas.find((area) => area.id === table.diningAreaId)?.name} · {table.capacity} seats</option>
                ))}
              </select>
            </label>
            {selectedTable && <p className="text-xs text-slate-500">Party size must not exceed this table’s capacity of {selectedTable.capacity}.</p>}
            <label className="block text-sm font-medium text-slate-700">
              Customer name
              <input required value={customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={120} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Phone
              <input required type="tel" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} maxLength={40} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Email <span className="font-normal text-slate-400">(optional)</span>
              <input type="email" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} maxLength={254} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium text-slate-700">
                Party size
                <input required type="number" min={1} max={selectedTable?.capacity ?? 50} value={partySize} onChange={(event) => setPartySize(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Start time
                <input required type="datetime-local" min={toLocalDateTimeInput(new Date())} value={startTime} onChange={(event) => setStartTime(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Notes <span className="font-normal text-slate-400">(optional)</span>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <button type="submit" disabled={submitting || !selectedTable} className="w-full rounded-lg bg-amber-500 px-4 py-2.5 font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? 'Creating reservation...' : 'Create reservation'}
            </button>
          </div>
        </form>
        )}
      </section>
    </div>
  );
};
