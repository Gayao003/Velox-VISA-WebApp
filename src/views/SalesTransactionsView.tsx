
import { useState } from 'react';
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
} from 'lucide-react';

type PaymentType = 'cash' | 'cashless' | 'credit';

export function SalesTransactionsView() {
  const [paymentType, setPaymentType] = useState<PaymentType>('cash');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [station, setStation] = useState('all');
  const [message, setMessage] = useState('');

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

  const handleGenerate = () => {
    if (!startDate || !endDate) {
      setMessage('Please select both Start Date and End Date.');
      return;
    }

    if (startDate > endDate) {
      setMessage('Start Date cannot be later than End Date.');
      return;
    }

    setMessage('Page layout is ready. Database connection will be added in the next step.');
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setStation('all');
    setMessage('');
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
                className="w-full appearance-none rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100"
              >
                <option value="all">All Stations</option>
              </select>
            </div>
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
              className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700"
            >
              <Search size={17} />
              Generate Report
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
          <div className="mt-3 text-2xl font-bold text-slate-900">0</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Fuel size={17} />
            Total Quantity
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            0.000 L
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Banknote size={17} />
            Gross Amount
          </div>
          <div className="mt-3 text-2xl font-bold text-green-600">
            ₱0.00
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
              0 records found
            </p>
          </div>

          <button
            type="button"
            disabled
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-400 disabled:cursor-not-allowed"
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

            <tbody>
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
            </tbody>
          </table>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-4 text-sm font-semibold">
          <span className="mr-10 text-slate-700">TOTAL</span>
          <span className="text-green-600">₱0.00</span>
        </div>
      </div>
    </div>
  );
}
