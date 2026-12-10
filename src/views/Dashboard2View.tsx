import React, { useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Landmark,
  Wallet,
  Truck,
  Receipt,
  Building2,
  ArrowUpRight,
  Home,
  ChevronRight,
  TrendingUp,
  Fuel,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useDataCache } from '../context/DataCacheContext';
import { VisaOutletContext } from '../core/layout/AppLayout';
import { formatStationOption } from '../data/visaMasterData';
import { formatCurrency } from '../lib/format';
import { Badge } from '../core/ui/badge';

const DONUT_COLORS = ['#0E4DA4', '#0EA5E9', '#00C49A', '#1E293B', '#6366F1', '#64748B'];

const sumDsrCashless = (r: {
  debit: number;
  credit: number;
  gcash: number;
  paymaya: number;
}) =>
  (Number(r.debit) || 0) +
  (Number(r.credit) || 0) +
  (Number(r.gcash) || 0) +
  (Number(r.paymaya) || 0);

export const Dashboard2View: React.FC = () => {
  const navigate = useNavigate();
  const { selectedStation } = useOutletContext<VisaOutletContext>();
  const {
    deposits: allDeposits,
    collections: allCollections,
    bankPickups: allBankPickups,
    vdsRecords: allVdsRecords,
    dsrCashReports: allDsrCashReports,
  } = useDataCache();
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const deposits = useMemo(
    () =>
      selectedStation === 'All Stations'
        ? allDeposits
        : allDeposits.filter((d) => d.stationId === selectedStation),
    [selectedStation, allDeposits]
  );
  const collections = useMemo(
    () =>
      selectedStation === 'All Stations'
        ? allCollections
        : allCollections.filter((c) => c.stationId === selectedStation),
    [selectedStation, allCollections]
  );
  const bankPickups = useMemo(
    () =>
      selectedStation === 'All Stations'
        ? allBankPickups
        : allBankPickups.filter((b) => b.stationId === selectedStation),
    [selectedStation, allBankPickups]
  );
  const vdsRecords = useMemo(
    () =>
      selectedStation === 'All Stations'
        ? allVdsRecords
        : allVdsRecords.filter((v) => v.stationId === selectedStation),
    [selectedStation, allVdsRecords]
  );
  const dsrCashReports = useMemo(
    () =>
      selectedStation === 'All Stations'
        ? allDsrCashReports
        : allDsrCashReports.filter((f) => f.stationId === selectedStation),
    [selectedStation, allDsrCashReports]
  );

  const stats = useMemo(() => {
    const totalDeposits = deposits.reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const totalCollections = collections.reduce((s, c) => s + (Number(c.amount) || 0), 0);

    const inTransitList = bankPickups.filter((p) => p.status === 'In-transit');
    const depositedList = bankPickups.filter((p) => p.status === 'Deposited');
    const pickupInTransit = inTransitList.reduce((s, p) => s + (Number(p.slipAmount) || 0), 0);
    const pickupDeposited = depositedList.reduce((s, p) => s + (Number(p.countedAmount) || 0), 0);
    const pickupSlipTotal = bankPickups.reduce((s, p) => s + (Number(p.slipAmount) || 0), 0);
    const pickupCountedTotal = bankPickups.reduce((s, p) => s + (Number(p.countedAmount) || 0), 0);

    const totalVds = vdsRecords.reduce((s, v) => s + (Number(v.amount) || 0), 0);
    const totalDsrCashOnHand = dsrCashReports.reduce((s, r) => s + (Number(r.cashOnHand) || 0), 0);
    const totalDsrCashToAccount = dsrCashReports.reduce(
      (s, r) => s + (Number(r.cashToBeAccounted) || 0),
      0
    );
    const totalDsrVariance = dsrCashReports.reduce((s, r) => s + (Number(r.variance) || 0), 0);
    const totalDsrCashless = dsrCashReports.reduce((s, r) => s + sumDsrCashless(r), 0);

    const stationSet = new Set<string>();
    deposits.forEach((d) => d.stationId && stationSet.add(d.stationId));
    collections.forEach((c) => c.stationId && stationSet.add(c.stationId));
    bankPickups.forEach((b) => b.stationId && stationSet.add(b.stationId));
    vdsRecords.forEach((v) => v.stationId && stationSet.add(v.stationId));
    dsrCashReports.forEach((f) => f.stationId && stationSet.add(f.stationId));

    return {
      totalDeposits,
      totalCollections,
      pickupInTransit,
      pickupDeposited,
      pickupInTransitCount: inTransitList.length,
      pickupDepositedCount: depositedList.length,
      pickupSlipTotal,
      pickupCountedTotal,
      totalVds,
      totalDsrCashOnHand,
      totalDsrCashToAccount,
      totalDsrVariance,
      totalDsrCashless,
      dsrCount: dsrCashReports.length,
      depositCount: deposits.length,
      collectionCount: collections.length,
      pickupCount: bankPickups.length,
      vdsCount: vdsRecords.length,
      activeStations: stationSet.size,
    };
  }, [deposits, collections, bankPickups, vdsRecords, dsrCashReports]);

  // Daily Trend across all 5 registries (last 7 active dates)
  const dailyTrend = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        dsr: number;
        deposits: number;
        pickups: number;
        vds: number;
        collections: number;
      }
    >();
    const ensure = (date: string) =>
      map.get(date) || { date, dsr: 0, deposits: 0, pickups: 0, vds: 0, collections: 0 };

    dsrCashReports.forEach((f) => {
      if (!f.date) return;
      const cur = ensure(f.date);
      cur.dsr += (Number(f.cashOnHand) || 0) + sumDsrCashless(f);
      map.set(f.date, cur);
    });
    deposits.forEach((d) => {
      if (!d.date) return;
      const cur = ensure(d.date);
      cur.deposits += Number(d.amount) || 0;
      map.set(d.date, cur);
    });
    bankPickups.forEach((b) => {
      if (!b.pickUpDate) return;
      const cur = ensure(b.pickUpDate);
      cur.pickups += Number(b.countedAmount || b.slipAmount) || 0;
      map.set(b.pickUpDate, cur);
    });
    vdsRecords.forEach((v) => {
      const dt = v.depositDate || v.date;
      if (!dt) return;
      const cur = ensure(dt);
      cur.vds += Number(v.amount) || 0;
      map.set(dt, cur);
    });
    collections.forEach((c) => {
      if (!c.date) return;
      const cur = ensure(c.date);
      cur.collections += Number(c.amount) || 0;
      map.set(c.date, cur);
    });

    const sorted = Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);
    const maxVal = Math.max(
      1,
      ...sorted.map((x) => Math.max(x.dsr, x.deposits, x.pickups, x.vds, x.collections))
    );
    return { items: sorted, maxVal };
  }, [dsrCashReports, deposits, bankPickups, vdsRecords, collections]);

  // Payment Type Donut Data (Collections)
  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    collections.forEach((c) => {
      const k = c.paymentType || 'Other';
      map.set(k, (map.get(k) || 0) + (Number(c.amount) || 0));
    });
    const total = Array.from(map.values()).reduce((s, v) => s + v, 0);
    const items = Array.from(map.entries())
      .map(([label, amount], idx) => ({
        label,
        amount,
        pct: total > 0 ? (amount / total) * 100 : 0,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      }))
      .sort((a, b) => b.amount - a.amount);
    return { items, total };
  }, [collections]);

  // DSR Cashless Channels & Reconciling Items Summary
  const dsrBreakdown = useMemo(() => {
    let debit = 0;
    let credit = 0;
    let gcash = 0;
    let paymaya = 0;
    let reconcilingTotal = 0;
    let reconcilingCount = 0;

    dsrCashReports.forEach((r) => {
      debit += Number(r.debit) || 0;
      credit += Number(r.credit) || 0;
      gcash += Number(r.gcash) || 0;
      paymaya += Number(r.paymaya) || 0;
      const items = r.reconcilingItems || [];
      reconcilingCount += items.length;
      reconcilingTotal += items.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    });

    const channels = [
      { label: 'GCash', amount: gcash, color: 'bg-sky-500' },
      { label: 'PayMaya', amount: paymaya, color: 'bg-emerald-500' },
      { label: 'Credit Card', amount: credit, color: 'bg-[#0E4DA4]' },
      { label: 'Debit Card', amount: debit, color: 'bg-indigo-500' },
    ].sort((a, b) => b.amount - a.amount);

    const maxChan = Math.max(1, ...channels.map((c) => c.amount));
    return {
      channels: channels.map((c) => ({ ...c, widthPct: (c.amount / maxChan) * 100 })),
      totalCashless: debit + credit + gcash + paymaya,
      reconcilingTotal,
      reconcilingCount,
    };
  }, [dsrCashReports]);

  // Deposit & VDS Reconciliation Breakdown
  const reconciliationStats = useMemo(() => {
    const typeMap = new Map<string, number>();
    deposits.forEach((d) => {
      const k = d.depositType || 'Cash';
      typeMap.set(k, (typeMap.get(k) || 0) + (Number(d.amount) || 0));
    });
    const depositTypes = Array.from(typeMap.entries())
      .map(([type, amount]) => ({ type, amount }))
      .sort((a, b) => b.amount - a.amount);

    const pickupVariance = stats.pickupCountedTotal - stats.pickupSlipTotal;
    const vdsVsDepositDiff = stats.totalVds - stats.totalDeposits;
    const vdsCoveragePct =
      stats.totalDeposits > 0 ? Math.min(100, (stats.totalVds / stats.totalDeposits) * 100) : 0;

    return {
      depositTypes,
      pickupVariance,
      vdsVsDepositDiff,
      vdsCoveragePct,
    };
  }, [deposits, stats]);

  // Purpose Breakdown
  const purposeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    collections.forEach((c) => {
      const k = c.purpose || 'Others';
      map.set(k, (map.get(k) || 0) + (Number(c.amount) || 0));
    });
    const maxAmt = Math.max(1, ...Array.from(map.values()));
    return Array.from(map.entries())
      .map(([label, amount]) => ({ label, amount, widthPct: (amount / maxAmt) * 100 }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [collections]);

  // Active Stations across all 5 registries
  const topStations = useMemo(() => {
    const map = new Map<
      string,
      {
        station: string;
        deposits: number;
        collections: number;
        pickups: number;
        vds: number;
        dsrCash: number;
        dsrCashless: number;
      }
    >();
    const ensure = (st: string) =>
      map.get(st) || {
        station: st,
        deposits: 0,
        collections: 0,
        pickups: 0,
        vds: 0,
        dsrCash: 0,
        dsrCashless: 0,
      };

    deposits.forEach((d) => {
      if (!d.stationId) return;
      const cur = ensure(d.stationId);
      cur.deposits += Number(d.amount) || 0;
      map.set(d.stationId, cur);
    });
    collections.forEach((c) => {
      if (!c.stationId) return;
      const cur = ensure(c.stationId);
      cur.collections += Number(c.amount) || 0;
      map.set(c.stationId, cur);
    });
    bankPickups.forEach((b) => {
      if (!b.stationId) return;
      const cur = ensure(b.stationId);
      cur.pickups += Number(b.countedAmount || b.slipAmount) || 0;
      map.set(b.stationId, cur);
    });
    vdsRecords.forEach((v) => {
      if (!v.stationId) return;
      const cur = ensure(v.stationId);
      cur.vds += Number(v.amount) || 0;
      map.set(v.stationId, cur);
    });
    dsrCashReports.forEach((f) => {
      if (!f.stationId) return;
      const cur = ensure(f.stationId);
      cur.dsrCash += Number(f.cashOnHand) || 0;
      cur.dsrCashless += sumDsrCashless(f);
      map.set(f.stationId, cur);
    });

    return Array.from(map.values())
      .sort((a, b) => b.dsrCash + b.deposits - (a.dsrCash + a.deposits))
      .slice(0, 5);
  }, [deposits, collections, bankPickups, vdsRecords, dsrCashReports]);

  // SVG Donut segments
  const donutSegments = useMemo(() => {
    const r = 54;
    const circumference = 2 * Math.PI * r;
    let offset = 0;
    return paymentBreakdown.items.map((item) => {
      const dash = (item.pct / 100) * circumference;
      const seg = { ...item, dash, gap: circumference - dash, offset };
      offset += dash;
      return seg;
    });
  }, [paymentBreakdown]);

  return (
    <div className="min-h-full space-y-5 bg-slate-50/70 p-1 animate-in fade-in duration-300">
      {/* Page heading */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            <Home className="h-3.5 w-3.5" />
            <ChevronRight className="h-3 w-3" />
            <span>TRACE</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-600">Dashboard</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[25px] font-black tracking-[0.12em] text-[#111B4D]">
                  TR<span className="text-emerald-500">A</span>CE
                </span>
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Live overview
                </span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Station Operations
              </h1>
            </div>
          </div>
          <p className="max-w-2xl text-xs leading-5 text-slate-500">
            Transaction Reconciliation, Assurance &amp; Control Engine · A consolidated view of deposits,
            collections, bank pickups, VDS and DSR cash.
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 shadow-sm">
          <Building2 className="h-4 w-4 text-emerald-600" />
          {selectedStation === 'All Stations'
            ? `${stats.activeStations} Active Station(s)`
            : formatStationOption(selectedStation)}
        </div>
      </header>

      {/* Main totals */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: 'Shift Deposits',
            amount: stats.totalDeposits,
            detail: `${stats.depositCount} slips recorded`,
            icon: Landmark,
            iconBg: 'bg-blue-50 text-blue-700',
            accent: 'border-l-blue-600',
            route: '/shift-deposits',
          },
          {
            label: 'Shift Collections',
            amount: stats.totalCollections,
            detail: `${stats.collectionCount} collections`,
            icon: Wallet,
            iconBg: 'bg-emerald-50 text-emerald-700',
            accent: 'border-l-emerald-500',
            route: '/shift-collections',
          },
          {
            label: 'Bank Pickups',
            amount: stats.pickupCountedTotal,
            detail: `${stats.pickupCount} pickups · In-transit ₱${formatCurrency(stats.pickupInTransit)}`,
            icon: Truck,
            iconBg: 'bg-amber-50 text-amber-700',
            accent: 'border-l-amber-500',
            route: '/bank-pickups',
          },
          {
            label: 'VDS Validated Deposits',
            amount: stats.totalVds,
            detail: `${stats.vdsCount} VDS entries`,
            icon: Receipt,
            iconBg: 'bg-indigo-50 text-indigo-700',
            accent: 'border-l-indigo-500',
            route: '/vds-registry',
          },
          {
            label: 'DSR Cash on Hand',
            amount: stats.totalDsrCashOnHand,
            detail: `${stats.dsrCount} shifts · Cashless ₱${formatCurrency(stats.totalDsrCashless)}`,
            icon: Fuel,
            iconBg: 'bg-cyan-50 text-cyan-700',
            accent: 'border-l-cyan-500',
            route: '/dsr-fuel-sales',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => navigate(item.route)}
              className={`group rounded-xl border border-slate-200 border-l-[3px] ${item.accent} bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  {item.label}
                </span>
                <span className={`rounded-lg p-2 ${item.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 whitespace-nowrap text-xl font-extrabold tracking-tight text-slate-900">
                ₱{formatCurrency(item.amount)}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="truncate text-[10px] text-slate-500">{item.detail}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-[#111B4D]" />
              </div>
            </button>
          );
        })}
      </section>

      {/* Trends and payment mix */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-2">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-blue-50 p-2 text-[#111B4D]">
                  <TrendingUp className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-bold text-slate-900">Daily Operations Trend</h2>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Daily comparison across the last 7 active dates
              </p>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-2 text-[10px] font-medium text-slate-500">
              {[
                ['bg-sky-500', 'DSR Tender'],
                ['bg-[#111B4D]', 'Deposits'],
                ['bg-amber-500', 'Pickups'],
                ['bg-emerald-500', 'VDS'],
                ['bg-slate-400', 'Collections'],
              ].map(([color, label]) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-sm ${color}`} />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {dailyTrend.items.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">
              Add records to view daily trend charts
            </div>
          ) : (
            <div className="flex h-56 items-end justify-around gap-2 border-b border-slate-100 px-1 pb-2 pt-5 sm:gap-4">
              {dailyTrend.items.map((d) => {
                const values = [
                  { value: d.dsr, color: 'bg-sky-500' },
                  { value: d.deposits, color: 'bg-[#111B4D]' },
                  { value: d.pickups, color: 'bg-amber-500' },
                  { value: d.vds, color: 'bg-emerald-500' },
                  { value: d.collections, color: 'bg-slate-400' },
                ];
                const isHovered = hoveredDay === d.date;
                return (
                  <div
                    key={d.date}
                    onMouseEnter={() => setHoveredDay(d.date)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  >
                    {isHovered && (
                      <div className="absolute bottom-[calc(100%-1.5rem)] z-20 mb-2 min-w-36 rounded-lg bg-slate-900 px-3 py-2 text-[10px] text-white shadow-xl">
                        <div className="mb-1 font-bold text-emerald-300">{d.date}</div>
                        <div>DSR: ₱{formatCurrency(d.dsr)}</div>
                        <div>Deposits: ₱{formatCurrency(d.deposits)}</div>
                        <div>Pickups: ₱{formatCurrency(d.pickups)}</div>
                        <div>VDS: ₱{formatCurrency(d.vds)}</div>
                        <div>Collections: ₱{formatCurrency(d.collections)}</div>
                      </div>
                    )}
                    <div className="flex h-44 w-full items-end justify-center gap-0.5 sm:gap-1">
                      {values.map((v, index) => (
                        <div
                          key={index}
                          style={{
                            height: `${v.value > 0 ? Math.max(3, (v.value / dailyTrend.maxVal) * 100) : 1}%`,
                          }}
                          className={`w-1.5 max-w-3 flex-1 rounded-t-sm ${v.color} transition-opacity group-hover:opacity-80 sm:w-2`}
                        />
                      ))}
                    </div>
                    <span className="max-w-full truncate text-[10px] font-medium text-slate-500">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Collection Payment Mix</h2>
            <p className="mt-1 text-[11px] text-slate-500">Collections grouped by payment type</p>
          </div>

          {paymentBreakdown.items.length === 0 ? (
            <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">
              No collections recorded yet
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 py-4">
              <div className="relative h-36 w-36">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  <circle cx="70" cy="70" r="54" fill="none" stroke="#E2E8F0" strokeWidth="15" />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.label}
                      cx="70"
                      cy="70"
                      r="54"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="15"
                      strokeDasharray={`${seg.dash} ${seg.gap}`}
                      strokeDashoffset={-seg.offset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total</span>
                  <span className="mt-1 text-sm font-extrabold text-slate-900">
                    ₱{formatCurrency(paymentBreakdown.total)}
                  </span>
                </div>
              </div>
              <div className="w-full space-y-2">
                {paymentBreakdown.items.map((item) => (
                  <div key={item.label} className="flex items-center justify-between text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="truncate font-medium text-slate-600">{item.label}</span>
                    </div>
                    <span className="font-semibold tabular-nums text-slate-900">{item.pct.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Reconciliation summaries */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">DSR Cashless &amp; Variance Summary</h2>
              <p className="mt-1 text-[11px] text-slate-500">
                Cash accounting, tender channels and reconciling items
              </p>
            </div>
            <button onClick={() => navigate('/dsr-fuel-sales')} className="shrink-0 text-[11px] font-bold text-[#111B4D] hover:text-emerald-600">
              View DSR →
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3">
              <div className="text-[10px] font-semibold text-blue-800">Cash to be Accounted</div>
              <div className="mt-1 text-lg font-extrabold text-slate-900">₱{formatCurrency(stats.totalDsrCashToAccount)}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[10px] font-semibold text-slate-600">
                Net Variance · {dsrBreakdown.reconcilingCount} items
              </div>
              <div className={`mt-1 text-lg font-extrabold ${stats.totalDsrVariance < -0.01 ? 'text-red-600' : 'text-emerald-600'}`}>
                {stats.totalDsrVariance >= 0 ? '+' : ''}₱{formatCurrency(stats.totalDsrVariance)}
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {dsrBreakdown.channels.map((ch) => (
              <div key={ch.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{ch.label}</span>
                  <span className="font-semibold tabular-nums text-slate-900">₱{formatCurrency(ch.amount)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div style={{ width: `${ch.widthPct}%` }} className={`h-full rounded-full ${ch.color}`} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Deposit, Pickup &amp; VDS Reconciliation</h2>
              <p className="mt-1 text-[11px] text-slate-500">
                Cross-check of shift deposits, bank pickups and VDS registry
              </p>
            </div>
            <button onClick={() => navigate('/bank-pickups')} className="shrink-0 text-[11px] font-bold text-[#111B4D] hover:text-emerald-600">
              View Pickups →
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-emerald-100 bg-emerald-50/70 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Deposited · {stats.pickupDepositedCount}
              </div>
              <div className="mt-1 text-lg font-extrabold text-emerald-900">₱{formatCurrency(stats.pickupDeposited)}</div>
            </div>
            <div className="rounded-lg border border-amber-100 bg-amber-50/70 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-800">
                <Clock className="h-3.5 w-3.5" />
                In-transit · {stats.pickupInTransitCount}
              </div>
              <div className="mt-1 text-lg font-extrabold text-amber-900">₱{formatCurrency(stats.pickupInTransit)}</div>
            </div>
          </div>

          <div className="mt-3 divide-y divide-slate-100 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-slate-500">Pickup slip vs. counted</span>
              <span className="font-semibold tabular-nums text-slate-900">
                ₱{formatCurrency(stats.pickupSlipTotal)} / ₱{formatCurrency(stats.pickupCountedTotal)}
                <span className={reconciliationStats.pickupVariance === 0 ? 'ml-1 text-emerald-600' : 'ml-1 text-amber-600'}>
                  (Var: ₱{formatCurrency(reconciliationStats.pickupVariance)})
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-slate-500">VDS vs. shift deposits</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {reconciliationStats.vdsCoveragePct.toFixed(1)}% matched
                <span className="ml-1 text-slate-500">(Δ ₱{formatCurrency(reconciliationStats.vdsVsDepositDiff)})</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-slate-500">Reconciling items total</span>
              <span className="font-semibold tabular-nums text-amber-700">₱{formatCurrency(dsrBreakdown.reconcilingTotal)}</span>
            </div>
            {reconciliationStats.depositTypes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="text-slate-500">Shift deposit mix</span>
                <div className="flex flex-wrap gap-1.5">
                  {reconciliationStats.depositTypes.map((dt) => (
                    <Badge key={dt.type} variant="info">
                      {dt.type}: ₱{formatCurrency(dt.amount)}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Purpose and station breakdown */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900">Collections by Purpose</h2>
            <p className="mt-1 text-[11px] text-slate-500">Distribution across collection categories</p>
          </div>
          {purposeBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No collection data yet</div>
          ) : (
            <div className="space-y-4">
              {purposeBreakdown.map((p) => (
                <div key={p.label}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-600">{p.label}</span>
                    <span className="font-semibold tabular-nums text-slate-900">₱{formatCurrency(p.amount)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div style={{ width: `${p.widthPct}%` }} className="h-full rounded-full bg-emerald-500" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-slate-900">Active Stations</h2>
            <p className="mt-1 text-[11px] text-slate-500">
              Station-level breakdown across all five registries
            </p>
          </div>
          {topStations.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No station activity yet</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {topStations.map((st) => (
                <div key={st.station} className="space-y-2 py-3 first:pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge variant="default">{st.station}</Badge>
                      <span className="truncate text-xs font-semibold text-slate-700">
                        {formatStationOption(st.station)}
                      </span>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-[#111B4D]">
                      DSR Cash ₱{formatCurrency(st.dsrCash)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[10px] text-slate-500 sm:grid-cols-3">
                    <span>Cashless <b className="text-slate-700">₱{formatCurrency(st.dsrCashless)}</b></span>
                    <span>Deposits <b className="text-slate-700">₱{formatCurrency(st.deposits)}</b></span>
                    <span>Pickups <b className="text-slate-700">₱{formatCurrency(st.pickups)}</b></span>
                    <span>VDS <b className="text-slate-700">₱{formatCurrency(st.vds)}</b></span>
                    <span>Collections <b className="text-slate-700">₱{formatCurrency(st.collections)}</b></span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
