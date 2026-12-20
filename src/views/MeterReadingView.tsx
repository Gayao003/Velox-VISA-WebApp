import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { PageHeader } from '../components/PageShell';
import { getMssqlApiUrl, getMssqlAuthHeaders } from '../services/mssqlService';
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
    String(item.StoreCode).toLowerCase().includes(search)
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

  const selectedStationName = station === 'all'
    ? 'All Stations'
    : stations.find((item) => String(item.StoreID) === station)?.StoreName || 'Selected Station';

  return (
    <div className="min-h-full w-full space-y-4 bg-[#F4F8FC] px-2 py-3 font-sans text-[#173044] animate-in fade-in duration-200 sm:px-3 sm:py-4">
      <PageHeader
        breadcrumb="Meter Reading"
        title="Meter Reading Registry"
        countLabel={`${records.length.toLocaleString('en-PH')} ${records.length === 1 ? 'Record' : 'Records'}`}
        subtitle={
          <>
            <Gauge className="h-3 w-3 text-[#0A4B7F]" />
            <span>Pump Meter &amp; Fuel Dispensing Records</span>
            <span className="text-slate-300">•</span>
            <span className="font-bold text-[#073F78]">{selectedStationName}</span>
          </>
        }
        actions={
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={records.length === 0 || reportLoading}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#C9DDED] bg-white px-3 text-xs font-bold text-[#0A4B7F] transition hover:bg-[#EEF6FC] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            <span>Export Excel</span>
          </button>
        }
      />

      {/* REPORT FILTERS */}
      <section className="overflow-visible rounded-xl border border-[#DCE6F0] bg-white shadow-sm shadow-slate-900/[0.025]">
        <div className="flex items-center justify-between rounded-t-xl bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-5 py-3.5 text-white">
          <div>
            <h2 className="text-sm font-bold">REPORT FILTERS</h2>
            <p className="mt-0.5 text-xs text-white/70">
              Select the reporting period, station, and shift.
            </p>
          </div>
          <CalendarDays className="shrink-0 text-[#B8F4F2]" size={21} />
        </div>

        <div className="p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="h-9 w-full rounded-lg border border-[#D5E3EF] bg-white px-3 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="h-9 w-full rounded-lg border border-[#D5E3EF] bg-white px-3 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/20"
              />
            </div>

            <div className="relative">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Station Name</label>
              <div className="relative">
                <input
                  type="text"
                  value={stationSearch}
                  onFocus={() => setStationDropdownOpen(true)}
                  onChange={(event) => {
                    setStationSearch(event.target.value);
                    setStationDropdownOpen(true);
                    setStation('all');
                  }}
                  placeholder={stationsLoading ? 'Loading stations...' : 'Search or select station...'}
                  className="h-9 w-full rounded-lg border border-[#D5E3EF] bg-white px-3 pr-9 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/20"
                />
                <button
                  type="button"
                  onClick={() => setStationDropdownOpen(!stationDropdownOpen)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#0A4B7F] transition hover:text-[#073F78]"
                  aria-label="Toggle station list"
                >
                  <ChevronDown className={`h-4 w-4 transition-transform ${stationDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {stationDropdownOpen && (
                <div className="absolute z-50 mt-1.5 max-h-72 w-full overflow-y-auto rounded-lg border border-[#D5E3EF] bg-white py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setStation('all');
                      setStationSearch('');
                      setStationDropdownOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 text-left text-xs transition hover:bg-[#EAF3FA] hover:text-[#0A4B7F] ${
                      station === 'all' ? 'bg-[#EAF3FA] font-bold text-[#0A4B7F]' : 'text-slate-700'
                    }`}
                  >
                    All Stations
                  </button>

                  {stationsLoading && (
                    <div className="px-3 py-2.5 text-xs text-slate-500">Loading stations...</div>
                  )}
                  {!stationsLoading && stationsError && (
                    <div className="px-3 py-2.5 text-xs text-red-600">{stationsError}</div>
                  )}
                  {!stationsLoading && !stationsError && filteredStations.length === 0 && (
                    <div className="px-3 py-2.5 text-xs text-slate-500">No matching stations found.</div>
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
                      className={`w-full px-3 py-2.5 text-left text-xs transition hover:bg-[#EAF3FA] hover:text-[#0A4B7F] ${
                        station === String(item.StoreID)
                          ? 'bg-[#EAF3FA] font-bold text-[#0A4B7F]'
                          : 'text-slate-700'
                      }`}
                    >
                      {item.StoreName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Shift</label>
              <select
                value={shift}
                onChange={(event) => setShift(event.target.value)}
                className="h-9 w-full rounded-lg border border-[#D5E3EF] bg-white px-3 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0A4B7F] focus:ring-2 focus:ring-[#17D5D2]/20"
              >
                <option value="all">All Shifts</option>
                <option value="1">1st Shift</option>
                <option value="2">2nd Shift</option>
                <option value="3">3rd Shift</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-[#E5EDF5] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-[11px] font-medium text-slate-500">
              Shift:{' '}
              <strong className="text-[#073F78]">
                {shift === 'all' ? 'All Shifts' : `${shift}${shift === '1' ? 'st' : shift === '2' ? 'nd' : 'rd'} Shift`}
              </strong>
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-[#C9DDED] bg-white px-3 text-xs font-bold text-[#0A4B7F] transition hover:bg-[#EEF6FC] sm:flex-none"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={reportLoading || stationsLoading}
                className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-[#073F78] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#052F60] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                <Search className="h-3.5 w-3.5" />
                {reportLoading ? 'Generating...' : 'Generate Report'}
              </button>
            </div>
          </div>

          {message && (
            <div className="mt-3 rounded-lg border border-[#C9DDED] bg-[#EAF3FA] px-3 py-2.5 text-xs font-medium text-[#0A4B7F]">
              {message}
            </div>
          )}
        </div>
      </section>

      {/* SUMMARY WIDGETS */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: 'Total Records',
            value: records.length.toLocaleString('en-PH'),
            detail: 'Meter reading entries',
            icon: ClipboardList,
          },
          {
            label: 'Total Dispensed',
            value: `${formatNumber(totalDispensed, 3)} L`,
            detail: 'Total dispensed volume',
            icon: Fuel,
          },
          {
            label: 'Sales Total',
            value: `₱${formatNumber(totalSales)}`,
            detail: 'Recorded fuel sales',
            icon: Receipt,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-xl border border-[#DCE6F0] bg-white px-4 py-3.5 shadow-sm shadow-slate-900/[0.025]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.11em] text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-2 truncate text-[21px] font-extrabold leading-tight tracking-tight tabular-nums text-[#073F78]">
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

      {/* METER READING RESULTS */}
      <section className="overflow-hidden rounded-xl border border-[#DCE6F0] bg-white shadow-sm shadow-slate-900/[0.025]">
        <div className="flex flex-col gap-2 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 py-3 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-white">Meter Reading Results</h2>
            <p className="mt-0.5 text-[11px] font-medium text-white/70">
              {records.length.toLocaleString('en-PH')} records found
            </p>
          </div>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#B8F4F2]">
            {selectedStationName}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-xs">
            <thead className="bg-[#EAF3FA] text-[10px] uppercase tracking-wide text-[#0A4B7F]">
              <tr>
                {meterReadingColumns.map((column) => (
                  <th key={column} className="whitespace-nowrap px-3 py-3 font-extrabold">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EFF1]">
              {records.length > 0 ? (
                records.map((row, index) => (
                  <tr
                    key={`${row.BatchNumber ?? 'batch'}-${row.ShiftID ?? 'shift'}-${row['DSR Nozzle #'] ?? 'nozzle'}-${row['Fuel Item'] ?? 'fuel'}-${index}`}
                    className="transition-colors hover:bg-[#F1F7FC]"
                  >
                    {meterReadingColumns.map((column) => {
                      const value = getColumnValue(row, column);
                      const isNumeric = numericColumns.has(column);
                      const hasNumericValue = value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));

                      return (
                        <td
                          key={column}
                          className={`whitespace-nowrap px-3 py-2.5 text-[#314B63] ${isNumeric ? 'text-right tabular-nums' : ''}`}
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
                        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-[3px] border-[#CFE5F2] border-b-[#17D5D2]" />
                        <p className="font-semibold text-[#073F78]">Generating report...</p>
                        <p className="mt-1 text-[11px]">Please wait while meter readings are retrieved.</p>
                      </>
                    ) : (
                      <>
                        <Gauge className="mx-auto mb-3 h-8 w-8 text-[#0A4B7F]/45" />
                        <p className="font-semibold text-[#073F78]">No meter readings to display</p>
                        <p className="mt-1 text-[11px]">Select your filters and generate a report.</p>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

