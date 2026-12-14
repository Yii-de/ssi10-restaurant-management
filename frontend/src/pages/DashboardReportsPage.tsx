import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import type {
  DashboardResponse,
  DishSummaryRow,
  FilterOption,
  PeakHourRow,
  ReportLine,
} from '../types';
import { formatVnd } from '../utils/format';

type ExportFormat = 'csv' | 'json' | 'xml';

interface Filters {
  fromDate: string;
  toDate: string;
  areaId: string;
  categoryId: string;
}

const EXPORT_FORMATS: ExportFormat[] = ['csv', 'json', 'xml'];
const DEFAULT_RANGE_DAYS = 30;
const CHART_COLORS = ['#f59e0b', '#0ea5e9', '#10b981', '#8b5cf6', '#ef4444', '#64748b', '#ec4899', '#14b8a6'];

/** Local calendar date as YYYY-MM-DD (not UTC, so "today" is the user's today). */
const toDateInputValue = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const defaultFilters = (): Filters => {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (DEFAULT_RANGE_DAYS - 1));
  return { fromDate: toDateInputValue(from), toDate: toDateInputValue(to), areaId: '', categoryId: '' };
};

/**
 * Query params for the reports API. The dates are widened to the whole local days
 * (00:00:00.000 to 23:59:59.999) and sent as UTC instants, so the range does not
 * depend on the server's time zone and the last day is fully included.
 */
const buildParams = (f: Filters): Record<string, string> => {
  const params: Record<string, string> = {
    fromDate: new Date(`${f.fromDate}T00:00:00.000`).toISOString(),
    toDate: new Date(`${f.toDate}T23:59:59.999`).toISOString(),
  };
  if (f.areaId) params.areaId = f.areaId;
  if (f.categoryId) params.categoryId = f.categoryId;
  return params;
};

const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/**
 * The API groups peak hours by UTC hour ("HH:00"). Show them in the browser's local time
 * when the offset is a whole number of hours; otherwise keep UTC rather than guess.
 */
const toLocalPeakHours = (rows: PeakHourRow[]): { rows: PeakHourRow[]; label: string } => {
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  if (!Number.isInteger(offsetHours)) return { rows, label: 'UTC' };
  const shifted = rows.map((r) => {
    const utcHour = Number.parseInt(r.hour.slice(0, 2), 10);
    const local = (((utcHour + offsetHours) % 24) + 24) % 24;
    return { ...r, hour: `${String(local).padStart(2, '0')}:00` };
  });
  shifted.sort((a, b) => a.hour.localeCompare(b.hour));
  return { rows: shifted, label: 'local time' };
};

/** An axios error from a `responseType: 'blob'` request carries its JSON body as a Blob. */
const blobErrorToMessage = async (error: unknown, fallback: string): Promise<string> => {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await error.response.data.text()) as { message?: unknown };
      if (typeof body.message === 'string' && body.message.trim()) return body.message;
    } catch {
      /* not JSON: fall through */
    }
    return fallback;
  }
  return getApiErrorMessage(error, fallback);
};

const KpiCard: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
);

interface DrilldownModalProps {
  dish: DishSummaryRow;
  filters: Filters;
  onClose: () => void;
}

