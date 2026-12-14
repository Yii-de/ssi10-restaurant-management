import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  FileUp,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  Badge,
  Button,
  Card,
  cx,
  EmptyState,
  fieldClass,
  labelClass,
  Modal,
  Notice,
  PageHeader,
  Tabs,
} from '../components/ui';
import type { Dish, DishPage, DishPriceRecord, MenuCategory, XmlImportResult } from '../types';

type SortBy = 'code' | 'name' | 'price';
type SortDir = 'asc' | 'desc';
type Tab = 'menu' | 'xml';

const PAGE_SIZES = [10, 20, 50];
const MAX_CODES_CHECKED = 25;

/** Dish prices are whole VND in practice, but the column holds 2 decimals: never round them away. */
const priceFormatter = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 2 });
const price = (amount: number): string => priceFormatter.format(Number.isFinite(amount) ? amount : 0);

const formatDateTime = (iso: string): string => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/** A 403 from the API has no body, so spell it out; other errors use the shared extractor. */
const explain = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.status === 403) {
    const body = error.response.data as { message?: unknown } | undefined;
    const detail = typeof body?.message === 'string' && body.message.trim() ? body.message : 'your role is not allowed to do this.';
    return `403 Forbidden: ${detail}`;
  }
  return getApiErrorMessage(error, fallback);
};

const inputClass = cx(fieldClass, 'mt-1.5 h-11 font-normal');
const textareaClass = cx(fieldClass, 'mt-1.5 py-3 font-normal');
const subheadClass = 'text-xs font-bold uppercase tracking-wider text-muted';

interface ModalShellProps {
  title: string;
  titleId: string;
  busy: boolean;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}

/** Dialog frame: the shared Modal (Esc, backdrop click, focus restore) with this page's size flag. */
const ModalShell: React.FC<ModalShellProps> = ({ title, titleId, busy, onClose, children, wide = false }) => (
  <Modal title={title} titleId={titleId} busy={busy} onClose={onClose} size={wide ? 'lg' : 'md'}>
    {children}
  </Modal>
);

interface DishFormProps {
  dish: Dish | null;
  categories: MenuCategory[];
  onSaved: (message: string) => void;
  onClose: () => void;
}

