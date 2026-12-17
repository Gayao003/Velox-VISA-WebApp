import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Download,
  Fuel,
  Gauge,
  Receipt,
  RotateCcw,
  Search,
  
} from 'lucide-react';
import { getMssqlApiUrl, getMssqlAuthHeaders } from '../services/mssqlService';

type Station = {
  StoreID: number;
  StoreName: string;
  StoreCode: string;
};

type MeterReadingRecord = {
  [key: string]: string | number | boolean | null | undefined;
  DayNumber?: number | string | null;
  BatchNumber?: number | string | null;
  ShiftID?: string | null;
  Cashier?: string | null;
  OpeningTime?: string | null;
  ClosingTime?: string | null;
  'DSR Nozzle #'?: number | string | null;
  'Fuel Item'?: string | null;
  UnitPrice?: number | string | null;
  'Dispensed Total'?: number | string | null;
  'Sales Total'?: number | string | null;
  'Calc Fuel Sales'?: number | string | null;
  'Sales Variance'?: number | string | null;
  'Beginning Reading'?: number | string | null;
  'Ending Reading'?: number | string | null;
  'Calc Dispensed Total'?: number | string | null;
  'Vol Variance'?: number | string | null;
  StartAReading?: number | string | null;
  EndAReading?: number | string | null;
  'Radar Amount'?: number | string | null;
  'Price Changed Flag'?: string | null;
  TxnDate?: string | null;
  StationName?: string | null;
  StoreCode?: string | null;
};

const meterReadingColumns = [
  'TxnDate',
  'Station',
  'DayNumber',
  'BatchNumber',
  'ShiftID',
  'Cashier',
  'OpeningTime',
  'ClosingTime',
  'DSR Nozzle #',
  'Fuel Item',
  'UnitPrice',
  'Dispensed Total',
  'Sales Total',
  'Calc Fuel Sales',
  'Sales Variance',
  'Beginning Reading',
  'Ending Reading',
  'Calc Dispensed Total',
  'Vol Variance',
  'StartAReading',
  'EndAReading',
  'Radar Amount',
  'Price Changed Flag',
];

const numericColumns = new Set([
  'DayNumber',
  'BatchNumber',
  'DSR Nozzle #',
  'UnitPrice',
  'Dispensed Total',
  'Sales Total',
  'Calc Fuel Sales',
  'Sales Variance',
  'Beginning Reading',
  'Ending Reading',
  'Calc Dispensed Total',
  'Vol Variance',
  'StartAReading',
  'EndAReading',
  'Radar Amount',
]);

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString('en-PH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  const datePart = String(value).slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[2]}/${match[3]}/${match[1]}` : String(value);
}

function getColumnValue(row: MeterReadingRecord, column: string): unknown {
  if (column === 'Station') return row.StationName || row.StoreCode || '';
  return row[column] ?? '';
}

function getDecimalPlaces(column: string): number {
  if (column === 'DayNumber' || column === 'BatchNumber' || column === 'DSR Nozzle #') return 0;
  if (column === 'Dispensed Total' || column === 'Calc Dispensed Total' || column === 'Vol Variance' || column === 'Sales Variance') return 3;
  return 2;
}

