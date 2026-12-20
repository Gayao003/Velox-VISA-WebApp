import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FileSpreadsheet,
  PlusCircle,
  Pencil,
  Trash2,
  MapPin,
  CheckCircle2,
  Truck,
  CalendarDays,
  FileText,
  Wallet,
  Banknote,
  ClipboardCheck,
  X,
  AlertTriangle,
} from 'lucide-react';
import { VisaOutletContext } from '../core/layout/AppLayout';
import { BankPickupRecord, BankPickupStatus } from '../models/visa';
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

type SortField = 'pickUpDate' | 'stationId' | 'depositSlipRef' | 'slipAmount' | 'countedAmount' | 'status';

export const BankPickupsView: React.FC = () => {
  const { selectedStation, lovs } = useOutletContext<VisaOutletContext>();
  const { toast } = useToast();
  const currentUser = authService.getCurrentUser();
  const { bankPickups: records } = useDataCache();
  const isLoading = false;

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('pickUpDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<BankPickupRecord | null>(null);
  const [toDelete, setToDelete] = useState<BankPickupRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [stationId, setStationId] = useState('');
  const [pickUpDate, setPickUpDate] = useState(todayIso());
  const [pickUpTime, setPickUpTime] = useState(nowTimeHHMM());
  const [bankRepresentative, setBankRepresentative] = useState('');
  const [depositSlipRef, setDepositSlipRef] = useState('');
  const [depositType, setDepositType] = useState('Cash');
  const [slipAmount, setSlipAmount] = useState<number>(0);
  const [countedAmount, setCountedAmount] = useState<number>(0);
  const [status, setStatus] = useState<BankPickupStatus>('In-transit');

  const openModal = (rec?: BankPickupRecord) => {
    if (rec) {
      setEditing(rec);
      setStationId(rec.stationId);
      setPickUpDate(rec.pickUpDate);
      setPickUpTime(rec.pickUpTime);
      setBankRepresentative(rec.bankRepresentative);
      setDepositSlipRef(rec.depositSlipRef);
      setDepositType(rec.depositType);
      setSlipAmount(rec.slipAmount);
      setCountedAmount(rec.countedAmount);
      setStatus(rec.status);
    } else {
      setEditing(null);
      setStationId(
        selectedStation !== 'All Stations' ? selectedStation : lovs.stations[0] || 'VLX-AG1'
      );
      setPickUpDate(todayIso());
      setPickUpTime(nowTimeHHMM());
      setBankRepresentative('');
      setDepositSlipRef(
        getNextIncrementRef('BPK-SLIP', records.map((record) => record.depositSlipRef))
      );
      setDepositType(lovs.depositTypes[0] || 'Cash');
      setSlipAmount(0);
      setCountedAmount(0);
      setStatus('In-transit');
    }
    setIsModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();


    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const record: BankPickupRecord = {
        id: editing?.id || `bpk_${Date.now()}`,
        stationId,
        pickUpDate,
        pickUpTime,
        bankRepresentative: bankRepresentative.trim(),
        depositSlipRef: depositSlipRef.trim(),
        depositType,
        slipAmount: Number(slipAmount) || 0,
        countedAmount: Number(countedAmount) || 0,
        status,
        createdBy: editing?.createdBy || currentUser?.fullName || 'Operator',
        createdAt: editing?.createdAt || now,
        updatedAt: now,
      };
      await firestoreService.save('bank_pickups', record);
      toast(editing ? 'Bank pickup updated' : 'Bank pickup added', 'success');
      setIsModalOpen(false);
    } catch (error: any) {
      toast(error?.message || 'Failed to save bank pickup', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await firestoreService.remove('bank_pickups', toDelete.id);
      toast('Bank pickup record deleted', 'info');
      setToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // Preserve the existing weekday settlement rule for past-date In-transit pickups.
  const handleMarkDueDeposited = async () => {
    const now = new Date();
    const day = now.getDay();
    if (day === 0 || day === 6) {
      toast('Today is a weekend — banking deposits settle on the next business day.', 'warning');
      return;
    }

    const todayStr = todayIso();
    const due = records.filter((record) => record.status === 'In-transit' && record.pickUpDate < todayStr);
    if (due.length === 0) {
      toast('No overdue In-transit pickups to mark as Deposited.', 'info');
      return;
    }

    await Promise.all(
      due.map((record) =>
        firestoreService.save('bank_pickups', {
          ...record,
          status: 'Deposited',
          updatedAt: new Date().toISOString(),
        })
      )
    );
    toast(`Marked ${due.length} past-date pickup(s) as Deposited`, 'success');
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
      const matchesStatus = statusFilter === 'all' || record.status === statusFilter;
      const matchesSearch =
        !query ||
        record.stationId.toLowerCase().includes(query) ||
        record.depositSlipRef.toLowerCase().includes(query) ||
        record.bankRepresentative.toLowerCase().includes(query);
      return matchesStation && matchesStatus && matchesSearch;
    });

    list.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'stationId': comparison = a.stationId.localeCompare(b.stationId); break;
        case 'depositSlipRef': comparison = a.depositSlipRef.localeCompare(b.depositSlipRef); break;
        case 'slipAmount': comparison = a.slipAmount - b.slipAmount; break;
        case 'countedAmount': comparison = a.countedAmount - b.countedAmount; break;
        case 'status': comparison = a.status.localeCompare(b.status); break;
        case 'pickUpDate':
        default: comparison = (a.pickUpDate || '').localeCompare(b.pickUpDate || ''); break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [records, selectedStation, statusFilter, searchTerm, sortField, sortOrder]);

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
        (accumulator, record) => ({
          inTransit: accumulator.inTransit + (record.status === 'In-transit' ? Number(record.slipAmount) || 0 : 0),
          slipTotal: accumulator.slipTotal + (Number(record.slipAmount) || 0),
          countedTotal: accumulator.countedTotal + (Number(record.countedAmount) || 0),
          pickupCount: accumulator.pickupCount + 1,
        }),
        { inTransit: 0, slipTotal: 0, countedTotal: 0, pickupCount: 0 }
      ),
    [filtered]
  );
  const variance = summary.countedTotal - summary.slipTotal;

  return (
    <div className="min-h-full w-full space-y-4 bg-[#F4F8FC] px-2 py-3 font-sans text-[#173B5B] animate-in fade-in duration-200 sm:px-3 sm:py-4">
      <PageHeader
        breadcrumb="Bank Pickups"
        title="Bank Pickup Registry"
        countLabel={`${totalEntries} ${totalEntries === 1 ? 'Pickup' : 'Pickups'}`}
        subtitle={
          <>
            <MapPin className="h-3 w-3 text-[#0A4B7F]" />
            <span>Bank Pickup &amp; Deposit Settlement Tracking</span>
            <span className="text-slate-300">•</span>
            <span className="font-bold text-[#123B5A]">{selectedStation}</span>
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={handleMarkDueDeposited}
              className="!h-9 border-[#D5E3F0] bg-white px-3 text-xs font-bold text-[#031D43] hover:bg-[#EFFBFA]"
              title="Set status of past-date In-transit pickups (weekday rule) to Deposited"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Settle Due Pickups</span>
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                ExportService.exportBankPickups(filtered);
                toast('Exported Bank Pickup Registry to Excel', 'success');
              }}
              className="!h-9 border-[#D5E3F0] bg-white px-3 text-xs font-bold text-[#0A4B7F] hover:bg-[#EFFBFA]"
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
              <span>Add Pickup</span>
            </Button>
          </>
        }
      />

      {/* SUMMARY WIDGETS */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {[
          {
            label: 'Deposit In-Transit',
            value: `₱${formatCurrency(summary.inTransit)}`,
            detail: 'Awaiting bank settlement',
            icon: Truck,
          },
          {
            label: 'Slip Total',
            value: `₱${formatCurrency(summary.slipTotal)}`,
            detail: `${totalEntries} pickup records`,
            icon: Wallet,
          },
          {
            label: 'Counted Total',
            value: `₱${formatCurrency(summary.countedTotal)}`,
            detail: 'Total counted amount',
            icon: Banknote,
          },
          {
            label: 'Amount Variance',
            value: `₱${formatCurrency(variance)}`,
            detail: 'Counted total less slip total',
            icon: AlertTriangle,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-xl border border-[#DCE7F0] bg-white px-4 py-3.5 shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.11em] text-slate-500">{item.label}</p>
                  <p className={`mt-2 truncate text-[21px] font-extrabold leading-tight tracking-tight tabular-nums ${item.label === 'Amount Variance' && variance !== 0 ? (variance < 0 ? 'text-rose-700' : 'text-emerald-700') : 'text-[#123B5A]'}`}>
                    {item.value}
                  </p>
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

      {/* SEARCH AND FILTERS */}
      <section className="rounded-xl border border-[#DCE7F0] bg-white p-3 shadow-sm shadow-slate-900/[0.025]">
        <TableToolbar
          searchTerm={searchTerm}
          onSearchChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search by station, deposit slip reference, or bank representative..."
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          filters={
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
              className="h-9 cursor-pointer rounded-lg border border-[#DCE5E8] bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
            >
              <option value="all">All Statuses</option>
              <option value="In-transit">In-transit</option>
              <option value="Deposited">Deposited</option>
            </select>
          }
        />
      </section>

      {/* PICKUP TABLE + DETAILS */}
      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_310px] 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex h-64 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#C8F1EF] border-b-[#0A4B7F]" />
              </div>
            ) : paginated.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No Bank Pickups Found"
                  description="Log bank representative pickups and track In-transit versus Deposited status."
                  actionLabel="Add Pickup"
                  onAction={() => openModal()}
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#EAF2FA] hover:bg-[#EAF2FA]">
                    <SortableHead field="stationId" activeField={sortField} onSort={handleSort}>Station</SortableHead>
                    <SortableHead field="pickUpDate" activeField={sortField} onSort={handleSort}>Pickup Date &amp; Time</SortableHead>
                    <TableHead>Bank Representative</TableHead>
                    <SortableHead field="depositSlipRef" activeField={sortField} onSort={handleSort}>Deposit Slip Ref.</SortableHead>
                    <SortableHead field="slipAmount" activeField={sortField} onSort={handleSort} className="text-right">Slip Amount</SortableHead>
                    <SortableHead field="countedAmount" activeField={sortField} onSort={handleSort} className="text-right">Counted Amount</SortableHead>
                    <SortableHead field="status" activeField={sortField} onSort={handleSort}>Status</SortableHead>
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
                        className={`cursor-pointer border-b border-[#E5ECF4] transition-colors ${isSelected ? 'bg-[#DCEAF7]' : 'hover:bg-[#F4F8FC]'}`}
                      >
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-extrabold text-[#123B5A]">{record.stationId}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="text-xs font-semibold tabular-nums text-slate-800">{record.pickUpDate}</div>
                          <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0A4B7F]">{record.pickUpTime}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                            <Truck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{record.bankRepresentative || '—'}</span>
                          </div>
                          <div className="mt-0.5 pl-5 text-[10px] text-slate-500">{record.depositType}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-xs font-bold text-[#0A4B7F]">{record.depositSlipRef || '—'}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <span className="text-xs font-bold tabular-nums text-[#123B5A]">₱{formatCurrency(record.slipAmount)}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <span className="text-xs font-bold tabular-nums text-[#123B5A]">₱{formatCurrency(record.countedAmount)}</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={record.status === 'Deposited' ? 'success' : 'warning'}>{record.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right" onClick={(event) => event.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openModal(record)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#EAF2FA] hover:text-[#031D43]"
                              title="Edit pickup"
                              aria-label={`Edit pickup ${record.depositSlipRef}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setToDelete(record)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              title="Delete pickup"
                              aria-label={`Delete pickup ${record.depositSlipRef}`}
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
                Showing {Math.min((validPage - 1) * pageSize + 1, totalEntries)}–{Math.min(validPage * pageSize, totalEntries)} of {totalEntries} pickups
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
          <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#052F60] via-[#073F78] to-[#031D43] px-4 py-3 text-white">
              <FileText className="h-4 w-4 text-[#B8F4F2]" />
              <h2 className="text-sm font-extrabold">Pickup Details</h2>
            </div>
            {selectedRecord ? (
              <div className="p-4">
                <dl className="divide-y divide-[#E5ECF4]">
                  {[
                    ['Station', selectedRecord.stationId],
                    ['Pickup Date', selectedRecord.pickUpDate],
                    ['Pickup Time', selectedRecord.pickUpTime],
                    ['Bank Representative', selectedRecord.bankRepresentative || '—'],
                    ['Deposit Slip Ref.', selectedRecord.depositSlipRef || '—'],
                    ['Deposit Type', selectedRecord.depositType || '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[112px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                      <dt className="font-medium text-slate-500">{label}</dt>
                      <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
                    </div>
                  ))}
                  <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                    <dt className="font-medium text-slate-500">Slip Amount</dt>
                    <dd className="text-right font-bold tabular-nums text-[#123B5A]">₱{formatCurrency(selectedRecord.slipAmount)}</dd>
                  </div>
                  <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                    <dt className="font-medium text-slate-500">Counted Amount</dt>
                    <dd className="text-right font-bold tabular-nums text-[#123B5A]">₱{formatCurrency(selectedRecord.countedAmount)}</dd>
                  </div>
                  <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                    <dt className="font-medium text-slate-500">Variance</dt>
                    <dd className={`text-right font-extrabold tabular-nums ${selectedRecord.countedAmount - selectedRecord.slipAmount === 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                      ₱{formatCurrency(selectedRecord.countedAmount - selectedRecord.slipAmount)}
                    </dd>
                  </div>
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-[#EAF2FA] px-3 py-2.5">
                    <span className="text-[11px] font-bold text-[#123B5A]">Pickup Status</span>
                    <Badge variant={selectedRecord.status === 'Deposited' ? 'success' : 'warning'}>{selectedRecord.status}</Badge>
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
                    Edit Selected Pickup
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[240px] flex-col items-center justify-center px-5 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E5F8F7] text-[#0A4B7F]">
                  <FileText className="h-5 w-5" />
                </span>
                <p className="text-xs font-bold text-[#123B5A]">No pickup selected</p>
                <p className="mt-1 text-[11px] text-slate-500">Select a row to review its pickup details.</p>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#052F60] via-[#073F78] to-[#031D43] px-4 py-3 text-white">
              <ClipboardCheck className="h-4 w-4 text-[#B8F4F2]" />
              <h2 className="text-sm font-extrabold">Settlement Progress</h2>
            </div>
            {selectedRecord ? (
              <div className="p-4">
                <div className="relative space-y-5 pl-1">
                  <div className="absolute left-[9px] top-5 h-[58px] w-px bg-[#D8E5F0]" />
                  <div className="relative flex gap-3">
                    <span className="z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-800">Pickup Recorded</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">{selectedRecord.pickUpDate} · {selectedRecord.pickUpTime}</p>
                    </div>
                  </div>
                  <div className="relative flex gap-3">
                    <span className={`z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${selectedRecord.status === 'Deposited' ? 'bg-emerald-600 text-white' : 'border-2 border-slate-300 bg-white'}`}>
                      {selectedRecord.status === 'Deposited' ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-800">Bank Deposit Settlement</p>
                      <p className={`mt-0.5 text-[10px] font-semibold ${selectedRecord.status === 'Deposited' ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {selectedRecord.status === 'Deposited' ? 'Deposited' : 'In-transit · Awaiting settlement'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-[11px] text-slate-500">Select a pickup to view its settlement progress.</div>
            )}
          </section>
        </aside>
      </section>

      {/* ADD / EDIT BANK PICKUP FORM */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Bank Pickup' : 'New Bank Pickup'}
            className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <form onSubmit={handleSave} className="space-y-4 p-4 sm:p-5">
              <div className="relative isolate mb-1 overflow-hidden rounded-xl bg-gradient-to-r from-[#052F60] via-[#073F78] to-[#031D43] px-5 py-4 text-white shadow-sm">
                <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.06]" />
                <div className="pointer-events-none absolute -bottom-14 right-20 h-24 w-56 rotate-[-12deg] rounded-[50%] border-t-[5px] border-[#17D5D2]/70" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#B8F4F2]">
                      <Truck className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#B8F4F2]">BANK PICKUP ENTRY</p>
                      <h2 className="mt-0.5 text-lg font-bold leading-tight tracking-tight text-white sm:text-xl">
                        {editing ? 'Edit Bank Pickup' : 'New Bank Pickup'}
                      </h2>
                      <p className="mt-1 text-[10px] font-medium text-white/65">Record pickup details, deposit slip, and counted amount</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
                    aria-label="Close bank pickup form"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-4">
                  <section className="overflow-hidden rounded-xl border border-[#DDE9EC]">
                    <div className="flex items-center gap-2.5 border-b border-[#174F78] bg-[#0A4B7F] px-4 py-2.5">
                      <CalendarDays size={15} className="text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">Pickup Information</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Station ID <span className="text-red-500">*</span></label>
                        <select value={stationId} onChange={(event) => setStationId(event.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" required>
                          {lovs.stations.map((station) => <option key={station} value={station}>{station}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Bank Representative <span className="text-red-500">*</span></label>
                        <Input value={bankRepresentative} onChange={(event) => setBankRepresentative(event.target.value)} placeholder="Representative name" required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Pickup Date <span className="text-red-500">*</span></label>
                        <Input type="date" value={pickUpDate} onChange={(event) => setPickUpDate(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Pickup Time <span className="text-red-500">*</span></label>
                        <Input type="time" value={pickUpTime} onChange={(event) => setPickUpTime(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                    </div>
                  </section>

                  <section className="overflow-hidden rounded-xl border border-[#DDE9EC]">
                    <div className="flex items-center gap-2.5 border-b border-[#174F78] bg-[#0A4B7F] px-4 py-2.5">
                      <FileText size={15} className="text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">Deposit Details</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Deposit Slip Ref. <span className="text-red-500">*</span></label>
                        <Input value={depositSlipRef} onChange={(event) => setDepositSlipRef(event.target.value)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Deposit Type <span className="text-red-500">*</span></label>
                        <select value={depositType} onChange={(event) => setDepositType(event.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" required>
                          {lovs.depositTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Slip Amount (₱) <span className="text-red-500">*</span></label>
                        <Input type="number" step="0.01" value={slipAmount} onChange={(event) => setSlipAmount(Number(event.target.value) || 0)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Counted Amount (₱) <span className="text-red-500">*</span></label>
                        <Input type="number" step="0.01" value={countedAmount} onChange={(event) => setCountedAmount(Number(event.target.value) || 0)} required className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15" />
                      </div>
                    </div>
                  </section>

                  <section className="overflow-hidden rounded-xl border border-[#DDE9EC]">
                    <div className="flex items-center gap-2.5 border-b border-[#174F78] bg-[#0A4B7F] px-4 py-2.5">
                      <ClipboardCheck size={15} className="text-[#B8F4F2]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-white">Settlement Status</h3>
                    </div>
                    <div className="p-4">
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Status <span className="text-red-500">*</span></label>
                      <select value={status} onChange={(event) => setStatus(event.target.value as BankPickupStatus)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15 sm:max-w-sm" required>
                        <option value="In-transit">In-transit</option>
                        <option value="Deposited">Deposited</option>
                      </select>
                    </div>
                  </section>
                </div>

                <aside className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm">
                  <div className="flex items-center gap-2 bg-gradient-to-r from-[#052F60] via-[#073F78] to-[#031D43] px-4 py-3 text-white">
                    <ClipboardCheck className="h-4 w-4 text-[#B8F4F2]" />
                    <h3 className="text-sm font-extrabold">Pickup Summary</h3>
                  </div>
                  <div className="p-4">
                    <dl className="divide-y divide-[#E5ECF4]">
                      {[
                        ['Station ID', stationId || '—'],
                        ['Pickup Date', pickUpDate || '—'],
                        ['Pickup Time', pickUpTime || '—'],
                        ['Bank Representative', bankRepresentative || '—'],
                        ['Deposit Slip Ref.', depositSlipRef || '—'],
                        ['Deposit Type', depositType || '—'],
                        ['Status', status],
                      ].map(([label, value]) => (
                        <div key={label} className="grid grid-cols-[104px_minmax(0,1fr)] gap-2 py-2 text-[11px]">
                          <dt className="font-medium text-slate-500">{label}</dt>
                          <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-3 space-y-2 rounded-lg bg-[#EAF2FA] p-3">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-slate-600">Slip Amount</span>
                        <span className="font-bold tabular-nums text-[#123B5A]">₱{formatCurrency(slipAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-slate-600">Counted Amount</span>
                        <span className="font-bold tabular-nums text-[#123B5A]">₱{formatCurrency(countedAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-[#D8E5F0] pt-2 text-[11px]">
                        <span className="font-bold text-[#123B5A]">Variance</span>
                        <span className={`font-extrabold tabular-nums ${countedAmount - slipAmount === 0 ? 'text-emerald-700' : 'text-amber-700'}`}>₱{formatCurrency(countedAmount - slipAmount)}</span>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>

              <div className="flex flex-col-reverse items-center justify-between gap-2 border-t border-[#E2ECEE] pt-4 sm:flex-row">
                <p className="text-[11px] text-slate-400"><span className="text-red-500">*</span> Required fields</p>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none">Cancel</Button>
                  <Button type="submit" variant="primary" isLoading={isSaving} className="flex-1 !bg-[#073F78] hover:!bg-[#052F60] sm:flex-none">
                    {editing ? 'Update Pickup' : 'Save Pickup'}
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
        title="Delete Bank Pickup"
        description={`Delete bank pickup slip "${toDelete?.depositSlipRef}"?`}
        confirmText="Delete"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
};