/** Add a dish (with its opening price) or edit its details. Price changes of an existing dish go through the price dialog. */
const DishFormModal: React.FC<DishFormProps> = ({ dish, categories, onSaved, onClose }) => {
  const editing = dish !== null;
  const usable = categories.filter((c) => c.isActive || c.id === dish?.menuCategoryId);
  const [code, setCode] = useState(dish?.code ?? '');
  const [name, setName] = useState(dish?.name ?? '');
  const [categoryId, setCategoryId] = useState(dish?.menuCategoryId ?? usable[0]?.id ?? '');
  const [description, setDescription] = useState(dish?.description ?? '');
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const priceValue = priceText.trim() === '' ? NaN : Number(priceText);
  const problem = !code.trim()
    ? 'Enter a dish code.'
    : !name.trim()
      ? 'Enter a dish name.'
      : !categoryId
        ? 'Choose a category.'
        : !editing && !(Number.isFinite(priceValue) && priceValue >= 0)
          ? 'Enter a price of 0 or more.'
          : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem || working) return;
    setWorking(true);
    setError(null);
    try {
      const body = {
        menuCategoryId: categoryId,
        code: code.trim(),
        name: name.trim(),
        description: description.trim() || null,
        currentPrice: editing ? dish.currentPrice : priceValue,
      };
      if (editing) await apiClient.put(`/menu/dishes/${dish.id}`, body);
      else await apiClient.post('/menu/dishes', body);
      onSaved(editing ? `${body.code} updated.` : `${body.code} added to the menu.`);
    } catch (err) {
      setError(explain(err, 'Could not save the dish.'));
      setWorking(false);
    }
  };

  return (
    <ModalShell title={editing ? `Edit ${dish.code}` : 'Add a dish'} titleId="dish-form-title" busy={working} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            Code
            <input value={code} maxLength={30} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="DISH-001" className={inputClass} />
          </label>
          <label className={labelClass}>
            Category
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
              {usable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.isActive ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="-mt-1 text-xs text-muted">Use the DISH-001 pattern so the dish can appear in XML bill batches.</p>
        <label className={labelClass}>
          Name
          <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Description (optional)
          <textarea value={description} rows={2} maxLength={300} onChange={(e) => setDescription(e.target.value)} className={textareaClass} />
        </label>
        {editing ? (
          <p className="text-xs text-muted">
            Current price {price(dish.currentPrice)}. Change it with the price button so the history is kept.
          </p>
        ) : (
          <label className={labelClass}>
            Price (VND)
            <input type="number" min={0} step="any" value={priceText} onChange={(e) => setPriceText(e.target.value)} className={inputClass} />
          </label>
        )}
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={working}>
            Cancel
          </Button>
          <Button type="submit" disabled={problem !== null} loading={working} title={problem ?? undefined}>
            {working ? 'Saving...' : editing ? 'Save changes' : 'Add dish'}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
};

interface PriceDialogProps {
  dish: Dish;
  onSaved: (message: string) => void;
  onClose: () => void;
}

/** Change a dish's price and see its full price history (`DishPrices`). */
const PriceDialog: React.FC<PriceDialogProps> = ({ dish, onSaved, onClose }) => {
  const [history, setHistory] = useState<DishPriceRecord[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<DishPriceRecord[]>(`/menu/dishes/${dish.id}/prices`)
      .then((res) => {
        if (!cancelled) setHistory(res.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setHistoryError(explain(err, 'Could not load the price history.'));
      });
    return () => {
      cancelled = true;
    };
  }, [dish.id]);

  const next = priceText.trim() === '' ? NaN : Number(priceText);
  const problem = !(Number.isFinite(next) && next >= 0) ? 'Enter a price of 0 or more.' : next === dish.currentPrice ? 'That is already the current price.' : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem || working) return;
    setWorking(true);
    setError(null);
    try {
      await apiClient.put(`/menu/dishes/${dish.id}`, {
        menuCategoryId: dish.menuCategoryId,
        code: dish.code,
        name: dish.name,
        description: dish.description ?? null,
        currentPrice: next,
      });
      onSaved(`${dish.code} price changed to ${price(next)}.`);
    } catch (err) {
      setError(explain(err, 'Could not change the price.'));
      setWorking(false);
    }
  };

  return (
    <ModalShell title={`Price of ${dish.code}`} titleId="price-title" busy={working} onClose={onClose} wide>
      <p className="mt-1 text-sm text-ink-soft">
        {dish.name}: currently <span className="font-semibold text-ink">{price(dish.currentPrice)}</span>. Orders already placed keep the
        price they were sold at.
      </p>
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-2">
        <label className={cx(labelClass, 'min-w-48 flex-1')}>
          New price (VND)
          <input type="number" min={0} step="any" value={priceText} onChange={(e) => setPriceText(e.target.value)} className={inputClass} />
        </label>
        <Button type="submit" disabled={problem !== null} loading={working} title={problem ?? undefined}>
          {working ? 'Saving...' : 'Change price'}
        </Button>
      </form>
      {error && <Notice tone="danger" className="mt-3">{error}</Notice>}
      <h3 className={`mt-5 flex items-center gap-1.5 ${subheadClass}`}>
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        Price history
      </h3>
      {historyError && (
        <Notice tone="danger" className="mt-2">{historyError}</Notice>
      )}
      {!history && !historyError && <LoadingSpinner label="Loading history..." className="p-3" />}
      {history && (
        <table className="mt-2 w-full text-left text-sm" aria-label="Price history">
          <thead className={subheadClass}>
            <tr>
              <th className="py-2 pr-3">Price</th>
              <th className="py-2 pr-3">From</th>
              <th className="py-2">To</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-divider">
            {history.map((h) => (
              <tr key={h.id}>
                <td className="py-2 pr-3 font-semibold tabular-nums text-ink">{price(h.price)}</td>
                <td className="py-2 pr-3 text-ink-soft">{formatDateTime(h.effectiveFrom)}</td>
                <td className="py-2 text-ink-soft">{h.effectiveTo ? formatDateTime(h.effectiveTo) : <span className="font-medium text-success-ink">Current</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-5 flex justify-end">
        <Button variant="secondary" onClick={onClose} disabled={working}>
          Close
        </Button>
      </div>
    </ModalShell>
  );
};

interface MenuTabProps {
  canEdit: boolean;
  canToggle: boolean;
}

const MenuTab: React.FC<MenuTabProps> = ({ canEdit, canToggle }) => {
  const toast = useToast();
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>('code');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState<DishPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [form, setForm] = useState<{ dish: Dish | null } | null>(null);
  const [priceFor, setPriceFor] = useState<Dish | null>(null);
  const [deleting, setDeleting] = useState<Dish | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? '-';

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<MenuCategory[]>('/menu/categories')
      .then((res) => {
        if (!cancelled) setCategories(res.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) toast.error(explain(err, 'Could not load the categories.'));
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<DishPage>('/menu/dishes', {
        params: {
          page,
          pageSize,
          sortBy,
          sortDir,
          ...(search ? { search } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(availableOnly ? { availableOnly: true } : {}),
        },
      })
      .then((res) => {
        if (cancelled) return;
        // Deleting the last dish of the last page leaves that page empty: step back instead of showing nothing.
        if (res.data.items.length === 0 && res.data.totalCount > 0 && page > 1) {
          setPage(Math.max(1, res.data.totalPages));
          return;
        }
        setData(res.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(explain(err, 'Could not load the menu.'));
      });
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, sortBy, sortDir, search, categoryId, availableOnly, version]);

  const toggleSort = (column: SortBy) => {
    if (sortBy === column) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(column);
      setSortDir('asc');
    }
    setPage(1);
  };

  const toggleAvailability = async (dish: Dish) => {
    setTogglingId(dish.id);
    try {
      await apiClient.patch(`/menu/dishes/${dish.id}/availability`, { isAvailable: !dish.isAvailable });
      toast.success(dish.isAvailable ? `${dish.code} marked sold out.` : `${dish.code} is available again.`);
    } catch (err) {
      toast.error(explain(err, 'Could not change availability.'));
    } finally {
      setTogglingId(null);
      reload();
    }
  };

  const confirmDelete = async () => {
    const dish = deleting;
    if (!dish) return;
    setDeleteBusy(true);
    try {
      await apiClient.delete(`/menu/dishes/${dish.id}`);
      toast.success(`${dish.code} deleted.`);
    } catch (err) {
      toast.error(explain(err, 'Could not delete the dish.'));
    } finally {
      setDeleteBusy(false);
      setDeleting(null);
      reload();
    }
  };

  const savedFromDialog = (message: string) => {
    setForm(null);
    setPriceFor(null);
    toast.success(message);
    reload();
  };

  const sortIcon = (column: SortBy) =>
    sortBy !== column ? (
      <ArrowUpDown className="h-3.5 w-3.5 text-faint" aria-hidden="true" />
    ) : sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
    );
  const ariaSort = (column: SortBy): 'ascending' | 'descending' | 'none' =>
    sortBy !== column ? 'none' : sortDir === 'asc' ? 'ascending' : 'descending';
  const sortHeader = (column: SortBy, label: string, align = 'text-left') => (
    <th scope="col" aria-sort={ariaSort(column)} className={`py-2 pr-3 ${align}`}>
      <button type="button" onClick={() => toggleSort(column)} className="inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer hover:text-ink">
        {label}
        {sortIcon(column)}
      </button>
    </th>
  );

  const totalPages = data ? Math.max(1, data.totalPages) : 1;

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative min-w-56 flex-1">
            <label className={labelClass} htmlFor="menu-search">
              Search
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-[3rem] h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              id="menu-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Dish name or code"
              className={cx(inputClass, 'pl-10')}
            />
          </div>
          <label className={labelClass}>
            Category
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Status
            <select
              value={availableOnly ? 'available' : 'all'}
              onChange={(e) => {
                setAvailableOnly(e.target.value === 'available');
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="all">All dishes</option>
              <option value="available">Available only</option>
            </select>
          </label>
          <label className={labelClass}>
            Per page
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className={inputClass}
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {canEdit && (
            <Button onClick={() => setForm({ dish: null })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add dish
            </Button>
          )}
        </div>
      </Card>

      <Card className="p-5">
        {error && <Notice tone="danger" className="mb-3">{error}</Notice>}
        {!data && !error && <LoadingSpinner label="Loading menu..." />}
        {data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" aria-label="Dishes">
                <thead className="text-xs text-muted">
                  <tr>
                    {sortHeader('code', 'Code')}
                    {sortHeader('name', 'Name')}
                    <th scope="col" className="py-2 pr-3 font-bold uppercase tracking-wider">
                      Category
                    </th>
                    {sortHeader('price', 'Price', 'text-right')}
                    <th scope="col" className="py-2 pl-3 pr-3 font-bold uppercase tracking-wider">
                      Availability
                    </th>
                    {canEdit && (
                      <th scope="col" className="py-2 text-right font-bold uppercase tracking-wider">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-divider">
                  {data.items.map((d) => (
                    <tr key={d.id} className={d.isAvailable ? '' : 'bg-sand/60 text-muted'}>
                      <td className="py-2.5 pr-3 font-mono text-xs">{d.code}</td>
                      <td className="py-2.5 pr-3">
                        <span className="font-semibold text-ink">{d.name}</span>
                        {d.description && <span className="block text-xs text-muted">{d.description}</span>}
                      </td>
                      <td className="py-2.5 pr-3">{categoryName(d.menuCategoryId)}</td>
                      <td className="py-2.5 pr-3 text-right font-bold tabular-nums text-ink">{price(d.currentPrice)}</td>
                      <td className="py-2.5 pl-3 pr-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={d.isAvailable}
                          aria-label={`${d.code} available`}
                          disabled={!canToggle || togglingId === d.id}
                          onClick={() => void toggleAvailability(d)}
                          className={`inline-flex items-center gap-2 rounded-full px-1 py-0.5 text-xs font-medium disabled:cursor-not-allowed ${canToggle ? 'cursor-pointer' : ''}`}
                        >
                          <span className={`relative h-5 w-9 rounded-full transition-colors ${d.isAvailable ? 'bg-success' : 'bg-divider-strong'}`}>
                            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-card shadow transition-all ${d.isAvailable ? 'left-4.5' : 'left-0.5'}`} />
                          </span>
                          {d.isAvailable ? 'Available' : 'Sold out'}
                        </button>
                      </td>
                      {canEdit && (
                        <td className="py-2.5 text-right">
                          <div className="inline-flex gap-1.5">
                            <Button variant="secondary" size="sm" aria-label={`Edit ${d.code}`} onClick={() => setForm({ dish: d })}>
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </Button>
                            <Button variant="secondary" size="sm" aria-label={`Price of ${d.code}`} onClick={() => setPriceFor(d)}>
                              <History className="h-3.5 w-3.5" aria-hidden="true" />
                              Price
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              aria-label={`Delete ${d.code}`}
                              onClick={() => setDeleting(d)}
                              className="!border-danger-line !text-brand-dark hover:!bg-danger-tint"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.items.length === 0 && <EmptyState title="No dishes match these filters." />}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
              <span>
                Page {data.totalCount === 0 ? 0 : data.page} of {data.totalCount === 0 ? 0 : totalPages} · {data.totalCount} dish{data.totalCount === 1 ? '' : 'es'}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {form && <DishFormModal dish={form.dish} categories={categories} onSaved={savedFromDialog} onClose={() => setForm(null)} />}
      {priceFor && <PriceDialog dish={priceFor} onSaved={savedFromDialog} onClose={() => setPriceFor(null)} />}
      <ConfirmModal
        open={deleting !== null}
        danger
        title={`Delete ${deleting?.code ?? ''}?`}
        message={`${deleting?.name ?? 'This dish'} and its price history are removed. A dish that appears in order history cannot be deleted; mark it sold out instead.`}
        confirmLabel="Delete dish"
        loading={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};

interface CodeCheck {
  code: string;
  before: boolean | null;
  after: boolean | null;
}

interface ImportOutcome {
  fileName: string;
  result: XmlImportResult | null;
  failure: string | null;
  checks: CodeCheck[];
  checksNote: string | null;
}

/** BillCode values of an XML file, read leniently (a broken file just yields what could be parsed, or nothing). */
const readBillCodes = (xml: string): string[] => {
  try {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const codes = [...doc.getElementsByTagName('BillCode')].map((e) => (e.textContent ?? '').trim()).filter(Boolean);
    return [...new Set(codes)];
  } catch {
    return [];
  }
};

const billExists = async (code: string): Promise<boolean> => {
  const res = await apiClient.get<{ items: { billCode: string }[] }>('/bills', { params: { search: code, pageSize: 100 } });
  return res.data.items.some((b) => b.billCode === code);
};

const formatBytes = (n: number): string => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

const XmlTab: React.FC = () => {
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState<{ fileName: string; bytes: number; bills: number } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const exportBills = async () => {
    setExporting(true);
    try {
      const res = await apiClient.get<Blob>('/xml/bills/export', { responseType: 'blob' });
      const text = await res.data.text();
      const bills = new DOMParser().parseFromString(text, 'application/xml').getElementsByTagName('Bill').length;
      // Content-Disposition is not exposed across origins, so rebuild the name the API uses (UTC date).
      const fileName = `BATCH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-001.xml`;
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExported({ fileName, bytes: res.data.size, bills });
      toast.success(`${fileName} downloaded.`);
    } catch (err) {
      toast.error(explain(err, 'Could not export the bills.'));
    } finally {
      setExporting(false);
    }
  };

  const pick = (candidate: File | null | undefined) => {
    if (!candidate) return;
    setOutcome(null);
    if (!candidate.name.toLowerCase().endsWith('.xml')) {
      setFile(null);
      toast.error('Choose an .xml file.');
      return;
    }
    setFile(candidate);
  };

  const importFile = async () => {
    if (!file || importing) return;
    setImporting(true);
    setOutcome(null);
    try {
      const allCodes = readBillCodes(await file.text());
      const codes = allCodes.slice(0, MAX_CODES_CHECKED);
      // Look at the database before and after so a rejected batch can be shown to have changed nothing.
      const probe = async (): Promise<(boolean | null)[]> => Promise.all(codes.map((c) => billExists(c).catch(() => null)));
      const before = await probe();
      const form = new FormData();
      form.append('file', file);
      let result: XmlImportResult | null = null;
      let failure: string | null = null;
      try {
        const res = await apiClient.post<XmlImportResult>('/xml/bills/import', form, { headers: { 'Content-Type': 'multipart/form-data' } });
        result = res.data;
      } catch (err) {
        const body = axios.isAxiosError(err) ? (err.response?.data as Partial<XmlImportResult> | undefined) : undefined;
        if (axios.isAxiosError(err) && err.response?.status === 400 && body && Array.isArray(body.errors)) {
          result = { isValid: false, importedBillsCount: body.importedBillsCount ?? 0, errors: body.errors };
        } else {
          failure = explain(err, 'The import request failed.');
        }
      }
      const after = await probe();
      const checks = codes.map((code, i) => ({ code, before: before[i] ?? null, after: after[i] ?? null }));
      const truncated = allCodes.length > MAX_CODES_CHECKED;
      setOutcome({
        fileName: file.name,
        result,
        failure,
        checks,
        checksNote: truncated ? `Only the first ${MAX_CODES_CHECKED} bill codes are checked.` : null,
      });
      if (result?.isValid) toast.success(`Imported ${result.importedBillsCount} bill${result.importedBillsCount === 1 ? '' : 's'}.`);
    } catch (err) {
      toast.error(explain(err, 'Could not read the file.'));
    } finally {
      setImporting(false);
    }
  };

  const clear = () => {
    setFile(null);
    setOutcome(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Card as="section" aria-label="Export" className="p-5 lg:self-start">
        <h3 className="text-base font-bold text-ink">Export paid bills</h3>
        <p className="mt-1 text-sm text-ink-soft">Downloads the 50 most recently paid bills as an XML batch that follows BillBatchExchange.xsd.</p>
        <Button onClick={() => void exportBills()} loading={exporting} className="mt-4">
          {!exporting && <Download className="h-4 w-4" aria-hidden="true" />}
          {exporting ? 'Exporting...' : 'Export Paid Bills XML'}
        </Button>
        {exported && (
          <p role="status" className="mt-3 text-sm text-ink-soft">
            Saved <span className="font-mono text-xs">{exported.fileName}</span>: {exported.bills} bill{exported.bills === 1 ? '' : 's'}, {formatBytes(exported.bytes)}.
            {exported.bills === 0 && (
              <span className="mt-1 block text-gold-ink">There are no paid bills yet, and a batch without a Bill element does not pass the XSD.</span>
            )}
          </p>
        )}
      </Card>

      <Card as="section" aria-label="Import" className="p-5">
        <h3 className="text-base font-bold text-ink">Import a bill batch</h3>
        <p className="mt-1 text-sm text-ink-soft">
          The file is checked against the XSD, then the business rules (duplicate bill, unknown table or dish, totals). The import is all or nothing.
        </p>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files[0]);
          }}
          className={cx(
            'mt-4 flex flex-col items-center gap-2 rounded-card border-2 border-dashed p-8 text-center transition-colors duration-200',
            dragging ? 'border-brand bg-brand/8' : 'border-divider-strong bg-sand/60',
          )}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-brand shadow-soft-sm">
            <FileUp className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="text-sm text-ink-soft">Drop an .xml file here, or</p>
          <label className="inline-flex h-11 items-center justify-center rounded-full border border-divider-strong bg-card px-6 text-sm font-bold text-ink hover:bg-sand focus-within:ring-2 focus-within:ring-brand cursor-pointer">
            Choose file
            <input ref={inputRef} type="file" accept=".xml,application/xml,text/xml" aria-label="XML file" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          {file && (
            <p className="text-sm font-medium text-ink">
              {file.name} <span className="font-normal text-muted">({formatBytes(file.size)})</span>
            </p>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <Button onClick={() => void importFile()} disabled={!file} loading={importing}>
            {importing ? 'Importing...' : 'Validate & import'}
          </Button>
          <Button variant="secondary" onClick={clear} disabled={importing || (!file && !outcome)}>
            Clear
          </Button>
        </div>

        {outcome && (
          <div className="mt-5 space-y-4" aria-live="polite">
            {outcome.failure && <Notice tone="danger">{outcome.failure}</Notice>}
            {outcome.result?.isValid && (
              <Notice tone="success" className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Import succeeded: <strong>{outcome.result.importedBillsCount}</strong> bill{outcome.result.importedBillsCount === 1 ? '' : 's'} imported from {outcome.fileName}.
                </span>
              </Notice>
            )}
            {outcome.result && !outcome.result.isValid && (
              <>
                <Notice tone="danger" className="flex items-start gap-2">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {outcome.fileName} was rejected with {outcome.result.errors.length} error{outcome.result.errors.length === 1 ? '' : 's'}. Nothing was imported.
                  </span>
                </Notice>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm" aria-label="Validation errors">
                    <thead className={subheadClass}>
                      <tr>
                        <th className="py-2 pr-3">Line</th>
                        <th className="py-2 pr-3">Column</th>
                        <th className="py-2 pr-3">Severity</th>
                        <th className="py-2">Message</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-divider">
                      {outcome.result.errors.map((e, i) => (
                        <tr key={i}>
                          <td className="py-2 pr-3 font-mono text-xs">{e.lineNumber > 0 ? e.lineNumber : '-'}</td>
                          <td className="py-2 pr-3 font-mono text-xs">{e.linePosition > 0 ? e.linePosition : '-'}</td>
                          <td className="py-2 pr-3">
                            <Badge tone="brand">{e.severity}</Badge>
                          </td>
                          <td className="py-2 text-ink">{e.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted">Line and column are "-" for business-rule errors, which are found after the XML is read.</p>
              </>
            )}
            {outcome.checks.length > 0 && <DbCheck outcome={outcome} />}
          </div>
        )}
      </Card>
    </div>
  );
};

/** Before/after lookup of the file's bill codes: the evidence that a rejected batch left no partial write. */
const DbCheck: React.FC<{ outcome: ImportOutcome }> = ({ outcome }) => {
  const label = (v: boolean | null) => (v === null ? 'unknown' : v ? 'in database' : 'not in database');
  const changed = outcome.checks.filter((c) => c.before === false && c.after === true);
  const rejected = !!outcome.result && !outcome.result.isValid;
  const partial = rejected && changed.length > 0;
  return (
    <section aria-label="Database check">
      <h4 className={`mb-2 ${subheadClass}`}>Database check</h4>
      <table className="w-full text-left text-sm">
        <thead className={subheadClass}>
          <tr>
            <th className="py-2 pr-3">Bill code</th>
            <th className="py-2 pr-3">Before import</th>
            <th className="py-2">After import</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {outcome.checks.map((c) => (
            <tr key={c.code}>
              <td className="py-2 pr-3 font-mono text-xs">{c.code}</td>
              <td className="py-2 pr-3 text-ink-soft">{label(c.before)}</td>
              <td className={`py-2 ${c.before === false && c.after === true ? 'font-medium text-success-ink' : 'text-ink-soft'}`}>{label(c.after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rejected && (
        <p className={`mt-2 text-sm ${partial ? 'font-semibold text-brand-dark' : 'text-success-ink'}`}>
          {partial ? 'Partial write detected: some bills were saved even though the batch was rejected.' : 'No bill from this file was added: 0 partial updates.'}
        </p>
      )}
      {outcome.checksNote && <p className="mt-1 text-xs text-muted">{outcome.checksNote}</p>}
    </section>
  );
};

export const MenuXmlPage: React.FC = () => {
  const { hasRole } = useAuth();
  // Mirrors the API: only Manager/Admin edit the menu; Kitchen, Manager and Admin switch availability; XML is Cashier, Manager, Admin.
  const canEdit = hasRole(['RestaurantManager', 'Administrator']);
  const canToggle = hasRole(['KitchenStaff', 'RestaurantManager', 'Administrator']);
  const canXml = hasRole(['Cashier', 'RestaurantManager', 'Administrator']);
  const [tab, setTab] = useState<Tab>('menu');
  const active: Tab = tab === 'xml' && !canXml ? 'menu' : tab;

  const tabs: { id: Tab; label: string }[] = [
    { id: 'menu', label: 'Menu management' },
    ...(canXml ? [{ id: 'xml' as const, label: 'XML / XSD exchange' }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu & XML Exchange"
        subtitle={
          canEdit
            ? 'Manage dishes, prices and availability, and exchange bill batches as XML.'
            : canToggle
              ? 'Browse the menu and mark dishes sold out when the kitchen runs out.'
              : 'Browse the menu and exchange bill batches as XML.'
        }
      />

      {tabs.length > 1 && <Tabs label="Sections" value={active} tabs={tabs} onChange={setTab} />}

      {active === 'menu' ? <MenuTab canEdit={canEdit} canToggle={canToggle} /> : <XmlTab />}
    </div>
  );
};
