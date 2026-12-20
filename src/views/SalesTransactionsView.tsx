
import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Banknote,
  CreditCard,
  FileText,
  Search,
  CalendarDays,
  Download,
  MapPin,
  Receipt,
  Fuel,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import { PageHeader } from '../components/PageShell';
import { getMssqlApiUrl, getMssqlAuthHeaders } from '../services/mssqlService';

type PaymentType = 'cash' | 'cashless' | 'credit';

type Station = {
  StoreID: number;
  StoreName: string;
  StoreCode: string;
};

type SalesTransaction = {
  [key: string]: string | number | boolean | null | undefined;
  'Batch #': number | string;
  'Business Date': string;
  StationID: number | string;
  Shift: string;
  Item: string;
  Quantity: number | string;
  Unit: string;
  Rate: number | string;
  'Gross Amount': number | string;
  StationName?: string;
  StoreCode?: string;
};

export function SalesTransactionsView() {
  const [paymentType, setPaymentType] = useState<PaymentType>('cash');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [station, setStation] = useState('all');
  const [stationSearch, setStationSearch] = useState('');
  const [shift, setShift] = useState('all');
  const [message, setMessage] = useState('');
  const [stationDropdownOpen, setStationDropdownOpen] = useState(false);
  const [stations, setStations] = useState<Station[]>([]);
  const [stationsLoading, setStationsLoading] = useState(true);
  const [stationsError, setStationsError] = useState('');
  const [transactions, setTransactions] = useState<SalesTransaction[]>([]);
  const [reportLoading, setReportLoading] = useState(false);

  const totalQuantity = useMemo(
    () => transactions.reduce((sum, row) => sum + Number(row.Quantity || 0), 0),
    [transactions]
  );

  const totalGrossAmount = useMemo(
    () => transactions.reduce((sum, row) => sum + Number(row['Gross Amount'] || 0), 0),
    [transactions]
  );

  const formatNumber = (value: number, decimals = 2) =>
    value.toLocaleString('en-PH', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const formatBusinessDate = (value: string) => {
    if (!value) return '';
    const datePart = value.slice(0, 10);
    const [year, month, day] = datePart.split('-');
    return year && month && day ? `${month}/${day}/${year}` : datePart;
  };

  useEffect(() => {
    const loadStations = async () => {
      try {
        setStationsLoading(true);
        setStationsError('');

        const response = await fetch(`${getMssqlApiUrl()}/api/stations`, {
          headers: await getMssqlAuthHeaders(),
        });

        if (!response.ok) {
          throw new Error(`Station API returned HTTP ${response.status}`);
        }

        const result = await response.json();

        if (!result.success || !Array.isArray(result.data)) {
          throw new Error('The station API returned an invalid response.');
        }

        setStations(result.data);
      } catch (error) {
        console.error('Failed to load stations:', error);
        setStationsError(
          error instanceof Error ? error.message : 'Unable to load stations.'
        );
      } finally {
        setStationsLoading(false);
      }
    };

    loadStations();
  }, []);

  const filteredStations = useMemo(() => {
    const search = stationSearch.trim().toLowerCase();

    if (!search) return stations;

    return stations.filter((item) =>
      item.StoreName.toLowerCase().includes(search)
    );
  }, [stations, stationSearch]);

  const paymentOptions = [
    {
      id: 'cash' as PaymentType,
      title: 'Cash',
      description: 'Cash payments',
      icon: Banknote,
    },
    {
      id: 'cashless' as PaymentType,
      title: 'Cashless',
      description: 'Electronic payments',
      icon: CreditCard,
    },
    {
      id: 'credit' as PaymentType,
      title: 'Credit',
      description: 'Credit transactions',
      icon: FileText,
    },
  ];

  const handleGenerate = async () => {
    if (!startDate || !endDate) {
      setMessage('Please select both Start Date and End Date.');
      return;
    }

    if (startDate > endDate) {
      setMessage('Start Date cannot be later than End Date.');
      return;
    }

    try {
      setReportLoading(true);
      setMessage('');
      setTransactions([]);

        const endpoint = {
            cash: '/api/cash-transactions',
            cashless: '/api/cashless-transactions',
            credit: '/api/credit-transactions',
          }[paymentType];

        const response = await fetch(`${getMssqlApiUrl()}${endpoint}`, {
        method: 'POST',
        headers: await getMssqlAuthHeaders(true),
        body: JSON.stringify({
          startDate,
          endDate,
          shiftNo: shift === 'all' ? null : Number(shift),
          storeId: station === 'all' ? 'all' : Number(station),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to generate cash transactions.');
      }

      setTransactions(Array.isArray(result.data) ? result.data : []);
      setMessage(
        result.count > 0
          ? `Successfully retrieved ${result.count} ${paymentType} transaction records.`
          : 'No cash transactions found for the selected filters.'
      );
    } catch (error) {
      console.error('Generate cash report failed:', error);
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to generate the cash transactions report.'
      );
    } finally {
      setReportLoading(false);
    }
  };


  const handleExportExcel = () => {
    if (transactions.length === 0) {
      setMessage('There are no transaction records to export.');
      return;
    }

    const rows = transactions.map((row) => {
      const exportRow: Record<string, string | number | boolean> = {};

      currentColumns.forEach((column) => {
        const value = getCellValue(row, column);

        if (column === 'Business Date') {
          exportRow[column] = formatBusinessDate(String(value));
        } else if (numericColumns.includes(column) && value !== '') {
          exportRow[column] = Number(value);
        } else {
          exportRow[column] = value as string | number | boolean;
        }
      });

      return exportRow;
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);


    const workbook = XLSX.utils.book_new();

    const sheetName =
      paymentType.charAt(0).toUpperCase() + paymentType.slice(1);

    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

    const stationLabel = station === 'all'
      ? 'All-Stations'
      : (stations.find((item) =>
          String(item.StoreID) === station
        )?.StoreName || 'Station');

    const safeStationLabel = stationLabel.replace(/[^a-z0-9-_]/gi, '-');

    const fileName =
      `${sheetName}-Transactions_${startDate}_to_${endDate}_${safeStationLabel}.xlsx`;

    XLSX.writeFile(workbook, fileName);
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setStation('all');
    setStationSearch('');
    setShift('all');
    setMessage('');
    setTransactions([]);
    setStationDropdownOpen(false);
  };


  const transactionColumns: Record<PaymentType, string[]> = {
    cash: [
      'Batch #',
      'Business Date',
      'Station',
      'Shift',
      'Item',
      'Quantity',
      'Unit',
      'Rate',
      'Gross Amount',
    ],
    cashless: [
      'Batch #',
      'Business Date',
      'Transaction ID',
      'Transaction Datetime',
      'Station',
      'Shift',
      'Item',
      'Quantity',
      'Unit',
      'Rate',
      'Gross Amount',
      'Payment Method',
      'Payment Reference',
      'Plate Number',
      'Void Flag',
    ],
    credit: [
      'Batch #',
      'Business Date',
      'Transaction ID',
      'Transaction Datetime',
      'Station',
      'Shift',
      'Item',
      'Quantity',
      'Unit',
      'Rate',
      'Base Price',
      'Price Variance',
      'Commission',
      'Gross Amount',
      'Payment Method',
      'Payment Reference',
      'Customer Name',
      'Plate Number',
      'CI No.',
      'Manual OR',
      'PO No.',
      'Void Flag',
    ],
  };

  const currentColumns = transactionColumns[paymentType];

  const getCellValue = (row: SalesTransaction, column: string) => {
    if (column === 'Station') {
      return row.StationName || row.StationID || '';
    }

    return row[column] ?? '';
  };

  const numericColumns = [
    'Quantity',
    'Rate',
    'Base Price',
    'Price Variance',
    'Commission',
    'Gross Amount',
  ];


  const selectedStationName = station === 'all'
    ? 'All Stations'
    : stations.find((item) => String(item.StoreID) === station)?.StoreName || 'Selected Station';

  return (
    <div className="min-h-full w-full space-y-4 bg-[#F4F8FC] px-2 py-3 font-sans text-[#173B5B] animate-in fade-in duration-200 sm:px-3 sm:py-4">
      {/* PAGE HEADER - MATCHES SHIFT DEPOSIT REGISTRY */}
      <PageHeader
        breadcrumb="Reports"
        title="Sales Transactions"
        countLabel={`${transactions.length} ${transactions.length === 1 ? 'Transaction' : 'Transactions'}`}
        subtitle={
          <>
            <MapPin className="h-3 w-3 text-[#0A4B7F]" />
            <span>Sales by Payment Type</span>
            <span className="text-slate-300">•</span>
            <span className="font-bold text-[#073F78]">{selectedStationName}</span>
          </>
        }
      />

      {/* Payment Type Selection */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {paymentOptions.map((option) => {
          const Icon = option.icon;
          const active = paymentType === option.id;

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setPaymentType(option.id);
                setMessage('');
              }}
              className={`group flex min-h-[82px] items-center gap-3 rounded-xl border px-4 py-4 text-left transition-all duration-150 ${
                active
                  ? 'border-[#17D5D2] bg-[#E5F9F8] shadow-sm ring-1 ring-[#17D5D2]/25'
                  : 'border-[#DCE7F0] bg-white hover:border-[#9CC7D3] hover:bg-[#F8FBFE]'
              }`}
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                active ? 'bg-[#0A4B7F] text-white' : 'bg-[#E5F9F8] text-[#0A4B7F] group-hover:bg-[#C9F5F2]'
              }`}>
                <Icon size={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-bold ${active ? 'text-[#073F78]' : 'text-slate-800'}`}>
                  {option.title}
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  {option.description}
                </span>
              </span>
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${active ? 'bg-[#17D5D2]' : 'bg-slate-200'}`} />
            </button>
          );
        })}
      </section>

      {/* Report Filters */}
      <section className="overflow-visible rounded-xl border border-[#DCE7F0] bg-white shadow-sm">
        <div className="flex items-center justify-between rounded-t-xl bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-5 py-3.5 text-white">
          <div>
            <h2 className="text-sm font-bold">REPORT FILTERS</h2>
            <p className="mt-0.5 text-xs text-white/70">
              Select the reporting period, station, and shift.
            </p>
          </div>
          <CalendarDays className="shrink-0 text-[#B8F4F2]" size={21} />
        </div>

        <div className="p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {/* Start Date */}
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600">
                Start Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#C9F5F2]"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600">
                End Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#C9F5F2]"
              />
            </div>

            {/* Station Name */}
            <div className="relative">
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <MapPin size={13} className="text-[#0A4B7F]" />
                Station Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={stationSearch}
                  onFocus={() => setStationDropdownOpen(true)}
                  onChange={(e) => {
                    setStationSearch(e.target.value);
                    setStationDropdownOpen(true);
                    setStation('all');
                  }}
                  placeholder={stationsLoading ? 'Loading stations...' : 'Search or select station...'}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-10 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#C9F5F2]"
                />
                <button
                  type="button"
                  onClick={() => setStationDropdownOpen(!stationDropdownOpen)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-[#0A4B7F]"
                  aria-label="Toggle station list"
                >
                  <ChevronDown className={`h-4 w-4 transition-transform ${stationDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {stationDropdownOpen && (
                <div className="absolute z-50 mt-2 max-h-72 w-full overflow-y-auto rounded-lg border border-[#DCE7F0] bg-white py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setStation('all');
                      setStationSearch('');
                      setStationDropdownOpen(false);
                    }}
                    className={`w-full px-4 py-2.5 text-left text-sm transition hover:bg-[#E5F9F8] hover:text-[#073F78] ${
                      station === 'all' ? 'bg-[#E5F9F8] font-semibold text-[#073F78]' : 'text-slate-700'
                    }`}
                  >
                    All Stations
                  </button>

                  {stationsLoading && (
                    <div className="px-4 py-3 text-sm text-slate-500">Loading stations...</div>
                  )}

                  {!stationsLoading && stationsError && (
                    <div className="px-4 py-3 text-sm text-rose-600">{stationsError}</div>
                  )}

                  {!stationsLoading && !stationsError && filteredStations.length === 0 && (
                    <div className="px-4 py-3 text-sm text-slate-500">No matching stations found.</div>
                  )}

                  {!stationsLoading && !stationsError && filteredStations.map((item) => (
                    <button
                      key={item.StoreID}
                      type="button"
                      onClick={() => {
                        setStation(String(item.StoreID));
                        setStationSearch(item.StoreName);
                        setStationDropdownOpen(false);
                      }}
                      className={`w-full px-4 py-2.5 text-left text-sm transition hover:bg-[#E5F9F8] hover:text-[#073F78] ${
                        station === String(item.StoreID)
                          ? 'bg-[#E5F9F8] font-semibold text-[#073F78]'
                          : 'text-slate-700'
                      }`}
                    >
                      {item.StoreName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Shift */}
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600">
                Shift
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#C9F5F2]"
              >
                <option value="all">All Shifts</option>
                <option value="1">1st Shift</option>
                <option value="2">2nd Shift</option>
                <option value="3">3rd Shift</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-[#E5EDF5] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="rounded-md bg-[#E5F9F8] px-2.5 py-1.5 font-semibold uppercase tracking-wide text-[#073F78]">
                {paymentType}
              </span>
              <span>Payment type selected</span>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0A4B7F] transition hover:border-[#9CC7D3] hover:bg-[#F4F8FC]"
              >
                <RotateCcw size={16} />
                Reset Filters
              </button>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={reportLoading}
                className="flex items-center justify-center gap-2 rounded-lg bg-[#052F60] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#073F78] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Search size={17} />
                {reportLoading ? 'Generating...' : 'Generate Report'}
              </button>
            </div>
          </div>

          {message && (
            <div className="mt-4 rounded-lg border border-[#B8EAE7] bg-[#EAFBFA] px-4 py-3 text-sm text-[#073F78]">
              {message}
            </div>
          )}
        </div>
      </section>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-[#DCE7F0] bg-white p-4 shadow-sm md:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F9F8] text-[#0A4B7F]">
              <Receipt size={19} />
            </span>
            <span className="text-sm font-semibold text-slate-500">Total Transactions</span>
          </div>
          <div className="mt-4 text-2xl font-bold tracking-tight text-[#073F78] tabular-nums">
            {transactions.length.toLocaleString('en-PH')}
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE7F0] bg-white p-4 shadow-sm md:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F9F8] text-[#0A4B7F]">
              <Fuel size={19} />
            </span>
            <span className="text-sm font-semibold text-slate-500">Total Quantity</span>
          </div>
          <div className="mt-4 text-2xl font-bold tracking-tight text-[#073F78] tabular-nums">
            {formatNumber(totalQuantity, 3)} <span className="text-base font-semibold text-slate-500">{transactions[0]?.Unit || 'L'}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE7F0] bg-white p-4 shadow-sm md:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F9F8] text-[#0A4B7F]">
              <Banknote size={19} />
            </span>
            <span className="text-sm font-semibold text-slate-500">Gross Amount</span>
          </div>
          <div className="mt-4 text-2xl font-bold tracking-tight text-[#052F60] tabular-nums">
            ₱{formatNumber(totalGrossAmount)}
          </div>
        </div>
      </section>

      {/* Results Table */}
      <section className="overflow-hidden rounded-xl border border-[#DCE7F0] bg-white shadow-sm">
        <div className="flex flex-col gap-3 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold">
              {paymentType.charAt(0).toUpperCase() + paymentType.slice(1)} Transaction Results
            </h2>
            <p className="mt-1 text-xs text-white/70">
              {transactions.length.toLocaleString('en-PH')} records found
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={transactions.length === 0 || reportLoading}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-white px-4 py-2.5 text-sm font-bold text-[#052F60] transition hover:bg-[#E5F9F8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} />
            Export Excel
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="bg-[#EAF2F9] text-[11px] uppercase tracking-wide text-[#355675]">
              <tr>
                {currentColumns.map((heading) => (
                  <th key={heading} className="whitespace-nowrap border-b border-[#DCE7F0] px-4 py-3.5 font-bold">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EDF5]">
              {transactions.length > 0 ? (
                transactions.map((row, index) => (
                  <tr
                    key={`${row['Transaction ID'] || row['Batch #']}-${row.StationID}-${row.Item}-${index}`}
                    className="text-slate-700 transition-colors hover:bg-[#F8FBFE]"
                  >
                    {currentColumns.map((column) => {
                      const value = getCellValue(row, column);
                      const isNumeric = numericColumns.includes(column);

                      return (
                        <td
                          key={column}
                          className={`whitespace-nowrap px-4 py-3 text-[13px] ${
                            isNumeric ? 'text-right font-medium tabular-nums' : ''
                          } ${column === 'Gross Amount' ? 'font-semibold text-[#073F78]' : ''}`}
                        >
                          {column === 'Business Date'
                            ? formatBusinessDate(String(value))
                            : isNumeric && value !== ''
                              ? formatNumber(Number(value), column === 'Quantity' ? 3 : 2)
                              : String(value)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={currentColumns.length} className="px-4 py-16 text-center text-slate-400">
                    {reportLoading ? (
                      <>
                        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#B8EAE7] border-t-[#0A4B7F]" />
                        <p className="font-semibold text-slate-600">Generating report...</p>
                        <p className="mt-1 text-xs">Please wait while the transactions are retrieved.</p>
                      </>
                    ) : (
                      <>
                        <Receipt size={34} className="mx-auto mb-3 text-[#91AFC4] opacity-70" />
                        <p className="font-semibold text-slate-600">No transactions to display</p>
                        <p className="mt-1 text-xs">Select your filters and generate a report.</p>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-end gap-8 border-t border-[#DCE7F0] bg-[#EEF6FC] px-5 py-4 text-sm">
          <span className="font-bold tracking-wide text-[#355675]">TOTAL GROSS AMOUNT</span>
          <span className="text-base font-bold text-[#052F60] tabular-nums">₱{formatNumber(totalGrossAmount)}</span>
        </div>
      </section>
    </div>
  );
}
