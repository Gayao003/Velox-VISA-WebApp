import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FileSpreadsheet,
  PlusCircle,
  Pencil,
  Trash2,
  MapPin,
  Plus,
  X,
  CalendarDays,
  Wallet,
  Banknote,
  CreditCard,
  FileText,
  ClipboardList,
  Landmark,
  Receipt,
} from 'lucide-react';
import { VisaOutletContext } from '../core/layout/AppLayout';
import { DsrCashReportRecord, DsrReconcilingItem } from '../models/visa';
import { firestoreService } from '../services/firestoreService';
import { ExportService } from '../services/exportService';
import { useDataCache } from '../context/DataCacheContext';
import { authService } from '../core/auth/authService';
import { STATION_DSR_NAMES } from '../data/visaMasterData';
import { formatCurrency, todayIso } from '../lib/format';
import { Button } from '../core/ui/button';
import { Input } from '../core/ui/input';
import { Badge } from '../core/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../core/ui/table';
import { ConfirmationModal } from '../core/modals/ConfirmationModal';
import { useToast } from '../core/ui/toast';
import {
  PageHeader,
  TableToolbar,
  PaginationBar,
  EmptyState,
  SortableHead,
} from '../components/PageShell';

type SortField =
  | 'date'
  | 'stationId'
  | 'shift'
  | 'cashToBeAccounted'
  | 'cashOnHand'
  | 'variance'
  | 'cashless';

const sumCashless = (r: { debit: number; credit: number; gcash: number; paymaya: number }) =>
  (Number(r.debit) || 0) +
  (Number(r.credit) || 0) +
  (Number(r.gcash) || 0) +
  (Number(r.paymaya) || 0);

const sumReconciling = (items?: DsrReconcilingItem[]) =>
  (items || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);

