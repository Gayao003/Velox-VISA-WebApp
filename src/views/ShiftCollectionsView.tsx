import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FileSpreadsheet,
  PlusCircle,
  Pencil,
  Trash2,
  MapPin,
  CheckCircle2,
  Circle,
  Wallet,
  Banknote,
  CreditCard,
  AlertTriangle,
  FileText,
  CalendarDays,
  Search,
  Eye,
  Users,
  Landmark,
  X,
} from 'lucide-react';
import { VisaOutletContext } from '../core/layout/AppLayout';
import { ShiftCollectionRecord } from '../models/visa';
import { firestoreService } from '../services/firestoreService';
import { ExportService } from '../services/exportService';
import { useDataCache } from '../context/DataCacheContext';
import { authService } from '../core/auth/authService';
import { formatCurrency, todayIso, getNextIncrementRef } from '../lib/format';
import { Button } from '../core/ui/button';
import { Input } from '../core/ui/input';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../core/ui/table';
import { ConfirmationModal } from '../core/modals/ConfirmationModal';
import { useToast } from '../core/ui/toast';
import {
  PageHeader,
  PaginationBar,
  EmptyState,
  SortableHead,
} from '../components/PageShell';

type SortField = 'date' | 'stationId' | 'customer' | 'purpose' | 'paymentType' | 'amount';

