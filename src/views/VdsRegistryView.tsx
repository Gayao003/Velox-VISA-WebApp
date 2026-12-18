import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FileSpreadsheet,
  PlusCircle,
  Pencil,
  Trash2,
  MapPin,
  CalendarDays,
  CalendarClock,
  FileText,
  Wallet,
  Banknote,
  Receipt,
  Landmark,
  X,
} from 'lucide-react';
import { VisaOutletContext } from '../core/layout/AppLayout';
import { VdsRecord } from '../models/visa';
import { firestoreService } from '../services/firestoreService';
import { ExportService } from '../services/exportService';
import { useDataCache } from '../context/DataCacheContext';
import { authService } from '../core/auth/authService';
import { formatCurrency, todayIso, nowTimeHHMM, getNextIncrementRef } from '../lib/format';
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

type SortField = 'date' | 'stationId' | 'depositSlipRef' | 'vdsRefNo' | 'depositDate' | 'amount';

export const VdsRegistryView: React.FC = () => {
  const { selectedStation, lovs } = useOutletContext<VisaOutletContext>();
  const { toast } = useToast();
  const currentUser = authService.getCurrentUser();
  const { vdsRecords: records } = useDataCache();

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<VdsRecord | null>(null);
  const [toDelete, setToDelete] = useState<VdsRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [stationId, setStationId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [depositSlipRef, setDepositSlipRef] = useState('');
  const [vdsRefNo, setVdsRefNo] = useState('');
  const [depositDate, setDepositDate] = useState(todayIso());
  const [depositTime, setDepositTime] = useState(nowTimeHHMM());
  const [depositType, setDepositType] = useState('Cash');
  const [amount, setAmount] = useState<number>(0);

  const openModal = (record?: VdsRecord) => {
    if (record) {
      setEditing(record);
      setStationId(record.stationId);
      setDate(record.date);
      setDepositSlipRef(record.depositSlipRef);
      setVdsRefNo(record.vdsRefNo);
      setDepositDate(record.depositDate);
      setDepositTime(record.depositTime);
      setDepositType(record.depositType);
      setAmount(record.amount);
    } else {
      setEditing(null);
      setStationId(selectedStation !== 'All Stations' ? selectedStation : lovs.stations[0] || 'VLX-AG1');
      setDate(todayIso());
      setDepositSlipRef(getNextIncrementRef('VDS-SLIP', records.map((record) => record.depositSlipRef)));
      setVdsRefNo(getNextIncrementRef('VDS', records.map((record) => record.vdsRefNo)));
      setDepositDate(todayIso());
      setDepositTime(nowTimeHHMM());
      setDepositType(lovs.depositTypes[0] || 'Cash');
      setAmount(0);
    }
    setIsModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const record: VdsRecord = {
        id: editing?.id || `vds_${Date.now()}`,
        stationId,
        date,
        depositSlipRef: depositSlipRef.trim(),
        vdsRefNo: vdsRefNo.trim(),
        depositDate,
        depositTime,
        depositType,
        amount: Number(amount) || 0,
        createdBy: editing?.createdBy || currentUser?.fullName || 'Operator',
        createdAt: editing?.createdAt || now,
        updatedAt: now,
      };
      await firestoreService.save('vds_records', record);
      toast(editing ? 'VDS record updated' : 'VDS record added', 'success');
      setIsModalOpen(false);
    } catch (error: any) {
      toast(error?.message || 'Failed to save VDS record', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await firestoreService.remove('vds_records', toDelete.id);
      toast('VDS record deleted', 'info');
      setToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortOrder((order) => (order === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const filtered = useMemo(() => {
    const query = searchTerm.toLowerCase();
    const list = records.filter((record) => {
      const matchesStation = selectedStation === 'All Stations' || record.stationId === selectedStation;
      const matchesType = typeFilter === 'all' || record.depositType === typeFilter;
      const matchesSearch =
        !query ||
        record.stationId.toLowerCase().includes(query) ||
        record.depositSlipRef.toLowerCase().includes(query) ||
        record.vdsRefNo.toLowerCase().includes(query);
      return matchesStation && matchesType && matchesSearch;
    });

    list.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'stationId': comparison = a.stationId.localeCompare(b.stationId); break;
        case 'depositSlipRef': comparison = a.depositSlipRef.localeCompare(b.depositSlipRef); break;
        case 'vdsRefNo': comparison = a.vdsRefNo.localeCompare(b.vdsRefNo); break;
        case 'depositDate': comparison = (a.depositDate || '').localeCompare(b.depositDate || ''); break;
        case 'amount': comparison = a.amount - b.amount; break;
        case 'date':
        default: comparison = (a.date || '').localeCompare(b.date || ''); break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [records, selectedStation, typeFilter, searchTerm, sortField, sortOrder]);

  const totalEntries = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const validPage = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () => filtered.slice((validPage - 1) * pageSize, validPage * pageSize),
    [filtered, validPage, pageSize]
  );
  const selectedRecord = paginated.find((record) => record.id === selectedRecordId) || paginated[0] || null;

  const summary = useMemo(() => {
    return filtered.reduce(
      (total, record) => ({
        totalAmount: total.totalAmount + (Number(record.amount) || 0),
        cashAmount: total.cashAmount + (record.depositType === 'Cash' ? Number(record.amount) || 0 : 0),
        otherAmount: total.otherAmount + (record.depositType !== 'Cash' ? Number(record.amount) || 0 : 0),
        count: total.count + 1,
      }),
      { totalAmount: 0, cashAmount: 0, otherAmount: 0, count: 0 }
    );
  }, [filtered]);

  return (
    <div className="min-h-full w-full space-y-4 bg-[#F4F8FC] px-2 py-3 font-sans text-[#173B5B] animate-in fade-in duration-200 sm:px-3 sm:py-4">
      <PageHeader
        breadcrumb="VDS Registry"
        title="VDS Registry"
        countLabel={`${totalEntries} ${totalEntries === 1 ? 'Entry' : 'Entries'}`}
        subtitle={
          <>
            <MapPin className="h-3 w-3 text-[#0A4B7F]" />
            <span>Validated Deposit Slip Reference &amp; Timestamp Ledger</span>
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
                ExportService.exportVdsRegistry(filtered);
                toast('Exported VDS Registry to Excel', 'success');
              }}
              className="!h-9 border-[#CDE1EE] bg-white px-3 text-xs font-bold text-[#0A4B7F] hover:bg-[#EEF8FB]"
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
              <span>Add VDS Entry</span>
            </Button>
          </>
        }
      />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {[
          { label: 'Total VDS Amount', value: `₱${formatCurrency(summary.totalAmount)}`, detail: `${summary.count} VDS records`, icon: Wallet },
          { label: 'VDS Entries', value: summary.count.toLocaleString(), detail: 'Matching current filters', icon: Receipt },
          { label: 'Cash Deposits', value: `₱${formatCurrency(summary.cashAmount)}`, detail: 'VDS entries with cash type', icon: Banknote },
          { label: 'Other Deposit Types', value: `₱${formatCurrency(summary.otherAmount)}`, detail: 'Non-cash VDS entries', icon: Landmark },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-xl border border-[#DBE6F1] bg-white px-4 py-3.5 shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.11em] text-slate-500">{item.label}</p>
                  <p className="mt-2 truncate text-[21px] font-extrabold leading-tight tracking-tight tabular-nums text-[#052F60]">{item.value}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">{item.detail}</p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5F8F7] text-[#0A4B7F]">
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-xl border border-[#DBE6F1] bg-white p-3 shadow-sm shadow-slate-900/[0.025]">
        <TableToolbar
          searchTerm={searchTerm}
          onSearchChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search by Deposit Slip Ref., VDS Ref. No., or Station ID..."
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          filters={
            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value);
                setCurrentPage(1);
              }}
              className="h-9 cursor-pointer rounded-lg border border-[#D5E1ED] bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
            >
              <option value="all">All Deposit Types</option>
              {lovs.depositTypes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          }
        />
      </section>

      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_310px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#DBE6F1] bg-white shadow-sm shadow-slate-900/[0.025]">
          {paginated.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No VDS Entries Found"
                description="Record validated deposit slips with their deposit date and time, or adjust your search and filters."
                actionLabel="Add VDS Entry"
                onAction={() => openModal()}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#EAF2FA] hover:bg-[#EAF2FA]">
                    <SortableHead field="stationId" activeField={sortField} onSort={handleSort}>Station</SortableHead>
                    <SortableHead field="date" activeField={sortField} onSort={handleSort}>Registry Date</SortableHead>
                    <SortableHead field="depositSlipRef" activeField={sortField} onSort={handleSort}>Deposit Slip Ref.</SortableHead>
                    <SortableHead field="vdsRefNo" activeField={sortField} onSort={handleSort}>VDS Ref. No.</SortableHead>
                    <SortableHead field="depositDate" activeField={sortField} onSort={handleSort}>Deposit Date &amp; Time</SortableHead>
                    <TableHead>Type</TableHead>
                    <SortableHead field="amount" activeField={sortField} onSort={handleSort} className="text-right">Amount</SortableHead>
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
                        className={`cursor-pointer border-b border-[#E5EDF5] transition-colors ${isSelected ? 'bg-[#D7EAF8]' : 'hover:bg-[#F7FAFD]'}`}
                      >
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-extrabold text-[#052F60]">{record.stationId}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs font-medium text-slate-700">{record.date}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-bold text-[#0A4B7F]">{record.depositSlipRef}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-extrabold text-[#052F60]">{record.vdsRefNo}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="text-xs font-semibold text-slate-800">{record.depositDate}</div>
                          <div className="mt-0.5 text-[10px] font-bold text-[#0A4B7F]">{record.depositTime}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={record.depositType === 'Cash' ? 'success' : 'default'}>{record.depositType}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <span className="text-xs font-extrabold tabular-nums text-[#052F60]">₱{formatCurrency(record.amount)}</span>
                        </TableCell>
                        <TableCell className="text-right" onClick={(event) => event.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openModal(record)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#EAF2FA] hover:text-[#0A4B7F]"
                              title="Edit VDS entry"
                              aria-label={`Edit VDS entry ${record.vdsRefNo}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setToDelete(record)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              title="Delete VDS entry"
                              aria-label={`Delete VDS entry ${record.vdsRefNo}`}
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
            </div>
          )}

          {paginated.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EDF5] px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">
                Showing {Math.min((validPage - 1) * pageSize + 1, totalEntries)}–{Math.min(validPage * pageSize, totalEntries)} of {totalEntries} VDS entries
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

        <aside className="space-y-4 xl:sticky xl:top-3">
          <section className="overflow-hidden rounded-xl border border-[#DBE6F1] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#0A4B7F] px-4 py-3 text-white">
              <FileText className="h-4 w-4 text-[#B8F4F2]" />
              <h2 className="text-sm font-extrabold">VDS Details</h2>
            </div>
            {selectedRecord ? (
              <div className="p-4">
                <dl className="divide-y divide-[#E5EDF5]">
                  {[
                    ['Station ID', selectedRecord.stationId],
                    ['Registry Date', selectedRecord.date],
                    ['Deposit Slip Ref.', selectedRecord.depositSlipRef],
                    ['VDS Ref. No.', selectedRecord.vdsRefNo],
                    ['Deposit Date', selectedRecord.depositDate],
                    ['Deposit Time', selectedRecord.depositTime],
                    ['Deposit Type', selectedRecord.depositType],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[112px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                      <dt className="font-medium text-slate-500">{label}</dt>
                      <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value || '—'}</dd>
                    </div>
                  ))}
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-[#EAF2FA] px-3 py-2.5">
                    <span className="text-[11px] font-bold text-[#052F60]">VDS Amount</span>
                    <span className="text-sm font-extrabold tabular-nums text-[#052F60]">₱{formatCurrency(selectedRecord.amount)}</span>
                  </div>
                </dl>
                <div className="mt-4 border-t border-[#E5EDF5] pt-3">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => openModal(selectedRecord)}
                    className="w-full !bg-[#052F60] text-xs font-bold text-white hover:!bg-[#073F78]"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit Selected VDS Entry
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[230px] flex-col items-center justify-center px-5 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E5F8F7] text-[#0A4B7F]"><FileText className="h-5 w-5" /></span>
                <p className="text-xs font-bold text-[#052F60]">No VDS entry selected</p>
                <p className="mt-1 text-[11px] text-slate-500">Select a row to review its VDS details.</p>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-[#DBE6F1] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#0A4B7F] px-4 py-3 text-white">
              <CalendarClock className="h-4 w-4 text-[#B8F4F2]" />
              <h2 className="text-sm font-extrabold">Deposit Reference Summary</h2>
            </div>
            {selectedRecord ? (
              <div className="space-y-3 p-4">
                <div className="rounded-lg border border-[#E3EDF1] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Deposit Slip Reference</p>
                  <p className="mt-1 break-words text-sm font-extrabold text-[#052F60]">{selectedRecord.depositSlipRef || '—'}</p>
                </div>
                <div className="rounded-lg border border-[#E3EDF1] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">VDS Reference Number</p>
                  <p className="mt-1 break-words text-sm font-extrabold text-[#052F60]">{selectedRecord.vdsRefNo || '—'}</p>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#EAF2FA] px-3 py-2.5 text-[11px]">
                  <span className="font-semibold text-slate-600">Recorded By</span>
                  <span className="text-right font-bold text-[#052F60]">{selectedRecord.createdBy || '—'}</span>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-[11px] text-slate-500">Select a VDS entry to view its reference details.</div>
            )}
          </section>
        </aside>
      </section>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit VDS Entry' : 'New VDS Entry'}
            className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <form onSubmit={handleSave} className="space-y-4 p-4 sm:p-5">
              <div className="relative isolate overflow-hidden rounded-xl bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-5 py-4 text-white shadow-sm">
                <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.06]" />
                <div className="pointer-events-none absolute -bottom-14 right-20 h-24 w-56 rotate-[-12deg] rounded-[50%] border-t-[5px] border-[#17D5D2]/70" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#B8F4F2]"><FileText className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#B8F4F2]">VDS REGISTRY ENTRY</p>
                      <h2 className="mt-0.5 text-lg font-bold leading-tight tracking-tight text-white sm:text-xl">{editing ? 'Edit VDS Entry' : 'New VDS Entry'}</h2>
                      <p className="mt-1 text-[10px] font-medium text-white/65">Record deposit slip validation reference and deposit details</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="Close VDS form">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-4">
                  <section className="overflow-hidden rounded-xl border border-[#D8E4EF]">
                    <div className="flex items-center gap-2.5 border-b border-[#174B78] bg-[#0A4B7F] px-4 py-2.5">
                      <CalendarDays size={15} className="text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">VDS Registry Information</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Station ID <span className="text-red-500">*</span></label>
                        <select value={stationId} onChange={(event) => setStationId(event.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" required>
                          {lovs.stations.map((station) => <option key={station} value={station}>{station}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Registry Date <span className="text-red-500">*</span></label>
                        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Deposit Slip Ref. <span className="text-red-500">*</span></label>
                        <Input value={depositSlipRef} onChange={(event) => setDepositSlipRef(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">VDS Ref. No. <span className="text-red-500">*</span></label>
                        <Input value={vdsRefNo} onChange={(event) => setVdsRefNo(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                    </div>
                  </section>

                  <section className="overflow-hidden rounded-xl border border-[#D8E4EF]">
                    <div className="flex items-center gap-2.5 border-b border-[#174B78] bg-[#0A4B7F] px-4 py-2.5">
                      <Landmark size={15} className="text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">Deposit Information</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Deposit Date <span className="text-red-500">*</span></label>
                        <Input type="date" value={depositDate} onChange={(event) => setDepositDate(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Deposit Time <span className="text-red-500">*</span></label>
                        <Input type="time" value={depositTime} onChange={(event) => setDepositTime(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Deposit Type <span className="text-red-500">*</span></label>
                        <select value={depositType} onChange={(event) => setDepositType(event.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" required>
                          {lovs.depositTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Amount (₱) <span className="text-red-500">*</span></label>
                        <Input type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(Number(event.target.value) || 0)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                    </div>
                  </section>
                </div>

                <aside className="overflow-hidden rounded-xl border border-[#DBE6F1] bg-white shadow-sm">
                  <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#0A4B7F] px-4 py-3 text-white">
                    <Receipt className="h-4 w-4 text-[#B8F4F2]" />
                    <h3 className="text-sm font-extrabold">VDS Summary</h3>
                  </div>
                  <div className="p-4">
                    <dl className="divide-y divide-[#E5EDF5]">
                      {[
                        ['Station ID', stationId || '—'],
                        ['Registry Date', date || '—'],
                        ['Deposit Slip Ref.', depositSlipRef || '—'],
                        ['VDS Ref. No.', vdsRefNo || '—'],
                        ['Deposit Date', depositDate || '—'],
                        ['Deposit Time', depositTime || '—'],
                        ['Deposit Type', depositType || '—'],
                      ].map(([label, value]) => (
                        <div key={label} className="grid grid-cols-[104px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                          <dt className="font-medium text-slate-500">{label}</dt>
                          <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-3 rounded-lg bg-[#EAF2FA] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#052F60]">VDS Amount</span>
                        <span className="text-base font-extrabold tabular-nums text-[#052F60]">₱{formatCurrency(amount)}</span>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>

              <div className="flex flex-col-reverse items-center justify-between gap-2 border-t border-[#DFE8F1] pt-4 sm:flex-row">
                <p className="text-[11px] text-slate-400"><span className="text-red-500">*</span> Required fields</p>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none">Cancel</Button>
                  <Button type="submit" variant="primary" isLoading={isSaving} className="flex-1 !bg-[#052F60] hover:!bg-[#073F78] sm:flex-none">
                    {editing ? 'Update VDS Entry' : 'Save VDS Entry'}
                  </Button>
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
        title="Delete VDS Entry"
        description={`Delete VDS entry "${toDelete?.vdsRefNo}" (Slip: ${toDelete?.depositSlipRef})?`}
        confirmText="Delete"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
};