export const DsrFuelSalesView: React.FC = () => {
  const { selectedStation, lovs } = useOutletContext<VisaOutletContext>();
  const { toast } = useToast();
  const currentUser = authService.getCurrentUser();

  const { dsrCashReports: records } = useDataCache();
  const [searchTerm, setSearchTerm] = useState('');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [reconcileFilter, setReconcileFilter] = useState<'all' | 'with_items' | 'variance'>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<DsrCashReportRecord | null>(null);
  const [toDelete, setToDelete] = useState<DsrCashReportRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state matching VISA Load Files Update 2.0/DSR schema
  const [stationId, setStationId] = useState('VLX-AG1');
  const [station, setStation] = useState(STATION_DSR_NAMES['VLX-AG1'] || '');
  const [date, setDate] = useState(todayIso());
  const [shift, setShift] = useState('1ST SHIFT');
  const [cashToBeAccounted, setCashToBeAccounted] = useState<number>(0);
  const [cashOnHand, setCashOnHand] = useState<number>(0);
  const [dateDeposited, setDateDeposited] = useState('');
  const [cashDeposited, setCashDeposited] = useState<number>(0);
  const [debit, setDebit] = useState<number>(0);
  const [credit, setCredit] = useState<number>(0);
  const [gcash, setGcash] = useState<number>(0);
  const [paymaya, setPaymaya] = useState<number>(0);
  const [reconcilingItems, setReconcilingItems] = useState<DsrReconcilingItem[]>([]);

  const openModal = (rec?: DsrCashReportRecord) => {
    if (rec) {
      setEditing(rec);
      setStationId(rec.stationId);
      setStation(rec.station || STATION_DSR_NAMES[rec.stationId] || rec.stationId);
      setDate(rec.date);
      setShift(rec.shift);
      setCashToBeAccounted(rec.cashToBeAccounted);
      setCashOnHand(rec.cashOnHand);
      setDateDeposited(rec.dateDeposited || '');
      setCashDeposited(rec.cashDeposited || 0);
      setDebit(rec.debit || 0);
      setCredit(rec.credit || 0);
      setGcash(rec.gcash || 0);
      setPaymaya(rec.paymaya || 0);
      setReconcilingItems(rec.reconcilingItems ? [...rec.reconcilingItems] : []);
    } else {
      const defaultSt =
        selectedStation !== 'All Stations' ? selectedStation : lovs.stations[0] || 'VLX-AG1';
      setEditing(null);
      setStationId(defaultSt);
      setStation(STATION_DSR_NAMES[defaultSt] || defaultSt);
      setDate(todayIso());
      setShift(lovs.shifts[0] || '1ST SHIFT');
      setCashToBeAccounted(0);
      setCashOnHand(0);
      setDateDeposited('');
      setCashDeposited(0);
      setDebit(0);
      setCredit(0);
      setGcash(0);
      setPaymaya(0);
      setReconcilingItems([]);
    }
    setIsModalOpen(true);
  };

  const handleStationChange = (newSt: string) => {
    setStationId(newSt);
    setStation(STATION_DSR_NAMES[newSt] || newSt);
  };

  const addReconcilingRow = () =>
    setReconcilingItems((prev) => [...prev, { item: '', amount: 0 }]);

  const updateReconcilingRow = (idx: number, patch: Partial<DsrReconcilingItem>) =>
    setReconcilingItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );

  const removeReconcilingRow = (idx: number) =>
    setReconcilingItems((prev) => prev.filter((_, i) => i !== idx));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const cta = Number(cashToBeAccounted) || 0;
      const coh = Number(cashOnHand) || 0;
      const cleanItems = reconcilingItems
        .filter((x) => x.item.trim() !== '' || Number(x.amount) !== 0)
        .map((x) => ({ item: x.item.trim(), amount: Number(x.amount) || 0 }));

      const rec: DsrCashReportRecord = {
        id: editing?.id || `dsr_${Date.now()}`,
        stationId,
        station: station.trim() || STATION_DSR_NAMES[stationId] || stationId,
        date,
        shift,
        cashToBeAccounted: cta,
        cashOnHand: coh,
        variance: Number((coh - cta).toFixed(2)),
        dateDeposited: dateDeposited.trim(),
        cashDeposited: Number(cashDeposited) || 0,
        debit: Number(debit) || 0,
        credit: Number(credit) || 0,
        gcash: Number(gcash) || 0,
        paymaya: Number(paymaya) || 0,
        reconcilingItems: cleanItems,
        createdBy: editing?.createdBy || currentUser?.fullName || 'Operator',
        createdAt: editing?.createdAt || now,
        updatedAt: now,
      };
      await firestoreService.save('dsr_cash_reports', rec);
      toast(editing ? 'DSR record updated' : 'DSR record added', 'success');
      setIsModalOpen(false);
    } catch (err: any) {
      toast(err?.message || 'Failed to save DSR record', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await firestoreService.remove('dsr_cash_reports', toDelete.id);
      toast('DSR record deleted', 'info');
      setToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase();
    const list = records.filter((r) => {
      const matchStation = selectedStation === 'All Stations' || r.stationId === selectedStation;
      const matchShift = shiftFilter === 'all' || r.shift === shiftFilter;
      const matchReconcile =
        reconcileFilter === 'all' ||
        (reconcileFilter === 'with_items' && (r.reconcilingItems || []).length > 0) ||
        (reconcileFilter === 'variance' && Math.abs(Number(r.variance) || 0) >= 0.01);
      const matchSearch =
        !q ||
        r.stationId.toLowerCase().includes(q) ||
        r.station.toLowerCase().includes(q) ||
        r.shift.toLowerCase().includes(q) ||
        r.date.toLowerCase().includes(q) ||
        (r.reconcilingItems || []).some((x) => x.item.toLowerCase().includes(q));
      return matchStation && matchShift && matchReconcile && matchSearch;
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'stationId': cmp = a.stationId.localeCompare(b.stationId); break;
        case 'shift': cmp = a.shift.localeCompare(b.shift); break;
        case 'cashToBeAccounted': cmp = a.cashToBeAccounted - b.cashToBeAccounted; break;
        case 'cashOnHand': cmp = a.cashOnHand - b.cashOnHand; break;
        case 'variance': cmp = a.variance - b.variance; break;
        case 'cashless': cmp = sumCashless(a) - sumCashless(b); break;
        case 'date':
        default:
          cmp = (a.date || '').localeCompare(b.date || '') || a.shift.localeCompare(b.shift);
          break;
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [records, selectedStation, shiftFilter, reconcileFilter, searchTerm, sortField, sortOrder]);

  const totalEntries = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const validPage = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () => filtered.slice((validPage - 1) * pageSize, validPage * pageSize),
    [filtered, validPage, pageSize]
  );

  const selectedRecord =
    paginated.find((record) => record.id === selectedRecordId) || paginated[0] || null;

  const summary = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          cashToBeAccounted: acc.cashToBeAccounted + (Number(r.cashToBeAccounted) || 0),
          cashOnHand: acc.cashOnHand + (Number(r.cashOnHand) || 0),
          variance: acc.variance + (Number(r.variance) || 0),
          debit: acc.debit + (Number(r.debit) || 0),
          credit: acc.credit + (Number(r.credit) || 0),
          gcash: acc.gcash + (Number(r.gcash) || 0),
          paymaya: acc.paymaya + (Number(r.paymaya) || 0),
          reconcilingTotal: acc.reconcilingTotal + sumReconciling(r.reconcilingItems),
          reconcilingCount: acc.reconcilingCount + (r.reconcilingItems || []).length,
        }),
        {
          cashToBeAccounted: 0,
          cashOnHand: 0,
          variance: 0,
          debit: 0,
          credit: 0,
          gcash: 0,
          paymaya: 0,
          reconcilingTotal: 0,
          reconcilingCount: 0,
        }
      ),
    [filtered]
  );

  const totalCashless = summary.debit + summary.credit + summary.gcash + summary.paymaya;
  const liveVariance = (Number(cashOnHand) || 0) - (Number(cashToBeAccounted) || 0);

  return (
    <div className="min-h-full w-full space-y-4 bg-[#F4F8FC] px-2 py-3 font-sans text-[#173B5B] animate-in fade-in duration-200 sm:px-3 sm:py-4">
      <PageHeader
        breadcrumb="DSR Cash Consolidated"
        title="Daily Sales Report (DSR)"
        countLabel={`${totalEntries} ${totalEntries === 1 ? 'Shift' : 'Shifts'}`}
        subtitle={
          <>
            <MapPin className="h-3 w-3 text-[#0A4B7F]" />
            <span>Cash Consolidated — Cash Accounting, Cashless Tenders & Reconciling Items</span>
            <span className="text-slate-300">•</span>
            <span className="font-bold text-[#073F78]">{selectedStation}</span>
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                ExportService.exportDsrCashReports(filtered);
                toast('Exported DSR Cash Consolidated to Excel', 'success');
              }}
              className="!h-9 border-[#CDE8EC] bg-white px-3 text-xs font-bold text-[#0A4B7F] hover:bg-[#EAF9F8]"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Export Excel</span>
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => openModal()}
              className="!h-9 !bg-[#052F60] px-3 text-xs font-bold text-white shadow-sm hover:!bg-[#073F78]"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add DSR Entry</span>
            </Button>
          </>
        }
      />

      {/* SUMMARY KPI CARDS */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {[
          {
            label: 'Cash on Hand',
            value: `₱${formatCurrency(summary.cashOnHand)}`,
            detail: `Expected: ₱${formatCurrency(summary.cashToBeAccounted)}`,
            icon: Wallet,
            valueClass: 'text-[#073F78]',
          },
          {
            label: 'Net Over / Short Variance',
            value: `${summary.variance >= 0 ? '+' : ''}₱${formatCurrency(summary.variance)}`,
            detail: 'Cash on Hand − Cash to be Accounted',
            icon: Receipt,
            valueClass: summary.variance < -0.01 ? 'text-red-600' : summary.variance > 0.01 ? 'text-emerald-600' : 'text-[#073F78]',
          },
          {
            label: 'Cashless Payments',
            value: `₱${formatCurrency(totalCashless)}`,
            detail: `Debit ₱${formatCurrency(summary.debit)} • Credit ₱${formatCurrency(summary.credit)}`,
            icon: CreditCard,
            valueClass: 'text-[#073F78]',
          },
          {
            label: `Reconciling Items (${summary.reconcilingCount})`,
            value: `₱${formatCurrency(summary.reconcilingTotal)}`,
            detail: 'Total value of reconciling items',
            icon: ClipboardList,
            valueClass: 'text-[#073F78]',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-xl border border-[#DCE7F0] bg-white px-4 py-3.5 shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.11em] text-slate-500">{item.label}</p>
                  <p className={`mt-2 truncate text-[21px] font-extrabold leading-tight tracking-tight tabular-nums ${item.valueClass}`}>{item.value}</p>
                  <p className="mt-1.5 truncate text-[11px] font-medium text-slate-500">{item.detail}</p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E2F8F7] text-[#0A4B7F]">
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* SEARCH AND FILTERS */}
      <section className="rounded-xl border border-[#DCE7F0] bg-white p-3 shadow-sm shadow-slate-900/[0.025]">
        <TableToolbar
          searchTerm={searchTerm}
          onSearchChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search by Station, Date, Shift, or Reconciling Item..."
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={shiftFilter}
                onChange={(event) => {
                  setShiftFilter(event.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 cursor-pointer rounded-lg border border-[#D7E3ED] bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
              >
                <option value="all">All Shifts</option>
                {lovs.shifts.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <select
                value={reconcileFilter}
                onChange={(event) => {
                  setReconcileFilter(event.target.value as 'all' | 'with_items' | 'variance');
                  setCurrentPage(1);
                }}
                className="h-9 cursor-pointer rounded-lg border border-[#D7E3ED] bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
              >
                <option value="all">All Records</option>
                <option value="with_items">With Reconciling Items</option>
                <option value="variance">With Variance</option>
              </select>
            </div>
          }
        />
      </section>

      {/* DSR TABLE AND DETAILS */}
      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_310px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
          {paginated.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No DSR Records Found"
                description="Add a DSR shift record or adjust your search and filters."
                actionLabel="Add DSR Entry"
                onAction={() => openModal()}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[980px]">
                <TableHeader>
                  <TableRow className="bg-[#EAF2FA] hover:bg-[#EAF2FA]">
                    <SortableHead field="date" activeField={sortField} onSort={handleSort}>Date</SortableHead>
                    <SortableHead field="stationId" activeField={sortField} onSort={handleSort}>Station</SortableHead>
                    <SortableHead field="shift" activeField={sortField} onSort={handleSort}>Shift</SortableHead>
                    <SortableHead field="cashToBeAccounted" activeField={sortField} onSort={handleSort} className="text-right">Cash to Account</SortableHead>
                    <SortableHead field="cashOnHand" activeField={sortField} onSort={handleSort} className="text-right">Cash on Hand</SortableHead>
                    <SortableHead field="variance" activeField={sortField} onSort={handleSort} className="text-right">Variance</SortableHead>
                    <SortableHead field="cashless" activeField={sortField} onSort={handleSort} className="text-right">Cashless</SortableHead>
                    <TableHead>Reconciling Items</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((record) => {
                    const recSum = sumReconciling(record.reconcilingItems);
                    const recCount = (record.reconcilingItems || []).length;
                    const isSelected = selectedRecord?.id === record.id;
                    return (
                      <TableRow
                        key={record.id}
                        onClick={() => setSelectedRecordId(record.id)}
                        className={`cursor-pointer border-b border-[#E5ECF4] transition-colors ${
                          isSelected ? 'bg-[#DCECF8]' : 'hover:bg-[#F7FAFD]'
                        }`}
                      >
                        <TableCell className="whitespace-nowrap text-xs font-semibold text-slate-800">{record.date}</TableCell>
                        <TableCell>
                          <span className="text-xs font-extrabold text-[#073F78]">{record.stationId}</span>
                          <div className="mt-0.5 max-w-[160px] truncate text-[10px] text-slate-500" title={record.station}>{record.station}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs font-semibold text-[#0A4B7F]">{record.shift}</TableCell>
                        <TableCell className="whitespace-nowrap text-right text-xs tabular-nums text-slate-700">₱{formatCurrency(record.cashToBeAccounted)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right text-xs font-extrabold tabular-nums text-[#073F78]">₱{formatCurrency(record.cashOnHand)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <Badge variant={record.variance < -0.01 ? 'danger' : record.variance > 0.01 ? 'success' : 'secondary'}>
                            {record.variance >= 0 ? '+' : ''}₱{formatCurrency(record.variance)}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right text-xs font-semibold tabular-nums text-slate-700">₱{formatCurrency(sumCashless(record))}</TableCell>
                        <TableCell className="max-w-[190px]">
                          {recCount === 0 ? <span className="text-xs text-slate-400">—</span> : (
                            <div className="space-y-0.5">
                              <Badge variant="warning" className="font-mono">{recCount} item(s) • ₱{formatCurrency(recSum)}</Badge>
                              <div className="truncate text-[11px] text-slate-500" title={(record.reconcilingItems || []).map((item) => `${item.item}: ₱${formatCurrency(item.amount)}`).join('\n')}>
                                {record.reconcilingItems?.[0]?.item}
                              </div>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right" onClick={(event) => event.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => openModal(record)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#DCECF8] hover:text-[#0A4B7F]" title="Edit DSR entry" aria-label={`Edit DSR entry ${record.stationId} ${record.date}`}>
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => setToDelete(record)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600" title="Delete DSR entry" aria-label={`Delete DSR entry ${record.stationId} ${record.date}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {paginated.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EDF4] px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">
                Showing {Math.min((validPage - 1) * pageSize + 1, totalEntries)}–{Math.min(validPage * pageSize, totalEntries)} of {totalEntries} DSR entries
              </span>
              <PaginationBar currentPage={validPage} totalPages={totalPages} totalEntries={totalEntries} pageSize={pageSize} onPageChange={setCurrentPage} />
            </div>
          )}
        </div>

        <aside className="space-y-4 xl:sticky xl:top-3">
          {/* DSR DETAILS */}
          <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white">
              <FileText className="h-4 w-4 text-[#B8F4F2]" />
              <h2 className="text-sm font-extrabold">DSR Details</h2>
            </div>
            {selectedRecord ? (
              <div className="p-4">
                <dl className="divide-y divide-[#E5EDF4]">
                  {[
                    ['Station ID', selectedRecord.stationId],
                    ['Station Name', selectedRecord.station || '—'],
                    ['Shift', selectedRecord.shift],
                    ['Date', selectedRecord.date],
                    ['Date Deposited', selectedRecord.dateDeposited || '—'],
                    ['Created By', selectedRecord.createdBy || '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[105px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                      <dt className="font-medium text-slate-500">{label}</dt>
                      <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-2 space-y-2 rounded-lg bg-[#EAF3FA] p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-600">Cash to be Accounted</span>
                    <span className="font-bold tabular-nums text-[#073F78]">₱{formatCurrency(selectedRecord.cashToBeAccounted)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-600">Cash on Hand</span>
                    <span className="font-extrabold tabular-nums text-[#073F78]">₱{formatCurrency(selectedRecord.cashOnHand)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#D5E5F0] pt-2 text-xs">
                    <span className="font-bold text-slate-700">Variance</span>
                    <span className={`font-extrabold tabular-nums ${selectedRecord.variance < -0.01 ? 'text-red-600' : selectedRecord.variance > 0.01 ? 'text-emerald-700' : 'text-[#073F78]'}`}>
                      {selectedRecord.variance >= 0 ? '+' : ''}₱{formatCurrency(selectedRecord.variance)}
                    </span>
                  </div>
                </div>
                <Button type="button" variant="primary" onClick={() => openModal(selectedRecord)} className="mt-3 w-full !bg-[#052F60] text-xs font-bold text-white hover:!bg-[#073F78]">
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit Selected DSR
                </Button>
              </div>
            ) : (
              <div className="flex min-h-[180px] flex-col items-center justify-center px-5 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E2F8F7] text-[#0A4B7F]"><FileText className="h-5 w-5" /></span>
                <p className="text-xs font-bold text-[#073F78]">No DSR entry selected</p>
                <p className="mt-1 text-[11px] text-slate-500">Select a row to review its DSR details.</p>
              </div>
            )}
          </section>

          {/* CASHLESS BREAKDOWN */}
          <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white">
              <CreditCard className="h-4 w-4 text-[#B8F4F2]" />
              <h2 className="text-sm font-extrabold">Cashless Breakdown</h2>
            </div>
            {selectedRecord ? (
              <div className="divide-y divide-[#E5EDF4] px-4">
                {[
                  ['Debit', selectedRecord.debit],
                  ['Credit', selectedRecord.credit],
                  ['GCash', selectedRecord.gcash],
                  ['PayMaya', selectedRecord.paymaya],
                ].map(([label, value]) => (
                  <div key={String(label)} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <span className="font-medium text-slate-500">{label}</span>
                    <span className="font-bold tabular-nums text-slate-800">₱{formatCurrency(Number(value) || 0)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3 py-3 text-xs">
                  <span className="font-extrabold text-[#073F78]">Total Cashless</span>
                  <span className="font-extrabold tabular-nums text-[#0A4B7F]">₱{formatCurrency(sumCashless(selectedRecord))}</span>
                </div>
              </div>
            ) : <p className="p-4 text-xs text-slate-400">Select a DSR entry to view payment breakdown.</p>}
          </section>

          {/* RECONCILING ITEMS */}
          <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white">
              <ClipboardList className="h-4 w-4 text-[#B8F4F2]" />
              <h2 className="text-sm font-extrabold">Reconciling Items</h2>
            </div>
            {selectedRecord && (selectedRecord.reconcilingItems || []).length > 0 ? (
              <div className="divide-y divide-[#E5EDF4] px-4">
                {(selectedRecord.reconcilingItems || []).map((item, index) => (
                  <div key={`${item.item}-${index}`} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                    <span className="min-w-0 break-words font-medium text-slate-600">{item.item || 'Unnamed item'}</span>
                    <span className="shrink-0 font-bold tabular-nums text-slate-800">₱{formatCurrency(item.amount)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3 py-3 text-xs">
                  <span className="font-extrabold text-[#073F78]">Total Reconciling</span>
                  <span className="font-extrabold tabular-nums text-[#0A4B7F]">₱{formatCurrency(sumReconciling(selectedRecord.reconcilingItems))}</span>
                </div>
              </div>
            ) : (
              <p className="p-4 text-xs text-slate-400">{selectedRecord ? 'No reconciling items recorded for this shift.' : 'Select a DSR entry to view reconciling items.'}</p>
            )}
          </section>
        </aside>
      </section>

      {/* ADD / EDIT DSR FORM */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5">
          <div role="dialog" aria-modal="true" aria-label={editing ? 'Edit DSR Cash Report' : 'Add DSR Cash Report'} className="max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <form onSubmit={handleSave} className="space-y-4 p-4 sm:p-5">
              <div className="relative isolate overflow-hidden rounded-xl bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-5 py-4 text-white shadow-sm">
                <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.06]" />
                <div className="pointer-events-none absolute -bottom-14 right-20 h-24 w-56 rotate-[-12deg] rounded-[50%] border-t-[5px] border-[#17D5D2]/70" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#B8F4F2]"><Banknote className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#B8F4F2]">DSR CASH ENTRY</p>
                      <h2 className="mt-0.5 text-lg font-bold leading-tight tracking-tight text-white sm:text-xl">{editing ? 'Edit DSR Cash Report' : 'Add DSR Cash Report'}</h2>
                      <p className="mt-1 text-[10px] font-medium text-white/65">Enter shift cash accounting, deposits, cashless tenders and reconciling items</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="Close DSR form"><X className="h-4 w-4" /></button>
                </div>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">
                <div className="min-w-0 space-y-4">
                  {/* STATION AND SHIFT */}
                  <section className="overflow-hidden rounded-xl border border-[#DCE7F0]">
                    <div className="flex items-center gap-2.5 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <CalendarDays className="h-4 w-4 text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">Station & Shift Information</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Station ID <span className="text-red-500">*</span></label>
                        <select value={stationId} onChange={(event) => handleStationChange(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15">
                          {lovs.stations.map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Station Name <span className="text-red-500">*</span></label>
                        <Input value={station} onChange={(event) => setStation(event.target.value)} placeholder="Enter station name" required className="h-9" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Date <span className="text-red-500">*</span></label>
                        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required className="h-9" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Shift <span className="text-red-500">*</span></label>
                        <select value={shift} onChange={(event) => setShift(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15">
                          {lovs.shifts.map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                      </div>
                    </div>
                  </section>

                  {/* CASH ACCOUNTING AND DEPOSIT */}
                  <section className="overflow-hidden rounded-xl border border-[#DCE7F0]">
                    <div className="flex items-center gap-2.5 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <Wallet className="h-4 w-4 text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">Cash Accounting & Deposit</h3>
                      <span className={`ml-auto text-[11px] font-extrabold tabular-nums ${liveVariance < -0.01 ? 'text-rose-200' : liveVariance > 0.01 ? 'text-emerald-200' : 'text-white/80'}`}>Variance: {liveVariance >= 0 ? '+' : ''}₱{formatCurrency(liveVariance)}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">Cash to be Accounted (₱)</label><Input type="number" step="0.01" value={cashToBeAccounted} onChange={(event) => setCashToBeAccounted(parseFloat(event.target.value) || 0)} className="h-9" /></div>
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">Cash on Hand (₱) <span className="text-red-500">*</span></label><Input type="number" step="0.01" value={cashOnHand} onChange={(event) => setCashOnHand(parseFloat(event.target.value) || 0)} required className="h-9" /></div>
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">Date Deposited</label><Input type="date" value={dateDeposited} onChange={(event) => setDateDeposited(event.target.value)} className="h-9" /></div>
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">Cash Deposited (₱)</label><Input type="number" step="0.01" value={cashDeposited} onChange={(event) => setCashDeposited(parseFloat(event.target.value) || 0)} className="h-9" /></div>
                    </div>
                  </section>

                  {/* CASHLESS TENDERS */}
                  <section className="overflow-hidden rounded-xl border border-[#DCE7F0]">
                    <div className="flex items-center gap-2.5 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <CreditCard className="h-4 w-4 text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">Cashless Payments</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">Debit (₱)</label><Input type="number" step="0.01" value={debit} onChange={(event) => setDebit(parseFloat(event.target.value) || 0)} className="h-9" /></div>
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">Credit (₱)</label><Input type="number" step="0.01" value={credit} onChange={(event) => setCredit(parseFloat(event.target.value) || 0)} className="h-9" /></div>
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">GCash (₱)</label><Input type="number" step="0.01" value={gcash} onChange={(event) => setGcash(parseFloat(event.target.value) || 0)} className="h-9" /></div>
                      <div><label className="mb-1 block text-xs font-semibold text-slate-600">PayMaya (₱)</label><Input type="number" step="0.01" value={paymaya} onChange={(event) => setPaymaya(parseFloat(event.target.value) || 0)} className="h-9" /></div>
                    </div>
                  </section>

                  {/* RECONCILING ITEMS */}
                  <section className="overflow-hidden rounded-xl border border-[#DCE7F0]">
                    <div className="flex items-center justify-between gap-3 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <div className="flex items-center gap-2.5"><ClipboardList className="h-4 w-4 text-[#B8F4F2]" /><h3 className="text-xs font-bold uppercase tracking-wide text-white">Reconciling Items</h3></div>
                      <button type="button" onClick={addReconcilingRow} className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/20"><Plus className="h-3.5 w-3.5" /> Add Item</button>
                    </div>
                    <div className="space-y-2 p-4">
                      {reconcilingItems.length === 0 ? (
                        <p className="text-xs text-slate-400">No reconciling items for this shift.</p>
                      ) : reconcilingItems.map((row, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <div className="min-w-0 flex-1"><Input value={row.item} onChange={(event) => updateReconcilingRow(index, { item: event.target.value })} placeholder="e.g. CHARGE TO ..." className="h-9" /></div>
                          <div className="w-32 shrink-0"><Input type="number" step="0.01" value={row.amount} onChange={(event) => updateReconcilingRow(index, { amount: parseFloat(event.target.value) || 0 })} placeholder="Amount" className="h-9" /></div>
                          <button type="button" onClick={() => removeReconcilingRow(index)} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600" aria-label={`Remove reconciling item ${index + 1}`}><X className="h-4 w-4" /></button>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* LIVE DSR SUMMARY */}
                <aside className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025] xl:sticky xl:top-0">
                  <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white">
                          <Receipt className="h-4 w-4 text-[#B8F4F2]" />
                    <h3 className="text-sm font-extrabold">DSR Summary</h3>
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="space-y-2 border-b border-[#E5EDF4] pb-3 text-xs">
                      <div className="flex justify-between gap-2"><span className="text-slate-500">Station ID</span><strong className="text-slate-800">{stationId}</strong></div>
                      <div className="flex justify-between gap-2"><span className="text-slate-500">Shift</span><strong className="text-slate-800">{shift}</strong></div>
                      <div className="flex justify-between gap-2"><span className="text-slate-500">Date</span><strong className="text-slate-800">{date}</strong></div>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between gap-2"><span className="text-slate-500">Cash to Account</span><strong className="tabular-nums text-slate-800">₱{formatCurrency(cashToBeAccounted)}</strong></div>
                      <div className="flex justify-between gap-2"><span className="text-slate-500">Cash on Hand</span><strong className="tabular-nums text-slate-800">₱{formatCurrency(cashOnHand)}</strong></div>
                      <div className={`flex justify-between gap-2 rounded-lg px-3 py-2 ${liveVariance < -0.01 ? 'bg-rose-50' : liveVariance > 0.01 ? 'bg-emerald-50' : 'bg-[#EAF3FA]'}`}><span className="font-bold text-slate-700">Variance</span><strong className={`tabular-nums ${liveVariance < -0.01 ? 'text-rose-700' : liveVariance > 0.01 ? 'text-emerald-700' : 'text-[#073F78]'}`}>{liveVariance >= 0 ? '+' : ''}₱{formatCurrency(liveVariance)}</strong></div>
                    </div>
                    <div className="border-t border-[#E5EDF4] pt-3">
                      <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Cashless Total</p>
                      <p className="text-xl font-extrabold tabular-nums text-[#073F78]">₱{formatCurrency((Number(debit) || 0) + (Number(credit) || 0) + (Number(gcash) || 0) + (Number(paymaya) || 0))}</p>
                    </div>
                    <div className="border-t border-[#E5EDF4] pt-3">
                      <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Reconciling Items</p>
                      <p className="text-xl font-extrabold tabular-nums text-[#073F78]">₱{formatCurrency(sumReconciling(reconcilingItems))}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{reconcilingItems.length} item(s)</p>
                    </div>
                  </div>
                </aside>
              </div>

              <div className="flex flex-col-reverse items-center justify-between gap-2 border-t border-[#DFE9F2] pt-4 sm:flex-row">
                <p className="text-[11px] text-slate-400"><span className="text-red-500">*</span> Required fields</p>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none">Cancel</Button>
                  <Button type="submit" variant="primary" isLoading={isSaving} className="flex-1 !bg-[#052F60] hover:!bg-[#073F78] sm:flex-none">{editing ? 'Update Entry' : 'Save Entry'}</Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete DSR Cash Report"
        description={`Delete DSR for ${toDelete?.stationId} (${toDelete?.date} • ${toDelete?.shift})?`}
        confirmText="Delete"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
};