export const ShiftCollectionsView: React.FC = () => {
  const { selectedStation, lovs } = useOutletContext<VisaOutletContext>();
  const { toast } = useToast();
  const currentUser = authService.getCurrentUser();

  const { collections: records } = useDataCache();
  const isLoading = false;
  const [searchTerm, setSearchTerm] = useState('');
  const [purposeFilter, setPurposeFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShiftCollectionRecord | null>(null);
  const [toDelete, setToDelete] = useState<ShiftCollectionRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Step 1 fields
  const [date, setDate] = useState(todayIso());
  const [stationId, setStationId] = useState('');
  const [shift, setShift] = useState('1ST SHIFT');
  const [customer, setCustomer] = useState('');
  const [purpose, setPurpose] = useState('Credit Payment');
  const [amount, setAmount] = useState<number>(0);

  // Step 2 fields
  const [paymentType, setPaymentType] = useState('Cash');
  const [depositSlipRef, setDepositSlipRef] = useState('');
  const [soaRef, setSoaRef] = useState('');
  const [crArNo, setCrArNo] = useState('');
  const [mayaPaymentRef, setMayaPaymentRef] = useState('');
  const [checkNo, setCheckNo] = useState('');
  const [checkDate, setCheckDate] = useState('');
  const [issuingBank, setIssuingBank] = useState('');
  const [remarks, setRemarks] = useState('');

  const openModal = (rec?: ShiftCollectionRecord) => {
    if (rec) {
      setEditing(rec);
      setDate(rec.date);
      setStationId(rec.stationId);
      setShift(rec.shift);
      setCustomer(rec.customer);
      setPurpose(rec.purpose);
      setAmount(rec.amount);
      setPaymentType(rec.paymentType);
      setDepositSlipRef(rec.depositSlipRef);
      setSoaRef(rec.soaRef);
      setCrArNo(rec.crArNo);
      setMayaPaymentRef(rec.mayaPaymentRef);
      setCheckNo(rec.checkNo);
      setCheckDate(rec.checkDate);
      setIssuingBank(rec.issuingBank);
      setRemarks(rec.remarks);
    } else {
      setEditing(null);
      setDate(todayIso());
      setStationId(
        selectedStation !== 'All Stations' ? selectedStation : lovs.stations[0] || 'VLX-AG1'
      );
      setShift(lovs.shifts[0] || '1ST SHIFT');
      setCustomer('');
      setPurpose(lovs.purposes[1] || lovs.purposes[0] || 'Credit Payment');
      setAmount(0);
      setPaymentType(lovs.paymentTypes[0] || 'Cash');
      setDepositSlipRef(
        getNextIncrementRef(
          'COL-SLIP',
          records.map((r) => r.depositSlipRef)
        )
      );
      setSoaRef('');
      setCrArNo('');
      setMayaPaymentRef('');
      setCheckNo('');
      setCheckDate('');
      setIssuingBank('');
      setRemarks('');
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !stationId || !shift) {
      toast('Please fill in Date, Station ID, and Shift.', 'warning');
      return;
    }
    if (!customer.trim()) {
      toast('Please select or enter a Credit Customer.', 'warning');
      return;
    }
    if (!depositSlipRef.trim()) {
      toast('Please enter the Deposit Slip Reference.', 'warning');
      return;
    }
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      toast('Please enter a valid collection Amount greater than 0.', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const rec: ShiftCollectionRecord = {
        id: editing?.id || `scoll_${Date.now()}`,
        date,
        stationId,
        shift,
        customer: customer.trim(),
        purpose,
        depositSlipRef: depositSlipRef.trim(),
        soaRef: soaRef.trim(),
        paymentType,
        crArNo: crArNo.trim(),
        amount: Number(amount) || 0,
        mayaPaymentRef: mayaPaymentRef.trim(),
        checkNo: checkNo.trim(),
        checkDate,
        issuingBank: issuingBank.trim(),
        remarks: remarks.trim(),
        createdBy: editing?.createdBy || currentUser?.fullName || 'Operator',
        createdAt: editing?.createdAt || now,
        updatedAt: now,
      };
      await firestoreService.save('shift_collections', rec);
      toast(editing ? 'Collection updated successfully' : 'Collection saved successfully', 'success');
      setIsModalOpen(false);
    } catch (err: any) {
      toast(err?.message || 'Failed to save shift collection', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await firestoreService.remove('shift_collections', toDelete.id);
      toast('Collection record deleted', 'info');
      setToDelete(null);
    } catch (err: any) {
      toast(err?.message || 'Failed to delete collection', 'error');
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
      const matchPurpose = purposeFilter === 'all' || r.purpose === purposeFilter;
      const matchPayment = paymentFilter === 'all' || r.paymentType === paymentFilter;
      const matchDate = !dateFilter || r.date === dateFilter;
      const matchSearch =
        !q ||
        r.customer.toLowerCase().includes(q) ||
        r.crArNo.toLowerCase().includes(q) ||
        r.soaRef.toLowerCase().includes(q) ||
        r.depositSlipRef.toLowerCase().includes(q) ||
        r.stationId.toLowerCase().includes(q);
      return matchStation && matchPurpose && matchPayment && matchDate && matchSearch;
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'stationId': cmp = a.stationId.localeCompare(b.stationId); break;
        case 'customer': cmp = a.customer.localeCompare(b.customer); break;
        case 'purpose': cmp = a.purpose.localeCompare(b.purpose); break;
        case 'paymentType': cmp = a.paymentType.localeCompare(b.paymentType); break;
        case 'amount': cmp = a.amount - b.amount; break;
        case 'date':
        default: cmp = (a.date || '').localeCompare(b.date || ''); break;
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [records, selectedStation, purposeFilter, paymentFilter, dateFilter, searchTerm, sortField, sortOrder]);

  const totalEntries = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const validPage = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () => filtered.slice((validPage - 1) * pageSize, validPage * pageSize),
    [filtered, validPage, pageSize]
  );

  const totalCollection = useMemo(
    () => filtered.reduce((s, r) => s + (Number(r.amount) || 0), 0),
    [filtered]
  );
  const cashCollections = useMemo(
    () => filtered.filter((r) => r.paymentType.trim().toLowerCase() === 'cash').reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [filtered]
  );
  const electronicCollections = useMemo(
    () => filtered.filter((r) => r.paymentType.trim().toLowerCase() !== 'cash').reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [filtered]
  );
  const cashCount = filtered.filter((r) => r.paymentType.trim().toLowerCase() === 'cash').length;
  const electronicCount = totalEntries - cashCount;
  const selectedRecord = paginated.find((record) => record.id === selectedRecordId) || paginated[0] || null;

  return (
    <div className="min-h-full w-full space-y-4 bg-[#F4F8FC] px-2 py-3 font-sans text-[#173B5B] animate-in fade-in duration-200 sm:px-3 sm:py-4">
      <PageHeader
        breadcrumb="Shift Collections"
        title="Shift Collection Registry"
        countLabel={`${totalEntries.toLocaleString()} ${totalEntries === 1 ? 'Collection' : 'Collections'}`}
        subtitle={
          <>
            <MapPin className="h-3 w-3 text-[#0A4B7F]" />
            <span>Customer AR, SOA &amp; Payment Tracking</span>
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
                ExportService.exportShiftCollections(filtered);
                toast('Exported Shift Collection Registry to Excel', 'success');
              }}
              className="!h-9 border-[#D3E2F0] bg-white px-3 text-xs font-bold text-[#0A4B7F] hover:bg-[#EEF6FC]"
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
              <span>Add Collection</span>
            </Button>
          </>
        }
      />

      {/* COLLECTION SUMMARY */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {[
          {
            label: 'Total Collections',
            value: `₱${formatCurrency(totalCollection)}`,
            detail: `${totalEntries.toLocaleString()} collections`,
            icon: Wallet,
            iconClass: 'bg-[#E8F5FC] text-[#0A4B7F]',
            valueClass: 'text-[#073F78]',
          },
          {
            label: 'Cash Collections',
            value: `₱${formatCurrency(cashCollections)}`,
            detail: `${cashCount.toLocaleString()} collections`,
            icon: Banknote,
            iconClass: 'bg-[#E8F7EF] text-[#15965E]',
            valueClass: 'text-[#073F78]',
          },
          {
            label: 'Card / E-Payments',
            value: `₱${formatCurrency(electronicCollections)}`,
            detail: `${electronicCount.toLocaleString()} collections`,
            icon: CreditCard,
            iconClass: 'bg-[#EAF3FA] text-[#2762B3]',
            valueClass: 'text-[#073F78]',
          },
          {
            label: 'For Validation',
            value: '—',
            detail: 'Validation status is not stored',
            icon: AlertTriangle,
            iconClass: 'bg-[#FFF4DF] text-[#D48A12]',
            valueClass: 'text-[#B7791F]',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="min-w-0 rounded-xl border border-[#DCE7F0] bg-white px-4 py-3.5 shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-slate-500">{item.label}</p>
                  <p className={`mt-2 truncate text-[20px] font-extrabold leading-tight tracking-tight tabular-nums ${item.valueClass}`}>{item.value}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">{item.detail}</p>
                </div>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* COMPACT SEARCH AND FILTER BAR */}
      <section className="rounded-xl border border-[#DCE7F0] bg-white p-3 shadow-sm shadow-slate-900/[0.025]">
        <div className="grid grid-cols-1 items-center gap-2.5 xl:grid-cols-[minmax(260px,1fr)_auto_auto_190px_auto]">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by Customer, CR/AR No., SOA Ref., Deposit Slip..."
              className="h-10 w-full rounded-lg border border-[#D5E1ED] bg-white pl-9 pr-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
            />
          </div>
          <select
            value={purposeFilter}
            onChange={(e) => { setPurposeFilter(e.target.value); setCurrentPage(1); }}
            className="h-10 w-full rounded-lg border border-[#D5E1ED] bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15 xl:w-[155px]"
          >
            <option value="all">All Purposes</option>
            {lovs.purposes.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select
            value={paymentFilter}
            onChange={(e) => { setPaymentFilter(e.target.value); setCurrentPage(1); }}
            className="h-10 w-full rounded-lg border border-[#D5E1ED] bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15 xl:w-[165px]"
          >
            <option value="all">All Payment Types</option>
            {lovs.paymentTypes.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0A4B7F]" />
            <input
              type="date"
              aria-label="Filter by collection date"
              value={dateFilter}
              onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }}
              className="h-10 w-full rounded-lg border border-[#D5E1ED] bg-white pl-9 pr-2 text-xs font-medium text-slate-700 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setPurposeFilter('all');
              setPaymentFilter('all');
              setDateFilter('');
              setCurrentPage(1);
            }}
            title="Clear filters"
            aria-label="Clear filters"
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D5E1ED] bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-[#0A4B7F] hover:bg-[#EEF6FC] hover:text-[#0A4B7F]"
          >
            <span className="text-base leading-none">⟳</span>
            <span className="xl:hidden">Clear</span>
          </button>
        </div>
      </section>

      {/* COLLECTION TABLE AND DETAILS SIDEBAR */}
      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#CDE5F5] border-b-[#0A4B7F]" />
            </div>
          ) : paginated.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No Shift Collections Found"
                description="Record a customer payment or prepayment collection for this shift, or adjust your filters."
                actionLabel="Add Collection"
                onAction={() => openModal()}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#EAF3FA] hover:bg-[#EAF3FA]">
                    <SortableHead field="date" activeField={sortField} onSort={handleSort}>Date &amp; Station</SortableHead>
                    <SortableHead field="customer" activeField={sortField} onSort={handleSort}>Customer</SortableHead>
                    <SortableHead field="purpose" activeField={sortField} onSort={handleSort}>Purpose &amp; Refs</SortableHead>
                    <SortableHead field="paymentType" activeField={sortField} onSort={handleSort}>Payment Type</SortableHead>
                    <SortableHead field="amount" activeField={sortField} onSort={handleSort} className="text-right">Amount</SortableHead>
                    <TableHead className="whitespace-nowrap text-center">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((r) => {
                    const isSelected = (selectedRecord?.id || '') === r.id;
                    return (
                      <TableRow
                        key={r.id}
                        onClick={() => setSelectedRecordId(r.id)}
                        className={`cursor-pointer border-b border-[#E5EDF5] transition-colors ${isSelected ? 'bg-[#DCEBF8]' : 'hover:bg-[#F7FAFD]'}`}
                      >
                        <TableCell className="min-w-[115px] whitespace-nowrap">
                          <div className="text-xs font-extrabold text-[#073F78]">{r.date}</div>
                          <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">{r.stationId} · {r.shift}</div>
                        </TableCell>
                        <TableCell className="max-w-[190px]">
                          <div className="truncate text-xs font-bold text-slate-800" title={r.customer}>{r.customer}</div>
                          {r.remarks && <div className="mt-0.5 truncate text-[10px] text-slate-500">{r.remarks}</div>}
                        </TableCell>
                        <TableCell className="min-w-[150px]">
                          <div className="text-xs font-semibold text-slate-800">{r.purpose}</div>
                          <div className="mt-0.5 text-[10px] font-medium text-slate-500">
                            {r.crArNo ? `CR/AR: ${r.crArNo}` : ''}{r.soaRef ? `${r.crArNo ? ' · ' : ''}SOA: ${r.soaRef}` : ''}{r.depositSlipRef ? `${r.crArNo || r.soaRef ? ' · ' : ''}Slip: ${r.depositSlipRef}` : ''}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${r.paymentType.trim().toLowerCase() === 'cash' ? 'bg-[#E8F7EF] text-[#168451]' : 'bg-[#EAF3FA] text-[#285FA5]'}`}>
                            {r.paymentType.trim().toLowerCase() === 'cash' ? <Banknote className="h-3.5 w-3.5" /> : <CreditCard className="h-3.5 w-3.5" />}
                            {r.paymentType}
                          </span>
                          {r.checkNo && <div className="mt-0.5 text-[10px] text-slate-500">Chk #{r.checkNo}</div>}
                          {r.mayaPaymentRef && <div className="mt-0.5 text-[10px] text-slate-500">Maya: {r.mayaPaymentRef}</div>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right text-xs font-extrabold tabular-nums text-[#073F78]">₱{formatCurrency(r.amount)}</TableCell>
                        <TableCell className="text-center">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F7EF] px-2 py-1 text-[10px] font-bold text-[#168451]">
                            <CheckCircle2 className="h-3 w-3" /> Captured
                          </span>
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-0.5">
                            <button type="button" onClick={() => setSelectedRecordId(r.id)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#EAF3FA] hover:text-[#0A4B7F]" title="View details" aria-label="View collection details">
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => openModal(r)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#EAF3FA] hover:text-[#0A4B7F]" title="Edit collection" aria-label="Edit collection">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => setToDelete(r)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600" title="Delete collection" aria-label="Delete collection">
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
          {!isLoading && paginated.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EDF5] px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500">
                Showing {Math.min((validPage - 1) * pageSize + 1, totalEntries)}–{Math.min(validPage * pageSize, totalEntries)} of {totalEntries.toLocaleString()} collections
              </span>
              <PaginationBar currentPage={validPage} totalPages={totalPages} totalEntries={totalEntries} pageSize={pageSize} onPageChange={setCurrentPage} />
            </div>
          )}
        </div>

        {/* COLLECTION DETAILS */}
        <aside className="space-y-4 xl:sticky xl:top-3">
          <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white">
              <FileText className="h-4 w-4 text-[#17D5D2]" />
              <h2 className="text-sm font-extrabold">Collection Details</h2>
            </div>
            {selectedRecord ? (
              <div className="p-3.5">
                <dl className="divide-y divide-[#E5EDF5]">
                  {[
                    ['Station', selectedRecord.stationId],
                    ['Shift', selectedRecord.shift],
                    ['Collection Date', selectedRecord.date],
                    ['Customer', selectedRecord.customer],
                    ['Purpose', selectedRecord.purpose],
                    ['CR/AR No.', selectedRecord.crArNo || '—'],
                    ['SOA Ref.', selectedRecord.soaRef || '—'],
                    ['Payment Type', selectedRecord.paymentType],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[98px_minmax(0,1fr)] gap-2 py-2 text-[10px]">
                      <dt className="font-medium text-slate-500">{label}</dt>
                      <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
                    </div>
                  ))}
                  <div className="mt-1 flex items-center justify-between rounded-lg bg-[#EAF3FA] px-2.5 py-2.5">
                    <dt className="text-[11px] font-semibold text-[#173B5B]">Total Collection</dt>
                    <dd className="text-sm font-extrabold tabular-nums text-[#052F60]">₱{formatCurrency(selectedRecord.amount)}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex items-center justify-between border-t border-[#E5EDF5] pt-3 text-[10px]">
                  <span className="font-medium text-slate-500">Record Status</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#168451]"><CheckCircle2 className="h-3.5 w-3.5" /> Captured</span>
                </div>
                <Button type="button" variant="primary" onClick={() => openModal(selectedRecord)} className="mt-3 w-full !bg-[#052F60] text-xs font-bold text-white hover:!bg-[#073F78]">
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit Selected Collection
                </Button>
              </div>
            ) : (
              <div className="flex min-h-[230px] flex-col items-center justify-center px-5 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F5FC] text-[#0A4B7F]"><FileText className="h-5 w-5" /></span>
                <p className="text-xs font-bold text-[#073F78]">No collection selected</p>
                <p className="mt-1 text-[11px] text-slate-500">Select a row to view its collection details.</p>
              </div>
            )}
          </section>

          {/* WORKFLOW OVERVIEW: only the captured state exists in the current collection model. */}
          <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.025]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white">
              <Circle className="h-4 w-4 text-[#17D5D2]" />
              <h2 className="text-sm font-extrabold">Workflow Progress</h2>
            </div>
            <div className="p-4">
              <div className="relative space-y-4 before:absolute before:bottom-5 before:left-[9px] before:top-3 before:w-px before:bg-[#DCE7F0]">
                <div className="relative flex gap-3">
                  <span className="z-10 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full bg-[#15965E] text-white"><CheckCircle2 className="h-4 w-4" /></span>
                  <div className="min-w-0"><p className="text-[11px] font-bold text-slate-800">Collection Captured</p><p className="mt-0.5 text-[10px] text-slate-500">Saved in the collection registry</p></div>
                </div>
                {[
                  ['Validation', 'Status not tracked in current records'],
                  ['For Reconciliation', 'Status not tracked in current records'],
                  ['Bank Posting', 'Status not tracked in current records'],
                ].map(([title, detail]) => (
                  <div key={title} className="relative flex gap-3">
                    <span className="z-10 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border-2 border-[#C8D3DC] bg-white"><Circle className="h-2 w-2 text-[#C8D3DC]" /></span>
                    <div className="min-w-0"><p className="text-[11px] font-bold text-slate-700">{title}</p><p className="mt-0.5 text-[10px] text-slate-400">{detail}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </aside>
      </section>

      {/* NEW / EDIT COLLECTION FORM */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Shift Collection' : 'New Station Collection'}
            className="max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <form onSubmit={handleSave} className="p-4 sm:p-5">
              {/* HEADER — MATCHES THE SHIFT DEPOSIT FORM */}
              <div className="relative isolate mb-4 overflow-hidden rounded-xl bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-5 py-4 text-white shadow-sm">
                <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.06]" />
                <div className="pointer-events-none absolute -bottom-14 right-20 h-24 w-56 rotate-[-12deg] rounded-[50%] border-t-[5px] border-[#17D5D2]/70" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#17D5D2]">
                      <Wallet className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#17D5D2]">
                        Shift Collection Entry
                      </p>
                      <h2 className="mt-0.5 text-lg font-bold leading-tight tracking-tight text-white sm:text-xl">
                        {editing ? 'Edit Shift Collection' : 'New Station Collection'}
                      </h2>
                      <p className="mt-1 text-[10px] font-medium text-white/65">
                        Record a customer collection for the selected station and shift
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                {/* LEFT — COLLECTION FORM SECTIONS */}
                <div className="min-w-0 space-y-3">
                  {/* STATION & SHIFT INFORMATION */}
                  <section className="overflow-hidden rounded-xl border border-[#D7E2EF] bg-white shadow-sm shadow-slate-900/[0.02]">
                    <div className="flex items-center gap-2.5 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <Landmark className="h-4 w-4 text-[#17D5D2]" />
                      <h3 className="text-xs font-extrabold text-white">Station &amp; Shift Information</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Date <span className="text-red-500">*</span>
                        </label>
                        <Input
                          type="date"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          required
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Station ID <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={stationId}
                          onChange={(e) => setStationId(e.target.value)}
                          required
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        >
                          {lovs.stations.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Shift <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={shift}
                          onChange={(e) => setShift(e.target.value)}
                          required
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        >
                          {lovs.shifts.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </section>

                  {/* CUSTOMER & COLLECTION DETAILS */}
                  <section className="overflow-hidden rounded-xl border border-[#D7E2EF] bg-white shadow-sm shadow-slate-900/[0.02]">
                    <div className="flex items-center gap-2.5 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <Users className="h-4 w-4 text-[#17D5D2]" />
                      <h3 className="text-xs font-extrabold text-white">Customer &amp; Collection Details</h3>
                    </div>
                    <div className="space-y-3 p-4">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Credit Customer <span className="text-red-500">*</span>
                        </label>
                        <Input
                          list="visa-credit-customers"
                          value={customer}
                          onChange={(e) => setCustomer(e.target.value)}
                          placeholder="Select or start typing customer name..."
                          required
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                        <datalist id="visa-credit-customers">
                          {lovs.creditCustomers.map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Purpose <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={purpose}
                            onChange={(e) => setPurpose(e.target.value)}
                            required
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                          >
                            {lovs.purposes.map((p) => (
                              <option key={p} value={p}>{p}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Amount (₱) <span className="text-red-500">*</span>
                          </label>
                          <Input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={amount || ''}
                            onChange={(e) => setAmount(Number(e.target.value) || 0)}
                            placeholder="0.00"
                            required
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* PAYMENT & REFERENCES */}
                  <section className="overflow-hidden rounded-xl border border-[#D7E2EF] bg-white shadow-sm shadow-slate-900/[0.02]">
                    <div className="flex items-center gap-2.5 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <CreditCard className="h-4 w-4 text-[#17D5D2]" />
                      <h3 className="text-xs font-extrabold text-white">Payment &amp; References</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Payment Type <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={paymentType}
                          onChange={(e) => setPaymentType(e.target.value)}
                          required
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        >
                          {lovs.paymentTypes.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Deposit Slip Ref. <span className="text-red-500">*</span>
                        </label>
                        <Input
                          value={depositSlipRef}
                          onChange={(e) => setDepositSlipRef(e.target.value)}
                          placeholder="Auto-generated or enter slip #"
                          required
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">CR/AR #</label>
                        <Input
                          value={crArNo}
                          onChange={(e) => setCrArNo(e.target.value)}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">SOA Ref</label>
                        <Input
                          value={soaRef}
                          onChange={(e) => setSoaRef(e.target.value)}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                    </div>
                  </section>

                  {/* CHECK / DIGITAL PAYMENT & REMARKS */}
                  <section className="overflow-hidden rounded-xl border border-[#D7E2EF] bg-white shadow-sm shadow-slate-900/[0.02]">
                    <div className="flex items-center gap-2.5 border-b border-[#0A4B7F] bg-[#0A4B7F] px-4 py-2.5">
                      <FileText className="h-4 w-4 text-[#17D5D2]" />
                      <h3 className="text-xs font-extrabold text-white">
                        Check / Digital Payment &amp; Remarks <span className="font-medium">(Optional)</span>
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Maya Payment Ref</label>
                        <Input
                          value={mayaPaymentRef}
                          onChange={(e) => setMayaPaymentRef(e.target.value)}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Check #</label>
                        <Input
                          value={checkNo}
                          onChange={(e) => setCheckNo(e.target.value)}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Check Date</label>
                        <Input
                          type="date"
                          value={checkDate}
                          onChange={(e) => setCheckDate(e.target.value)}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Issuing Bank</label>
                        <Input
                          value={issuingBank}
                          onChange={(e) => setIssuingBank(e.target.value)}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-4">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Remarks</label>
                        <textarea
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                          maxLength={250}
                          rows={2}
                          placeholder="Add remarks (e.g., partial payment, adjustment, or other details)..."
                          className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/15"
                        />
                        <p className="mt-1 text-right text-[10px] text-slate-400">{remarks.length} / 250</p>
                      </div>
                    </div>
                  </section>
                </div>

                {/* RIGHT — LIVE COLLECTION SUMMARY */}
                <aside className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm shadow-slate-900/[0.04] xl:sticky xl:top-3">
                  <div className="relative isolate overflow-hidden bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white">
                    <div className="pointer-events-none absolute -right-7 -top-10 h-24 w-24 rounded-full border-[12px] border-white/[0.06]" />
                    <div className="pointer-events-none absolute -bottom-8 right-8 h-16 w-28 rotate-[-12deg] rounded-[50%] border-t-[4px] border-[#17D5D2]/70" />
                    <div className="relative z-10 flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#17D5D2]" />
                      <h3 className="text-sm font-extrabold">Collection Summary</h3>
                    </div>
                  </div>
                  <div className="p-4">
                    <dl className="divide-y divide-[#E5EDF5]">
                      {[
                        ['Station ID', stationId || '—'],
                        ['Shift', shift || '—'],
                        ['Date', date ? new Date(`${date}T00:00:00`).toLocaleDateString('en-US') : '—'],
                        ['Customer', customer.trim() || '—'],
                        ['Purpose', purpose || '—'],
                        ['Payment Type', paymentType || '—'],
                      ].map(([label, value]) => (
                        <div key={label} className="grid grid-cols-[92px_minmax(0,1fr)] gap-2 py-2.5 text-[11px]">
                          <dt className="font-medium text-slate-500">{label}</dt>
                          <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-[#DDF7EB] px-3 py-3">
                      <span className="text-xs font-bold text-[#168451]">Amount</span>
                      <span className="text-lg font-extrabold tabular-nums text-[#15965E]">₱{formatCurrency(Number(amount) || 0)}</span>
                    </div>
                    <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
                      Summary updates automatically as you enter the collection details.
                    </p>
                  </div>
                </aside>
              </div>

              {/* FORM FOOTER */}
              <div className="mt-4 flex flex-col-reverse items-center justify-between gap-3 border-t border-[#E2ECEE] pt-4 sm:flex-row">
                <p className="text-[11px] text-slate-400">
                  <span className="text-red-500">*</span> Required fields
                </p>
                <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                  <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none">
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" isLoading={isSaving} className="flex-1 !bg-[#052F60] font-bold text-white hover:!bg-[#073F78] sm:flex-none">
                    {editing ? 'Update Collection' : 'Save Collection'}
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
        title="Delete Shift Collection"
        description={`Delete collection for "${toDelete?.customer}" (₱${formatCurrency(toDelete?.amount)})?`}
        confirmText="Delete"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
};