export function MeterReadingView() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [station, setStation] = useState('all');
  const [stationSearch, setStationSearch] = useState('');
  const [stationDropdownOpen, setStationDropdownOpen] = useState(false);
  const [shift, setShift] = useState('all');
  const [stations, setStations] = useState<Station[]>([]);
  const [stationsLoading, setStationsLoading] = useState(true);
  const [stationsError, setStationsError] = useState('');
  const [records, setRecords] = useState<MeterReadingRecord[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [message, setMessage] = useState('');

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
        setStationsError(error instanceof Error ? error.message : 'Unable to load stations.');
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


  const totalDispensed = useMemo(
    () => records.reduce((sum, row) => sum + toNumber(row['Dispensed Total']), 0),
    [records],
  );

  const totalSales = useMemo(
    () => records.reduce((sum, row) => sum + toNumber(row['Sales Total']), 0),
    [records],
  );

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
      setRecords([]);

      const response = await fetch(`${getMssqlApiUrl()}/api/meter-reading`, {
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
        throw new Error(result.message || 'Failed to generate meter reading report.');
      }

      setRecords(Array.isArray(result.data) ? result.data : []);
      setMessage(
        result.count > 0
          ? `Successfully retrieved ${result.count} meter reading records.`
          : 'No meter reading records found for the selected filters.',
      );
    } catch (error) {
      console.error('Generate meter reading report failed:', error);
      setMessage(error instanceof Error ? error.message : 'Unable to generate the meter reading report.');
    } finally {
      setReportLoading(false);
    }
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setStation('all');
    setStationSearch('');
    setStationDropdownOpen(false);
    setShift('all');
    setRecords([]);
    setMessage('');
  };

  const handleExportExcel = () => {
    if (records.length === 0) {
      setMessage('There are no meter reading records to export.');
      return;
    }

    const rows = records.map((row) => {
      const exportRow: Record<string, string | number | boolean> = {};

      meterReadingColumns.forEach((column) => {
        const value = getColumnValue(row, column);

        if (column === 'TxnDate') {
          exportRow[column] = formatDate(value);
        } else if (numericColumns.has(column) && value !== '') {
          exportRow[column] = toNumber(value);
        } else if (value === null || value === undefined) {
          exportRow[column] = '';
        } else {
          exportRow[column] = value as string | number | boolean;
        }
      });

      return exportRow;
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = meterReadingColumns.map((column) => ({
      wch: Math.max(column.length + 4, 14),
    }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Meter Reading');

    const stationLabel = station === 'all'
      ? 'All-Stations'
      : stations.find((item) => String(item.StoreID) === station)?.StoreName || 'Station';
    const safeStationLabel = stationLabel.replace(/[^a-z0-9-_]/gi, '-');
    const fileName = `Meter-Reading_${startDate}_to_${endDate}_${safeStationLabel}.xlsx`;

    XLSX.writeFile(workbook, fileName);
  };

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-5 md:p-7">
      <div>
        <div className="mb-2 text-sm text-slate-500">Reports / Meter Reading</div>
        <h1 className="text-2xl font-bold text-slate-900">Meter Reading</h1>
        <p className="mt-1 text-sm text-slate-500">
          View pump meter readings, dispensed volume, sales, and variances by station and shift.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Report Filters</h2>
            <p className="mt-1 text-sm text-slate-500">Select your reporting period, station, and shift.</p>
          </div>
          <CalendarDays className="text-slate-400" size={21} />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
            />
          </div>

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
                placeholder={
                    stationsLoading
                    ? 'Loading stations...'
                    : 'Search or select station...'
                }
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
                    station === 'all'
                        ? 'bg-green-50 font-medium text-green-700'
                        : 'text-slate-700'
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

                {!stationsLoading &&
                    !stationsError &&
                    filteredStations.map((item) => (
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

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Shift</label>
            <select
              value={shift}
              onChange={(event) => setShift(event.target.value)}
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
            Shift: <strong className="text-slate-700">{shift === 'all' ? 'All Shifts' : `${shift}${shift === '1' ? 'st' : shift === '2' ? 'nd' : 'rd'} Shift`}</strong>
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
              disabled={reportLoading || stationsLoading}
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <ClipboardList size={17} />
            Total Records
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {records.length.toLocaleString('en-PH')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Fuel size={17} />
            Total Dispensed
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatNumber(totalDispensed, 3)} L
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Receipt size={17} />
            Sales Total
          </div>
          <div className="mt-3 text-2xl font-bold text-green-600">
            ₱{formatNumber(totalSales)}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Meter Reading Results</h2>
            <p className="mt-1 text-xs text-slate-500">{records.length.toLocaleString('en-PH')} records found</p>
          </div>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={records.length === 0 || reportLoading}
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
                {meterReadingColumns.map((column) => (
                  <th key={column} className="whitespace-nowrap px-4 py-4 font-semibold">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length > 0 ? (
                records.map((row, index) => (
                  <tr
                    key={`${row.BatchNumber ?? 'batch'}-${row.ShiftID ?? 'shift'}-${row['DSR Nozzle #'] ?? 'nozzle'}-${row['Fuel Item'] ?? 'fuel'}-${index}`}
                    className="hover:bg-slate-50"
                  >
                    {meterReadingColumns.map((column) => {
                      const value = getColumnValue(row, column);
                      const isNumeric = numericColumns.has(column);
                      const hasNumericValue = value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));

                      return (
                        <td
                          key={column}
                          className={`whitespace-nowrap px-4 py-3 ${isNumeric ? 'text-right tabular-nums' : ''}`}
                        >
                          {column === 'TxnDate'
                            ? formatDate(value)
                            : isNumeric && hasNumericValue
                              ? formatNumber(Number(value), getDecimalPlaces(column))
                              : value === '' || value === null || value === undefined
                                ? '—'
                                : String(value)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={meterReadingColumns.length} className="px-4 py-16 text-center text-slate-400">
                    {reportLoading ? (
                      <>
                        <p className="font-medium text-slate-600">Generating report...</p>
                        <p className="mt-1 text-xs">Please wait while meter readings are retrieved.</p>
                      </>
                    ) : (
                      <>
                        <Gauge size={34} className="mx-auto mb-3 opacity-40" />
                        <p className="font-medium text-slate-600">No meter readings to display</p>
                        <p className="mt-1 text-xs">Select your filters and generate a report.</p>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
