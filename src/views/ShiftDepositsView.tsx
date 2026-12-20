import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FileSpreadsheet, PlusCircle, Pencil, Trash2, MapPin, Landmark,
  CalendarDays, FileText, Wallet, Banknote, Receipt, X,
} from 'lucide-react';
import { VisaOutletContext } from '../core/layout/AppLayout';
import { ShiftDepositRecord } from '../models/visa';
import { firestoreService } from '../services/firestoreService';
import { ExportService } from '../services/exportService';
import { useDataCache } from '../context/DataCacheContext';
import { authService } from '../core/auth/authService';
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

type SortField = 'date' | 'stationId' | 'depositSlipRef' | 'source' | 'amount' | 'depositType';

const BANK_OPTIONS = [
  {
    name: 'BDO',
    accounts: [
      '0202528258',
      '0696785269',
    ],
  },

  {
    name: 'FIRST VALLEY BANK',
    accounts: [
      '2158585698',
      '2169798858',
    ],
  },
];
export const ShiftDepositsView: React.FC = () => {
  const { selectedStation, lovs } = useOutletContext<VisaOutletContext>();
  const { toast } = useToast();
  const currentUser = authService.getCurrentUser();

  const { deposits: records } = useDataCache();
  const isLoading = false;
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShiftDepositRecord | null>(null);
  const [toDelete, setToDelete] = useState<ShiftDepositRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [stationId, setStationId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [shift, setShift] = useState('');
  const [depositSlipRef, setDepositSlipRef] = useState('');
  const [source, setSource] = useState('');
  const formatAmount = (value: string) => {
  const cleaned = value.replace(/,/g, '');

  if (cleaned === '') return '';

  const parts = cleaned.split('.');
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimalPart = parts.length > 1 ? '.' + parts[1].slice(0, 2) : '';

  return integerPart + decimalPart;
};
  const [amount, setAmount] = useState<string>('');
  const [depositType, setDepositType] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');

  const selectedBank = BANK_OPTIONS.find(
    (bank) => bank.name === bankName
  );
const [showCancelConfirm, setShowCancelConfirm] = useState(false);

const availableAccounts = selectedBank?.accounts || [];

  const openModal = (rec?: ShiftDepositRecord) => {
    if (rec) {
      setEditing(rec);
      setStationId(rec.stationId);
      setDate(rec.date);
      setShift(rec.shift);
      setDepositSlipRef(rec.depositSlipRef);
      setSource(rec.source || '');
      setAmount(String(rec.amount));
      setDepositType(rec.depositType);
      setBankName(rec.bankName);
      setBankAccountNo(rec.bankAccountNo);
    } else {
      setEditing(null);
      setStationId(
        selectedStation !== 'All Stations' ? selectedStation : lovs.stations[0] || 'VLX-AG1'
      );
      setDate(todayIso());
      // New deposits must require an explicit shift selection and manual slip reference.
      setShift('');
      setDepositSlipRef('');
      setSource('');
      setAmount('');
      setDepositType(lovs.depositTypes[0] || '');
      setBankName('');
      setBankAccountNo('');
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!shift.trim()) {
      toast('Please select a shift', 'error');
      return;
    }
    if (!depositSlipRef.trim()) {
      toast('Please enter the deposit slip reference', 'error');
      return;
    }
    if (Number(amount.replace(/,/g, '')) <= 0) {
      toast('Please enter a valid deposit amount', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const rec: ShiftDepositRecord = {
        id: editing?.id || `sdep_${Date.now()}`,
        stationId,
        date,
        shift,
        depositSlipRef: depositSlipRef.trim(),
        source,
        amount: Number(amount.replace(/,/g, '')) || 0,
        depositType,
        bankName: bankName.trim(),
        bankAccountNo: bankAccountNo.trim(),
        createdBy: editing?.createdBy || currentUser?.fullName || 'Operator',
        createdAt: editing?.createdAt || now,
        updatedAt: now,
      };
      await firestoreService.save('shift_deposits', rec);
      toast(editing ? 'Shift deposit updated' : 'Shift deposit added', 'success');
      setIsModalOpen(false);
    } catch (err: any) {
      toast(err?.message || 'Failed to save shift deposit', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await firestoreService.remove('shift_deposits', toDelete.id);
      toast('Shift deposit deleted', 'info');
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
      const matchType = typeFilter === 'all' || r.depositType === typeFilter;
      // Deposit dates are stored as YYYY-MM-DD, so inclusive string comparison is reliable.
      const recordDate = r.date || '';
      const matchDate =
        (!dateFrom || recordDate >= dateFrom) &&
        (!dateTo || recordDate <= dateTo);
      const matchSearch =
        !q ||
        r.stationId.toLowerCase().includes(q) ||
        r.depositSlipRef.toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q) ||
        r.bankName.toLowerCase().includes(q) ||
        r.bankAccountNo.toLowerCase().includes(q);
      return matchStation && matchType && matchDate && matchSearch;
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'stationId': cmp = a.stationId.localeCompare(b.stationId); break;
        case 'depositSlipRef': cmp = a.depositSlipRef.localeCompare(b.depositSlipRef); break;
        case 'source': cmp = a.source.localeCompare(b.source); break;
        case 'amount': cmp = a.amount - b.amount; break;
        case 'depositType': cmp = a.depositType.localeCompare(b.depositType); break;
        case 'date':
        default: cmp = (a.date || '').localeCompare(b.date || ''); break;
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [records, selectedStation, typeFilter, dateFrom, dateTo, searchTerm, sortField, sortOrder]);

  const totalEntries = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const validPage = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () => filtered.slice((validPage - 1) * pageSize, validPage * pageSize),
    [filtered, validPage, pageSize]
  );

  const selectedRecord = paginated.find((record) => record.id === selectedRecordId) || paginated[0] || null;

  const summary = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          total: acc.total + (Number(r.amount) || 0),
          cash: acc.cash + (r.depositType === 'Cash' ? Number(r.amount) || 0 : 0),
          cheque: acc.cheque + (r.depositType === 'Cheque' ? Number(r.amount) || 0 : 0),
        }),
        { total: 0, cash: 0, cheque: 0 }
      ),
    [filtered]
  );




  return (
    <div className="min-h-full w-full space-y-4 bg-[#F4F8FC] px-2 py-3 font-sans text-[#1B3555] animate-in fade-in duration-200 sm:px-3 sm:py-4">
      {/* PAGE HEADER */}
      <PageHeader
        breadcrumb="Shift Deposits"
        title="Shift Deposit Registry"
        countLabel={`${totalEntries} ${totalEntries === 1 ? 'Deposit' : 'Deposits'}`}
        subtitle={
          <>
            <MapPin className="h-3 w-3 text-[#0A4B7F]" />
            <span>Depository Bank &amp; Slip Tracking</span>
            <span className="text-slate-300">•</span>
            <span className="font-bold text-[#052F60]">{selectedStation}</span>
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                ExportService.exportShiftDeposits(filtered, selectedStation);
                toast('Exported Shift Deposit Registry to Excel', 'success');
              }}
              className="!h-9 border-[#D4E3F0] bg-white px-3 text-xs font-bold text-[#0A4B7F] hover:bg-[#F0F7FC]"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Export Excel</span>
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => openModal()}
              className="!h-9 !bg-[#073F78] px-3 text-xs font-bold text-white shadow-sm hover:!bg-[#052F60]"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add Deposit</span>
            </Button>
          </>
        }
      />

      {/* SUMMARY WIDGETS */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {[
          {
            label: 'Deposit Total',
            value: `₱${formatCurrency(summary.total)}`,
            detail: `${totalEntries} deposit records`,
            icon: Wallet,
          },
          {
            label: 'Cash Deposits',
            value: `₱${formatCurrency(summary.cash)}`,
            detail: 'Total cash deposits',
            icon: Banknote,
          },
          {
            label: 'Cheque Deposits',
            value: `₱${formatCurrency(summary.cheque)}`,
            detail: 'Total cheque deposits',
            icon: Receipt,
          },
          {
            label: 'Deposit Records',
            value: totalEntries.toLocaleString(),
            detail: 'Matching current filters',
            icon: FileText,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-xl border border-[#DEE7F1] bg-white px-4 py-3.5 shadow-sm shadow-slate-900/[0.025]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.11em] text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-2 truncate text-[21px] font-extrabold leading-tight tracking-tight tabular-nums text-[#052F60]">
                    {item.value}
                  </p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                    {item.detail}
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F5FB] text-[#0A4B7F]">
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* SEARCH AND FILTERS */}
      <section className="rounded-xl border border-[#DEE7F1] bg-white p-3 shadow-sm shadow-slate-900/[0.025]">
        <TableToolbar
          searchTerm={searchTerm}
          onSearchChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search by Deposit Slip Ref., Source, Bank Name, Account No., or Station..."
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={typeFilter}
                onChange={(event) => {
                  setTypeFilter(event.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 cursor-pointer rounded-lg border border-[#DEE7F1] bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
              >
                <option value="all">All Deposit Types</option>
                {lovs.depositTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>

              <div className="flex h-9 items-center gap-2 rounded-lg border border-[#DEE7F1] bg-white px-2.5 transition focus-within:border-[#0A4B7F] focus-within:ring-2 focus-within:ring-[#17D5D2]/15">
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#0A4B7F]" />
                <input
                  type="date"
                  aria-label="Filter deposits from date"
                  title="From date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(event) => {
                    setDateFrom(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-[122px] bg-transparent text-[11px] font-medium text-slate-600 outline-none"
                />
                <span className="text-[10px] text-slate-400">to</span>
                <input
                  type="date"
                  aria-label="Filter deposits to date"
                  title="To date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(event) => {
                    setDateTo(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-[122px] bg-transparent text-[11px] font-medium text-slate-600 outline-none"
                />
              </div>

              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                    setCurrentPage(1);
                  }}
                  className="h-9 rounded-lg px-2.5 text-[11px] font-semibold text-slate-500 transition hover:bg-[#DCECF8] hover:text-[#0A4B7F]"
                >
                  Clear dates
                </button>
              )}
            </div>
          }
        />
      </section>

      {/* RECORD TABLE + TRANSACTION DETAILS */}
      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#DEE7F1] bg-white shadow-sm shadow-slate-900/[0.025]">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex h-64 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#D6EAF4] border-b-[#0A4B7F]" />
              </div>
            ) : paginated.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No Shift Deposits Found"
                  description="Record a shift deposit slip or adjust your search and filters."
                  actionLabel="Add Deposit"
                  onAction={() => openModal()}
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#EAF2FA] hover:bg-[#EAF2FA]">
                    <SortableHead field="stationId" activeField={sortField} onSort={handleSort}>
                      Station
                    </SortableHead>
                    <SortableHead field="date" activeField={sortField} onSort={handleSort}>
                      Date &amp; Shift
                    </SortableHead>
                    <SortableHead field="depositSlipRef" activeField={sortField} onSort={handleSort}>
                      Deposit Slip Ref.
                    </SortableHead>
                    <SortableHead field="source" activeField={sortField} onSort={handleSort}>
                      Source
                    </SortableHead>
                    <SortableHead field="depositType" activeField={sortField} onSort={handleSort}>
                      Type
                    </SortableHead>
                    <TableHead>Depository Bank</TableHead>
                    <SortableHead
                      field="amount"
                      activeField={sortField}
                      onSort={handleSort}
                      className="text-right"
                    >
                      Amount
                    </SortableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((record) => {
                    const isSelected = selectedRecord?.id === record.id;
                    return (
                      <TableRow
                        key={record.id}
                        onClick={() => setSelectedRecordId(record.id)}
                        className={`cursor-pointer border-b border-[#E5ECF4] transition-colors ${
                          isSelected ? 'bg-[#DCECF8]' : 'hover:bg-[#F7FAFD]'
                        }`}
                      >
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-extrabold text-[#052F60]">
                            {record.stationId}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="text-xs font-semibold tabular-nums text-slate-800">
                            {record.date}
                          </div>
                          <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0A4B7F]">
                            {record.shift}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-bold text-[#0A4B7F]">
                            {record.depositSlipRef || '—'}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs font-medium text-slate-700">
                          {record.source || '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={record.depositType === 'Cash' ? 'success' : 'default'}>
                            {record.depositType}
                          </Badge>
                        </TableCell>
                        <TableCell className="min-w-[145px]">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                            <Landmark className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{record.bankName || '—'}</span>
                          </div>
                          <div className="mt-0.5 pl-5 text-[10px] tabular-nums text-slate-500">
                            {record.bankAccountNo}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <span className="text-xs font-extrabold tabular-nums text-[#052F60]">
                            ₱{formatCurrency(record.amount)}
                          </span>
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setToDelete(record)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              title="Delete deposit"
                              aria-label={`Delete deposit ${record.depositSlipRef}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          {!isLoading && paginated.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5ECF4] px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">
                Showing {Math.min((validPage - 1) * pageSize + 1, totalEntries)}–
                {Math.min(validPage * pageSize, totalEntries)} of {totalEntries} deposits
              </span>
              <PaginationBar
                currentPage={validPage}
                totalPages={totalPages}
                totalEntries={totalEntries}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>

        {/* TRANSACTION DETAILS WIDGET */}
        <aside className="overflow-hidden rounded-xl border border-[#DEE7F1] bg-white shadow-sm shadow-slate-900/[0.025] xl:sticky xl:top-3">
          <div className="flex items-center gap-2 bg-gradient-to-r from-[#052F60] via-[#073F78] to-[#031D43] px-4 py-3 text-white">
            <FileText className="h-4 w-4 text-[#17D5D2]" />
            <h2 className="text-sm font-extrabold text-white">Transaction Details</h2>
          </div>

          {selectedRecord ? (
            <div className="p-4">
              <dl className="divide-y divide-[#E5ECF4]">
                {[
                  ['Station', selectedRecord.stationId],
                  ['Date & Shift', `${selectedRecord.date} (${selectedRecord.shift})`],
                  ['Deposit Slip Ref.', selectedRecord.depositSlipRef || '—'],
                  ['Source', selectedRecord.source || '—'],
                  ['Type', selectedRecord.depositType || '—'],
                  ['Depository Bank', selectedRecord.bankName || '—'],
                  ['Account No.', selectedRecord.bankAccountNo || '—'],
                ].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[104px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                    <dt className="font-medium text-slate-500">{label}</dt>
                    <dd className="min-w-0 break-words font-semibold text-slate-800">{value}</dd>
                  </div>
                ))}
                <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-2 py-3">
                  <dt className="text-[11px] font-medium text-slate-500">Amount</dt>
                  <dd className="text-sm font-extrabold tabular-nums text-[#052F60]">
                    ₱{formatCurrency(selectedRecord.amount)}
                  </dd>
                </div>
                <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                  <dt className="font-medium text-slate-500">Created By</dt>
                  <dd className="break-words font-semibold text-slate-800">
                    {selectedRecord.createdBy || '—'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-[#E5ECF4] pt-3">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => openModal(selectedRecord)}
                  className="w-full !bg-[#073F78] text-xs font-bold text-white hover:!bg-[#052F60]"
                >
                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                  Edit Selected Deposit
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F5FB] text-[#0A4B7F]">
                <FileText className="h-5 w-5" />
              </span>
              <p className="text-xs font-bold text-[#052F60]">No deposit selected</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Select a row to review its transaction details.
              </p>
            </div>
          )}
        </aside>
      </section>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Shift Deposit' : 'New Shift Deposit'}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
        <form onSubmit={handleSave} className="space-y-4 p-4 sm:p-5">
          {/* CUSTOM SHIFT DEPOSIT FORM HEADER */}
          <div className="relative isolate overflow-hidden rounded-xl bg-gradient-to-r from-[#052F60] via-[#073F78] to-[#031D43] px-5 py-4 text-white shadow-sm">
            <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.06]" />
            <div className="pointer-events-none absolute -bottom-14 right-20 h-24 w-56 rotate-[-12deg] rounded-[50%] border-t-[5px] border-[#17D5D2]/70" />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#17D5D2]">
                  <Landmark className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#17D5D2]">
                    Shift Deposit Entry
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold leading-tight tracking-tight text-white sm:text-xl">
                    {editing ? 'Edit Shift Deposit' : 'New Shift Deposit'}
                  </h2>
                  <p className="mt-1 text-[10px] font-medium text-white/65">
                    Enter shift, deposit slip and depository bank details
                  </p>
                </div>
              </div>
            </div>
          </div>
          {/* SHIFT INFORMATION */}
          <section className="overflow-hidden rounded-xl border border-[#DDE7F0]">
            <div className="flex items-center gap-2.5 border-b border-[#073F78] bg-[#0A4B7F] px-4 py-2.5">
              <CalendarDays size={15} className="text-[#17D5D2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-white">
                Shift Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Station ID <span className="text-red-500">*</span>
                </label>
                <select
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                  required
                >
                  {lovs.stations.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Date <span className="text-red-500">*</span>
                </label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Shift <span className="text-red-500">*</span>
                </label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                    className={`h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15 ${
                      shift ? 'text-slate-800' : 'text-slate-400'
                    }`}
                    required
                  >
                    <option value="" disabled className="text-slate-400">
                      Select shift
                    </option>

                    {lovs.shifts.map((s) => (
                      <option key={s} value={s} className="text-slate-800">
                        {s}
                      </option>
                    ))}
                  </select>
              </div>
            </div>
          </section>

          {/* DEPOSIT DETAILS */}
          <section className="overflow-hidden rounded-xl border border-[#DDE7F0]">
            <div className="flex items-center gap-2.5 border-b border-[#073F78] bg-[#0A4B7F] px-4 py-2.5">
              <FileText size={15} className="text-[#17D5D2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-white">
                Deposit Details
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Deposit Slip Ref. <span className="text-red-500">*</span>
                </label>
                <Input
                  value={depositSlipRef}
                  onChange={(e) => setDepositSlipRef(e.target.value)}
                  placeholder="Enter deposit slip reference"
                  required
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"

                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Source <span className="text-red-500">*</span>
                </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className={`h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15 ${
                  source ? 'text-slate-800' : 'text-slate-400'
                }`}
                required
                >
                <option value="" disabled className="text-slate-400">
                    Select source
                  </option>

                  {lovs.sources.map((s) => (
                    <option key={s} value={s} className="text-slate-800">
                      {s}
                </option>
                ))}
              </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Deposit Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={depositType}
                  onChange={(e) => setDepositType(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                  required
                >
                  {lovs.depositTypes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Amounts (₱) <span className="text-red-500">*</span>
                </label>
            <div className="relative">
                  <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"/>
            </div>
              </div>
            </div>
          </section>

          {/* BANK INFORMATION */}
          <section className="overflow-hidden rounded-xl border border-[#DDE7F0]">
            <div className="flex items-center gap-2.5 border-b border-[#073F78] bg-[#0A4B7F] px-4 py-2.5">
              <Landmark size={15} className="text-[#17D5D2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-white">
                Bank Information
              </h3>
            </div>


            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  Depository Bank <span className="text-red-500">*</span>
                </label>

                <select value={bankName} onChange={(e) =>
                  {
                    setBankName(e.target.value);
                    setBankAccountNo('');
                  }}
                  required
                  className={`h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15 ${
                    bankName ? 'text-slate-800' : 'text-slate-400'}`}
                >
                  <option value="" disabled className="text-slate-400">
                    Select bank
                  </option>

                  {BANK_OPTIONS.map((bank) => (
                    <option
                      key={bank.name}
                      value={bank.name}
                      className="text-slate-800"
                    >
                      {bank.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  Bank Account No. <span className="text-red-500">*</span>
                </label>

                <select
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                  disabled={!bankName || availableAccounts.length === 0}
                  required
                  className={`h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15 disabled:bg-slate-50 disabled:text-slate-400 ${
                    bankAccountNo ? 'text-slate-800' : 'text-slate-400'
                  }`}
                >
                  <option value="" disabled className="text-slate-400">
                    {!bankName
                      ? ''
                      : availableAccounts.length === 0
                        ? 'No accounts available'
                        : 'Select bank account'}
                  </option>

                  {availableAccounts.map((account) => (
                    <option
                      key={account}
                      value={account}
                      className="text-slate-800"
                    >
                      {account}
                    </option>
                  ))}
                </select>
              </div>
            </div>

          </section>

          {/* FOOTER */}
          <div className="flex flex-col-reverse items-center justify-between gap-2 border-t border-[#E2EAF2] pt-4 sm:flex-row">
            <p className="text-[11px] text-slate-400">
              <span className="text-red-500">*</span> Required fields
            </p>
            <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button type="button" variant="outline" onClick={() => setShowCancelConfirm(true)} className="flex-1 sm:flex-none">Cancel</Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                className="flex-1 !bg-[#073F78] hover:!bg-[#052F60] sm:flex-none"
              >
                {editing ? 'Update Deposit' : 'Save Deposit'}
              </Button>
            </div>
          </div>
        </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION */}
      <ConfirmationModal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete Shift Deposit"
        description={`Delete deposit slip "${toDelete?.depositSlipRef}" (₱${formatCurrency(toDelete?.amount)})?`}
        confirmText="Delete"
        variant="danger"
        isLoading={isDeleting}
      />

        {/* CANCEL CONFIRMATION */}
        <ConfirmationModal
          isOpen={showCancelConfirm}
          onClose={() => setShowCancelConfirm(false)}
          onConfirm={() => {
            setShowCancelConfirm(false);
            setIsModalOpen(false);
            setEditing(null);
          }}
          title="Discard Changes?"
          description="Are you sure you want to cancel? All entered information will be lost."
          confirmText="Yes, Discard"
          variant="danger"
        />
            </div>
          );
        };
