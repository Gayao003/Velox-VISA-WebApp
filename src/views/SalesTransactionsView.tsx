import { useEffect, useMemo, useState } from 'react';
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
  Loader2,
} from 'lucide-react';
import {
  mssqlService,
  MssqlStation,
  MssqlCashTransactionRow,
} from '../services/mssqlService';

type PaymentType = 'cash' | 'cashless' | 'credit';

interface NormalizedTransaction {
  batch: string;
  businessDate: string;
  station: string;
  shift: string;
  item: string;
  quantity: number;
  unit: string;
  rate: number;
  grossAmount: number;
}

function pickField(
  row: MssqlCashTransactionRow,
  candidates: string[]
): unknown {
  const entries = Object.entries(row);
  for (const key of candidates) {
    if (key in row && row[key] !== null && row[key] !== undefined) {
      return row[key];
    }
    const lower = key.toLowerCase();
    const match = entries.find(([k]) => k.toLowerCase() === lower);
    if (match && match[1] !== null && match[1] !== undefined) {
      return match[1];
    }
  }
  return undefined;
}

function toNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const parsed = Number(val.replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function formatBusinessDate(val: unknown): string {
  if (!val) return '-';
  const str = String(val);
  // Trim ISO timestamps like 2026-11-01T00:00:00.000Z down to YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return str.slice(0, 10);
  }
  return str;
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function normalizeRow(row: MssqlCashTransactionRow): NormalizedTransaction {
  const batch = String(
    pickField(row, ['BatchNo', 'BatchNumber', 'Batch', 'BatchID', 'batch']) ?? '-'
  );
  const businessDate = formatBusinessDate(
    pickField(row, ['BusinessDate', 'Date', 'TranDate', 'TransactionDate', 'business_date'])
  );
  const station = String(
    pickField(row, ['StationName', 'StoreName', 'Station', 'Store', 'station']) ?? '-'
  );
  const shift = String(
    pickField(row, ['Shift', 'ShiftName', 'ShiftNo', 'ShiftID', 'shift']) ?? '-'
  );
  const item = String(
    pickField(row, ['ItemName', 'Item', 'Product', 'ProductName', 'FuelGrade', 'Grade', 'item']) ?? '-'
  );
  const quantity = toNumber(
    pickField(row, ['Quantity', 'Qty', 'Volume', 'Liters', 'Litres', 'quantity'])
  );
  const unit = String(
    pickField(row, ['Unit', 'UOM', 'UnitOfMeasure', 'unit']) ?? 'L'
  );
  const rate = toNumber(
    pickField(row, ['Rate', 'UnitPrice', 'Price', 'SellingPrice', 'rate'])
  );
  const grossAmount = toNumber(
    pickField(row, ['GrossAmount', 'Amount', 'TotalAmount', 'NetAmount', 'SalesAmount', 'gross_amount'])
  );

  return {
    batch,
    businessDate,
    station,
    shift,
    item,
    quantity,
    unit,
    rate,
    grossAmount,
  };
}

export function SalesTransactionsView() {
  const [paymentType, setPaymentType] = useState<PaymentType>('cash');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [station, setStation] = useState('all');
  const [stations, setStations] = useState<MssqlStation[]>([]);
  const [stationsLoading, setStationsLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [rows, setRows] = useState<NormalizedTransaction[]>([]);

  useEffect(() => {
    let cancelled = false;
    setStationsLoading(true);

    mssqlService
      .getStations()
      .then((list) => {
        if (!cancelled) {
          setStations(list);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const text =
            err instanceof Error ? err.message : 'Unable to load stations from MSSQL API.';
          setMessage({ type: 'error', text });
        }
      })
      .finally(() => {
        if (!cancelled) setStationsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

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

  const summary = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.totalQuantity += r.quantity;
        acc.grossAmount += r.grossAmount;
        return acc;
      },
      { totalQuantity: 0, grossAmount: 0 }
    );
  }, [rows]);

  const handleGenerate = async () => {
    if (!startDate || !endDate) {
      setMessage({ type: 'error', text: 'Please select both Start Date and End Date.' });
      return;
    }

    if (startDate > endDate) {
      setMessage({ type: 'error', text: 'Start Date cannot be later than End Date.' });
      return;
    }

    if (paymentType !== 'cash') {
      setRows([]);
      setMessage({
        type: 'info',
        text: `The ${paymentType} endpoint is not yet configured in mssql-api/server.cjs. Only Cash transactions are currently wired.`,
      });
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const storeID = station === 'all' ? null : Number(station);
      const rawRows = await mssqlService.getCashTransactions({
        startDate,
        endDate,
        storeID,
      });
      const normalized = rawRows.map(normalizeRow);
      setRows(normalized);

      if (normalized.length === 0) {
        setMessage({
          type: 'info',
          text: 'No cash transactions found for the selected filters.',
        });
      }
    } catch (err: unknown) {
      setRows([]);
      const text =
        err instanceof Error ? err.message : 'Unable to generate cash transactions report.';
      setMessage({ type: 'error', text });
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setStation('all');
    setRows([]);
    setMessage(null);
  };

  const handleExportCsv = () => {
    if (rows.length === 0) return;

    const headers = [
      'Batch #',
      'Business Date',
      'Station',
      'Shift',
      'Item',
      'Quantity',
      'Unit',
      'Rate',
      'Gross Amount',
    ];

    const escapeCsv = (v: string | number) => {
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.batch,
          r.businessDate,
          r.station,
          r.shift,
          r.item,
          r.quantity.toFixed(3),
          r.unit,
          r.rate.toFixed(2),
          r.grossAmount.toFixed(2),
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-transactions-${paymentType}-${startDate}-to-${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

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
          View and monitor station sales transactions by payment type (read-only from VeloxHQ MSSQL).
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
                setMessage(null);
              }}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                active
                  ? 'border-green-500 bg-green-50 ring-1 ring-green-500'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div
                className={`rounded-lg p-2 ${
                  active
                    ? 'bg-green-100 text-green-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon size={22} />
              </div>

              <div>
                <div
                  className={`font-semibold ${
                    active ? 'text-green-800' : 'text-slate-800'
                  }`}
                >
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
            <h2 className="font-semibold text-slate-900">Report Filters</h2>
            <p className="mt-1 text-sm text-slate-500">
              Select your reporting period and station.
            </p>
          </div>
          <CalendarDays className="text-slate-400" size={21} />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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

          {/* Station */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Station Name
            </label>
            <div className="relative">
              <MapPin
                size={17}
                className="absolute left-3 top-3 text-slate-400"
              />
              <select
                value={station}
                onChange={(e) => setStation(e.target.value)}
                disabled={stationsLoading}
                className="w-full appearance-none rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100 disabled:bg-slate-100"
              >
                <option value="all">
                  {stationsLoading ? 'Loading stations...' : 'All Stations'}
                </option>
                {stations.map((s) => (
                  <option key={s.StoreID} value={String(s.StoreID)}>
                    {s.StationName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-500">
            Payment type:{' '}
            <strong className="uppercase text-slate-700">{paymentType}</strong>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Search size={17} />
              )}
              {isLoading ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`mt-4 rounded-lg border p-3 text-sm ${
              message.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-blue-200 bg-blue-50 text-blue-700'
            }`}
          >
            {message.text}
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
            {rows.length.toLocaleString('en-PH')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Fuel size={17} />
            Total Quantity
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {summary.totalQuantity.toLocaleString('en-PH', {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            })}{' '}
            L
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Banknote size={17} />
            Gross Amount
          </div>
          <div className="mt-3 text-2xl font-bold text-green-600">
            {formatPeso(summary.grossAmount)}
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              {paymentType.charAt(0).toUpperCase() + paymentType.slice(1)}{' '}
              Transaction Results
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {rows.length} {rows.length === 1 ? 'record' : 'records'} found
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-white"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {[
                  'Batch #',
                  'Business Date',
                  'Station',
                  'Shift',
                  'Item',
                  'Quantity',
                  'Unit',
                  'Rate',
                  'Gross Amount',
                ].map((heading) => (
                  <th key={heading} className="px-4 py-4 font-semibold">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-16 text-center text-slate-400"
                  >
                    <Receipt size={34} className="mx-auto mb-3 opacity-40" />
                    <p className="font-medium text-slate-600">
                      No transactions to display
                    </p>
                    <p className="mt-1 text-xs">
                      Select your filters and generate a report.
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={`${r.batch}-${r.businessDate}-${idx}`} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {r.batch}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.businessDate}</td>
                    <td className="px-4 py-3 text-slate-700">{r.station}</td>
                    <td className="px-4 py-3 text-slate-700">{r.shift}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.item}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {r.quantity.toLocaleString('en-PH', {
                        minimumFractionDigits: 3,
                        maximumFractionDigits: 3,
                      })}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.unit}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {formatPeso(r.rate)}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-slate-900">
                      {formatPeso(r.grossAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-4 text-sm font-semibold">
          <span className="mr-10 text-slate-700">TOTAL</span>
          <span className="text-green-600">
            {formatPeso(summary.grossAmount)}
          </span>
        </div>
      </div>
    </div>
  );
}
