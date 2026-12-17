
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
      item.StoreName.toLowerCase().includes(search) ||
      String(item.StoreCode).toLowerCase().includes(search) ||
      String(item.StoreID).includes(search)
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


  return (    
    <div className="min-h-screen space-y-6 bg-slate-50 p-5 md:p-7">

      {/* Page Header */}
      <div>
        <div className="mb-2 text-sm text-slate-500">
          Reports / Sales Transactions
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Sales Transactions
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          View and monitor station sales transactions by payment type.
        </p>
      </div>

      {/* Payment Type Selection */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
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
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                active
                  ? 'border-green-500 bg-green-50 ring-1 ring-green-500'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className={`rounded-lg p-2 ${
                active
                  ? 'bg-green-100 text-green-700'
                  : 'bg-slate-100 text-slate-600'
              }`}>
                <Icon size={22} />
              </div>

              <div>
                <div className={`font-semibold ${
                  active ? 'text-green-800' : 'text-slate-800'
                }`}>
                  {option.title}
                </div>
                <div className="text-xs text-slate-500">
                  {option.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Report Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Report Filters
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select your reporting period and station.
            </p>
          </div>
          <CalendarDays className="text-slate-400" size={21} />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">

          {/* Start Date */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
            />
          </div>

          {/* End Date */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
            />
          </div>

          {/* Station Name */}
          <div className="relative">
            <label className="mb-2 block text-sm font-medium text-slate-700">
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
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 pr-10 text-sm text-slate-700 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
              />

              <button
                type="button"
                onClick={() => setStationDropdownOpen(!stationDropdownOpen)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400"
                aria-label="Toggle station list"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    stationDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {stationDropdownOpen && (
              <div className="absolute z-50 mt-2 max-h-72 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setStation('all');
                    setStationSearch('');
                    setStationDropdownOpen(false);
                  }}
                  className={`w-full px-4 py-3 text-left text-sm transition hover:bg-green-50 hover:text-green-700 ${
                    station === 'all' ? 'bg-green-50 font-medium text-green-700' : 'text-slate-700'
                  }`}
                >
                  All Stations
                </button>

                {stationsLoading && (
                  <div className="px-4 py-3 text-sm text-slate-500">
                    Loading stations...
                  </div>
                )}

                {!stationsLoading && stationsError && (
                  <div className="px-4 py-3 text-sm text-red-600">
                    {stationsError}
                  </div>
                )}

                {!stationsLoading && !stationsError && filteredStations.length === 0 && (
                  <div className="px-4 py-3 text-sm text-slate-500">
                    No matching stations found.
                  </div>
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
                    className={`w-full px-4 py-3 text-left text-sm transition hover:bg-green-50 hover:text-green-700 ${
                      station === String(item.StoreID)
                        ? 'bg-green-50 font-medium text-green-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {item.StoreName}
                    <span className="ml-2 text-xs text-slate-400">
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Shift */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Shift
            </label>

            <select
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
            >
              <option value="all">All Shifts</option>
              <option value="1">1st Shift</option>
              <option value="2">2nd Shift</option>
              <option value="3">3rd Shift</option>
            </select>
          </div>

        </div>

        

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-500">
            Payment type: <strong className="uppercase text-slate-700">{paymentType}</strong>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={reportLoading}
              className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search size={17} />
              {reportLoading ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        </div>

        {message && (
          <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
            {message}
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Receipt size={17} />
            Total Transactions
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {transactions.length.toLocaleString('en-PH')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Fuel size={17} />
            Total Quantity
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatNumber(totalQuantity, 3)} {transactions[0]?.Unit || 'L'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Banknote size={17} />
            Gross Amount
          </div>
          <div className="mt-3 text-2xl font-bold text-green-600">
            ₱{formatNumber(totalGrossAmount)}
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              {paymentType.charAt(0).toUpperCase() + paymentType.slice(1)} Transaction Results
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {transactions.length.toLocaleString('en-PH')} records found
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={transactions.length === 0 || reportLoading}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={16} />
            Export Excel
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
              {currentColumns.map((heading) => (
                <th key={heading} className="px-4 py-4 font-semibold">
                  {heading}
                </th>
              ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {transactions.length > 0 ? (
                transactions.map((row, index) => (
                  <tr
                    key={`${row['Transaction ID'] || row['Batch #']}-${row.StationID}-${row.Item}-${index}`}
                    className="hover:bg-slate-50"
                  >
                    {currentColumns.map((column) => {
                      const value = getCellValue(row, column);

                      const isNumeric = numericColumns.includes(column);

                      return (
                        <td
                          key={column}
                          className={`whitespace-nowrap px-4 py-3 ${
                            isNumeric ? 'text-right tabular-nums' : ''
                          }`}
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
                        <p className="font-medium text-slate-600">Generating report...</p>
                        <p className="mt-1 text-xs">Please wait while the transactions are retrieved.</p>
                      </>
                    ) : (
                      <>
                        <Receipt size={34} className="mx-auto mb-3 opacity-40" />
                        <p className="font-medium text-slate-600">No transactions to display</p>
                        <p className="mt-1 text-xs">Select your filters and generate a report.</p>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-4 text-sm font-semibold">
          <span className="mr-10 text-slate-700">TOTAL</span>
          <span className="text-green-600">₱{formatNumber(totalGrossAmount)}</span>
        </div>
      </div>
    </div>
  );
}