const DrilldownModal: React.FC<DrilldownModalProps> = ({ dish, filters, onClose }) => {
  const [lines, setLines] = useState<ReportLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<ReportLine[]>('/reports/drilldown', { params: { ...buildParams(filters), dishId: dish.dishId } })
      .then((res) => {
        if (!cancelled) setLines(res.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Could not load the bill lines.'));
      });
    return () => {
      cancelled = true;
    };
  }, [dish.dishId, filters]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  const total = useMemo(() => (lines ?? []).reduce((sum, l) => sum + l.lineTotal, 0), [lines]);
  const quantity = useMemo(() => (lines ?? []).reduce((sum, l) => sum + l.quantity, 0), [lines]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drilldown-title"
        className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
          <div>
            <h3 id="drilldown-title" className="text-lg font-semibold text-slate-900">
              {dish.dishName} <span className="font-normal text-slate-500">({dish.dishCode})</span>
            </h3>
            <p className="text-sm text-slate-500">Source bill lines behind this row, under the current filters.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-auto p-5">
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </p>
          )}
          {!error && lines === null && <LoadingSpinner label="Loading bill lines..." />}
          {lines !== null && lines.length === 0 && (
            <p className="p-6 text-center text-sm text-slate-500">No bill lines for this dish.</p>
          )}
          {lines !== null && lines.length > 0 && (
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Bill</th>
                  <th className="py-2 pr-3">Paid at</th>
                  <th className="py-2 pr-3">Area / Table</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Unit price</th>
                  <th className="py-2 text-right">Line total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l, i) => (
                  <tr key={`${l.billCode}-${i}`}>
                    <td className="py-2 pr-3 font-mono text-xs">{l.billCode}</td>
                    <td className="py-2 pr-3">{formatDateTime(l.paidAt)}</td>
                    <td className="py-2 pr-3">
                      {l.areaCode} / {l.tableCode}
                    </td>
                    <td className="py-2 pr-3 text-right">{l.quantity}</td>
                    <td className="py-2 pr-3 text-right">{formatVnd(l.unitPrice)}</td>
                    <td className="py-2 text-right font-medium">{formatVnd(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-semibold">
                  <td className="py-2" colSpan={3}>
                    Total ({lines.length} lines)
                  </td>
                  <td className="py-2 pr-3 text-right">{quantity}</td>
                  <td />
                  <td className="py-2 text-right">{formatVnd(total)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export const DashboardReportsPage: React.FC = () => {
  const toast = useToast();
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [areas, setAreas] = useState<FilterOption[]>([]);
  const [categories, setCategories] = useState<FilterOption[]>([]);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedDish, setSelectedDish] = useState<DishSummaryRow | null>(null);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);

  const rangeInvalid = filters.fromDate === '' || filters.toDate === '' || filters.fromDate > filters.toDate;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiClient.get<FilterOption[]>('/areas'),
      apiClient.get<FilterOption[]>('/menu/categories'),
    ])
      .then(([areaRes, categoryRes]) => {
        if (cancelled) return;
        setAreas(areaRes.data);
        setCategories(categoryRes.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) toast.error(getApiErrorMessage(err, 'Could not load the area and category filters.'));
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  useEffect(() => {
    if (rangeInvalid) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    apiClient
      .get<DashboardResponse>('/reports/dashboard', { params: buildParams(filters) })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(getApiErrorMessage(err, 'Could not load the dashboard.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters, rangeInvalid]);

  const updateFilter = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFilters((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const closeDrilldown = useCallback(() => setSelectedDish(null), []);

  const handleExport = async (format: ExportFormat) => {
    if (rangeInvalid) return;
    setExporting(format);
    try {
      const res = await apiClient.get<Blob>('/reports/export', {
        params: { ...buildParams(filters), format },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `restaurant-report-${filters.fromDate}_${filters.toDate}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${format.toUpperCase()} report.`);
    } catch (err) {
      toast.error(await blobErrorToMessage(err, `Could not export the ${format.toUpperCase()} report.`));
    } finally {
      setExporting(null);
    }
  };

  const peak = useMemo(() => toLocalPeakHours(data?.peakHours ?? []), [data]);
  const categoryTotal = useMemo(
    () => (data?.categoryRevenue ?? []).reduce((sum, c) => sum + c.grossItemRevenue, 0),
    [data],
  );
  const dishTotals = useMemo(
    () =>
      (data?.dishSummary ?? []).reduce(
        (acc, d) => ({ quantity: acc.quantity + d.quantitySold, revenue: acc.revenue + d.grossRevenue }),
        { quantity: 0, revenue: 0 },
      ),
    [data],
  );

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Dashboard & Reports</h2>
          <p className="text-sm text-slate-500">
            Revenue, kitchen and cancellation figures for paid bills, with drill-down to the source bill lines.
          </p>
        </div>
        <div className="flex items-center gap-2" role="group" aria-label="Export report">
          {EXPORT_FORMATS.map((format) => (
            <button
              key={format}
              type="button"
              onClick={() => void handleExport(format)}
              disabled={rangeInvalid || exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exporting === format ? 'Exporting...' : format.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <section aria-label="Filters" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-medium text-slate-700">
            From date
            <input type="date" value={filters.fromDate} max={filters.toDate} onChange={updateFilter('fromDate')} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-slate-700">
            To date
            <input type="date" value={filters.toDate} min={filters.fromDate} onChange={updateFilter('toDate')} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Dining area
            <select value={filters.areaId} onChange={updateFilter('areaId')} className={inputClass}>
              <option value="">All areas</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Menu category
            <select value={filters.categoryId} onChange={updateFilter('categoryId')} className={inputClass}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {rangeInvalid ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            Pick a valid date range: "From date" must be on or before "To date".
          </p>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            Date range and area apply to the KPIs, charts and tables. The category filter narrows the category chart, dish table and
            export only. Active tables is the live count and ignores the filters.
          </p>
        )}
      </section>

      {loadError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {loadError}
        </p>
      )}

      {loading && !data && <LoadingSpinner label="Loading dashboard..." />}

      {data && (
        <div className={loading ? 'space-y-5 opacity-60 transition-opacity' : 'space-y-5'} aria-busy={loading}>
          <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard label="Total revenue" value={formatVnd(data.kpis.totalNetRevenue)} hint="Grand total of paid bills" />
            <KpiCard
              label="Active tables"
              value={`${data.kpis.activeTables} / ${data.kpis.totalTables}`}
              hint="Occupied or billing now"
            />
            <KpiCard
              label="Paid bills"
              value={String(data.kpis.paidOrdersCount)}
              hint={`Average ${formatVnd(data.kpis.averageBill)}`}
            />
            <KpiCard
              label="Avg prep time"
              value={`${data.kpis.averagePrepTimeMinutes.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} min`}
              hint="Sent to ready"
            />
            <KpiCard label="Cancellations" value={String(data.kpis.totalCancellations)} hint="Kitchen tickets, cancelled and no-show reservations" />
          </section>

          <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">Peak hours</h3>
              <p className="mb-2 text-xs text-slate-500">Paid bills per hour of day ({peak.label}).</p>
              {peak.rows.length === 0 ? (
                <p className="p-10 text-center text-sm text-slate-500">No paid bills in this range.</p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={peak.rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="hour" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip labelFormatter={(label) => `Hour ${String(label)}`} />
                      <Bar dataKey="orderCount" name="Bills" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">Revenue by category</h3>
              <p className="mb-2 text-xs text-slate-500">
                Item revenue before discount, service charge and VAT, so it is lower than Total revenue.
              </p>
              {data.categoryRevenue.length === 0 ? (
                <p className="p-10 text-center text-sm text-slate-500">No sales in this range.</p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.categoryRevenue}
                        dataKey="grossItemRevenue"
                        nameKey="categoryName"
                        innerRadius={55}
                        outerRadius={95}
                        paddingAngle={2}
                      >
                        {data.categoryRevenue.map((c, i) => (
                          <Cell key={c.menuCategoryId} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => {
                          const amount = Number(value);
                          const share = categoryTotal > 0 ? ` (${((amount / categoryTotal) * 100).toFixed(1)}%)` : '';
                          return `${formatVnd(amount)}${share}`;
                        }}
                      />
                      <Legend formatter={(value) => <span className="text-slate-700">{String(value)}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-base font-semibold text-slate-900">Revenue by dish</h3>
            <p className="mb-3 text-xs text-slate-500">Select a row to see the bill lines behind it.</p>
            {data.dishSummary.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">No sales in this range.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Dish</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3 text-right">Qty sold</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.dishSummary.map((d) => (
                      <tr
                        key={d.dishId}
                        onClick={() => setSelectedDish(d)}
                        className="cursor-pointer hover:bg-amber-50"
                      >
                        <td className="py-2 pr-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDish(d);
                            }}
                            className="text-left font-medium text-slate-900 hover:underline cursor-pointer"
                          >
                            {d.dishName}
                          </button>{' '}
                          <span className="text-xs text-slate-500">{d.dishCode}</span>
                        </td>
                        <td className="py-2 pr-3">{d.categoryName}</td>
                        <td className="py-2 pr-3 text-right">{d.quantitySold}</td>
                        <td className="py-2 text-right font-medium">{formatVnd(d.grossRevenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 font-semibold">
                      <td className="py-2" colSpan={2}>
                        Total
                      </td>
                      <td className="py-2 pr-3 text-right">{dishTotals.quantity}</td>
                      <td className="py-2 text-right">{formatVnd(dishTotals.revenue)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {selectedDish && <DrilldownModal dish={selectedDish} filters={filters} onClose={closeDrilldown} />}
    </div>
  );
};
