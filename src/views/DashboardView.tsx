import React, { useMemo, useState } from 'react';
import {
  Landmark,
  Wallet,
  Truck,
  Receipt,
  Building2,
  ArrowUpRight,
  TrendingUp,
  Fuel,
  CheckCircle2,
  Clock,
  CalendarDays,
  CircleAlert,
  ArrowRight,
  Banknote,
  ClipboardList,
  ChartNoAxesCombined,
} from 'lucide-react';
import { useDataCache } from '../context/DataCacheContext';
import { VisaOutletContext } from '../core/layout/AppLayout';
import { formatStationOption } from '../data/visaMasterData';
import { formatCurrency } from '../lib/format';
import { Badge } from '../core/ui/badge';
import { useNavigate, useOutletContext } from 'react-router-dom';
import StationMap from './StationMap';

const DONUT_COLORS = ['#073F78', '#0A4B7F', '#17D5D2', '#052F60', '#58B8CA', '#64748B'];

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

export const DashboardView: React.FC = () => {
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
      { label: 'GCash', amount: gcash, color: 'bg-[#0A4B7F]' },
      { label: 'PayMaya', amount: paymaya, color: 'bg-emerald-500' },
      { label: 'Credit Card', amount: credit, color: 'bg-[#17D5D2]' },
      { label: 'Debit Card', amount: debit, color: 'bg-slate-400' },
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


  // Station Performance — based on uploaded DSR records
  const stationPerformance = useMemo(() => {
    const map = new Map<
      string,
      {
        station: string;
        cash: number;
        cashless: number;
        totalSales: number;
        reportCount: number;
        variance: number;
      }
    >();

    dsrCashReports.forEach((r) => {
      if (!r.stationId) return;

      const current = map.get(r.stationId) || {
        station: r.stationId,
        cash: 0,
        cashless: 0,
        totalSales: 0,
        reportCount: 0,
        variance: 0,
      };

      const cash = Number(r.cashOnHand) || 0;
      const cashless = sumDsrCashless(r);

      current.cash += cash;
      current.cashless += cashless;
      current.totalSales += cash + cashless;
      current.reportCount += 1;
      current.variance += Number(r.variance) || 0;

      map.set(r.stationId, current);
    });

    return Array.from(map.values()).sort(
      (a, b) => b.totalSales - a.totalSales
    );
  }, [dsrCashReports]);

  // Reconciliation Alerts — based on uploaded DSR records
  const reconciliationAlerts = useMemo(() => {
    const alerts: {
      station: string;
      date: string;
      title: string;
      detail: string;
      amount: number;
      severity: 'Critical' | 'Review';
    }[] = [];

    dsrCashReports.forEach((r) => {
      const variance = Number(r.variance) || 0;

      if (Math.abs(variance) > 0.01) {
        alerts.push({
          station: r.stationId,
          date: r.date || 'Date unavailable',
          title: 'DSR Variance',
          detail: 'Recorded DSR report has a non-zero variance.',
          amount: variance,
          severity: 'Critical',
        });
      }

      (r.reconcilingItems || []).forEach((item) => {
        alerts.push({
          station: r.stationId,
          date: r.date || 'Date unavailable',
          title: 'Reconciling Item',
          detail: 'An item requires reconciliation.',
          amount: Number(item.amount) || 0,
          severity: 'Review',
        });
      });
    });

    return alerts.sort((a, b) => {
      if (a.severity !== b.severity) {
        return a.severity === 'Critical' ? -1 : 1;
      }
      return b.date.localeCompare(a.date);
    });
  }, [dsrCashReports]);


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

  // DSR Reconciliation Health
  const dsrReconciliationBreakdown = useMemo(() => {
    let matched = 0;
    let needsReview = 0;
    let withVariance = 0;

    dsrCashReports.forEach((report) => {
      const variance = Number(report.variance) || 0;
      const reconcilingItems = report.reconcilingItems || [];

      if (Math.abs(variance) > 0.01) {
        withVariance++;
      } else if (reconcilingItems.length > 0) {
        needsReview++;
      } else {
        matched++;
      }
    });

    const total = matched + needsReview + withVariance;

    const items = [
      { label: 'Matched', count: matched, color: '#10B981' },
      { label: 'Needs Review', count: needsReview, color: '#F59E0B' },
      { label: 'With Variance', count: withVariance, color: '#EF4444' },
    ].map((item) => ({
      ...item,
      pct: total > 0 ? (item.count / total) * 100 : 0,
    }));

    return {
      items,
      total,
      matchedPct: total > 0 ? (matched / total) * 100 : 0,
    };
  }, [dsrCashReports]);

  // SVG Donut segments
  const donutSegments = useMemo(() => {
    const r = 54;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    return dsrReconciliationBreakdown.items.map((item) => {
      const dash = (item.pct / 100) * circumference;
      const segment = {
        ...item,
        dash,
        gap: circumference - dash,
        offset,
      };
      offset += dash;
      return segment;
    });
  }, [dsrReconciliationBreakdown]);


  return (
    <div className="min-h-full w-full space-y-5 bg-[#F4F8FC] px-2 py-3 text-[#18243A] sm:px-3 sm:py-4 animate-in fade-in duration-300">
      {/* PAGE INTRO */}
      <section className="relative isolate overflow-hidden rounded-[24px] p-5 text-white shadow-lg shadow-[#031D43]/20 sm:p-6 lg:p-7"
        style={{
          background: 'linear-gradient(180deg, #073F78 0%, #052F60 54%, #031D43 100%)',
        }}>
        {/* Decorative TRACE wave accents */}
        <div className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full border-[34px] border-white/[0.045]" />
        <div className="pointer-events-none absolute -bottom-28 right-28 h-64 w-[430px] rotate-[-10deg] rounded-[50%] border-t-[7px] border-[#17D5D2]/80" />
        <div className="pointer-events-none absolute -bottom-36 right-[-35px] h-64 w-[470px] rotate-[-10deg] rounded-[50%] border-t-[6px] border-[#0A4B7F]/80" />
        <div className="pointer-events-none absolute -bottom-40 right-[22%] h-56 w-[390px] rotate-[-10deg] rounded-[50%] border-t-[3px] border-[#B8F4F2]/35" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B8F4F2]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#17D5D2] shadow-[0_0_0_4px_rgba(23,213,210,0.16)]" />
              TRACE · Operations overview
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-[32px]">
              Station Operations
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#DCECF8]/85">
              A consolidated view of deposits, collections, bank pickups, VDS and DSR cash.
              Monitor daily activity and identify items that need attention.
            </p>
          </div>

          <div className="relative flex w-full flex-col gap-2.5 lg:w-[330px] lg:shrink-0">
            {/* SELECTED STATION */}
            <div className="rounded-xl border border-white/70 bg-white/90 px-3 py-2 shadow-md shadow-[#073F78]/10">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <span className="rounded-lg bg-[#EAF4FA] p-1.5 text-[#0A4B7F]">
                  <Building2 className="h-4 w-4" />
                </span>
                Selected Station
              </div>
              <div className="mt-1 pl-9 text-sm font-extrabold text-[#052F60] sm:text-sm">
                {selectedStation === 'All Stations'
                  ? 'All Stations'
                  : formatStationOption(selectedStation)}
              </div>
            </div>

            {/* TODAY */}
            <div className="rounded-xl border border-white/70 bg-white/90 px-3 py-2 shadow-md shadow-[#073F78]/10">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <span className="rounded-lg bg-[#EAF2FA] p-1.5 text-[#0A4B7F]">
                  <CalendarDays className="h-4 w-4" />
                </span>
                Today
              </div>
              <div className="mt-1 pl-9 text-sm font-extrabold text-[#052F60] sm:text-sm">
                {new Intl.DateTimeFormat('en-PH', {
                  timeZone: 'Asia/Manila',
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                }).format(new Date())}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRIMARY METRICS */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: 'Shift Deposits',
            amount: stats.totalDeposits,
            detail: `${stats.depositCount} slips recorded`,
            icon: Landmark,
            tint: 'bg-[#F0E9FA] text-[#7652A5]',
            route: '/shift-deposits',
          },
          {
            label: 'Shift Collections',
            amount: stats.totalCollections,
            detail: `${stats.collectionCount} collections`,
            icon: Wallet,
            tint: 'bg-[#E5F0FB] text-[#0A4B7F]',
            route: '/shift-collections',
          },
          {
            label: 'Bank Pickups',
            amount: stats.pickupCountedTotal,
            detail: `${stats.pickupCount} pickups recorded`,
            icon: Truck,
            tint: 'bg-[#FFF5D6] text-[#A87508]',
            route: '/bank-pickups',
          },
          {
            label: 'VDS Validated',
            amount: stats.totalVds,
            detail: `${stats.vdsCount} VDS entries`,
            icon: Receipt,
            tint: 'bg-[#DFF5E9] text-[#16845B]',
            route: '/vds-registry',
          },
          {
            label: 'DSR Cash on Hand',
            amount: stats.totalDsrCashOnHand,
            detail: `${stats.dsrCount} shift reports`,
            icon: Wallet,
            tint: 'bg-[#FDE8E8] text-[#C34242]',

            route: '/dsr-fuel-sales',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.route)}
              className="group relative min-w-0 overflow-hidden rounded-2xl border border-[#DCE7F2] bg-white p-3.5 text-left shadow-sm shadow-slate-900/[0.035] transition duration-200 hover:-translate-y-0.5 hover:border-[#A8DCEB] hover:shadow-lg hover:shadow-[#073F78]/[0.08] lg:p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="pt-1 text-[10px] font-extrabold uppercase tracking-[0.09em] text-[#64748B]">
                  {item.label}
                </span>
                <span className={`shrink-0 rounded-xl p-2.5 ${item.tint}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
              </div>
              <div className="mt-3 whitespace-nowrap text-[clamp(14px,1.35vw,21px)] font-extrabold leading-tight tracking-tight tabular-nums text-[#052F60]">
                ₱{formatCurrency(item.amount)}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 pb-1">
                <span className="truncate text-[10px] font-medium text-slate-500 sm:text-[11px]">
                  {item.detail}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-[#0A4B7F]" />
              </div>
            </button>
          );
        })}
      </section>

      {/* TRACE STATION MAP */}
      <StationMap />

      {/* DAILY TREND + COLLECTION MIX */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.8fr_0.8fr] gap-4">
        <div className="min-w-0 rounded-2xl border border-[#DCE7F2] bg-white p-4 shadow-sm">
          <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-xl bg-[#EAF4FA] p-2.5 text-[#0A4B7F]">
                  <ChartNoAxesCombined className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-[#052F60]">Daily Operations Trend</h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">Activity across the last 7 recorded dates</p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-2 text-[10px] font-semibold text-slate-500">
              {[
                ['bg-[#0A4B7F]', 'DSR Tender'],
                ['bg-[#073F78]', 'Deposits'],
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
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
              Add records to view daily trend charts
            </div>
          ) : (
            <div className="flex h-60 items-end justify-around gap-2 rounded-xl bg-[#F4F8FC] px-3 pb-3 pt-6 sm:gap-4">
              {dailyTrend.items.map((d) => {
                const values = [
                  { value: d.dsr, color: 'bg-[#0A4B7F]' },
                  { value: d.deposits, color: 'bg-[#17D5D2]' },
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
                      <div className="absolute bottom-[calc(100%-1.5rem)] z-20 mb-2 min-w-40 rounded-xl bg-[#073F78] px-3 py-2.5 text-[10px] text-white shadow-xl">
                        <div className="mb-1.5 font-bold text-emerald-300">{d.date}</div>
                        <div>DSR: ₱{formatCurrency(d.dsr)}</div>
                        <div>Deposits: ₱{formatCurrency(d.deposits)}</div>
                        <div>Pickups: ₱{formatCurrency(d.pickups)}</div>
                        <div>VDS: ₱{formatCurrency(d.vds)}</div>
                        <div>Collections: ₱{formatCurrency(d.collections)}</div>
                      </div>
                    )}
                    <div className="flex h-48 w-full items-end justify-center gap-0.5 sm:gap-1">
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
                    <span className="max-w-full truncate text-[10px] font-semibold text-slate-500">{d.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>


          <div className="min-w-0 rounded-2xl border border-[#DCE7F2] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                <CheckCircle2 className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[#052F60]">
                  DSR Summary
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Matched reports and items requiring review
                </p>
              </div>
            </div>


          {dsrReconciliationBreakdown.total === 0 ? (
            <div className="mt-5 flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
              No DSR reports recorded yet
            </div>
          ) : (
            <div className="flex flex-col items-center pt-4 pb-2">
              {/* Centered Donut Chart */}
              <div className="relative h-36 w-36">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r="54"
                    fill="none"
                    stroke="#E8EEF6"
                    strokeWidth="15"
                  />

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
                      strokeLinecap="butt"
                    />
                  ))}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold tracking-tight text-[#052F60]">
                    {dsrReconciliationBreakdown.matchedPct.toFixed(1)}%
                  </span>
                  <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Matched
                  </span>
                </div>
              </div>

              {/* Status Summary Below Donut */}
              <div className="mt-5 grid w-full grid-cols-3 gap-2 border-t border-slate-100 pt-4">
                {dsrReconciliationBreakdown.items.map((item) => (
                  <div key={item.label} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-[10px] font-medium leading-tight text-slate-500">
                      {item.label}
                    </span>
                    <span className="text-base font-extrabold tabular-nums text-[#052F60]">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* RECONCILIATION PANELS */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#DCE7F2] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-[#EAF4FA] p-2.5 text-[#0A4B7F]">
                <ClipboardList className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[#052F60]">DSR Cashless &amp; Variance</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">Tender channels and reconciling items</p>
              </div>
            </div>
            <button onClick={() => navigate('/dsr-fuel-sales')} className="shrink-0 text-[11px] font-bold text-[#0A4B7F] hover:text-[#0A4B7F]">
              View DSR <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#C8E2F1] bg-[#EAF4FA]/70 p-4">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#0A4B7F]">Cash to be Accounted</div>
              <div className="mt-2 text-lg font-extrabold text-[#052F60]">₱{formatCurrency(stats.totalDsrCashToAccount)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600">Net Variance · {dsrBreakdown.reconcilingCount} items</div>
              <div className={`mt-2 text-lg font-extrabold ${stats.totalDsrVariance < -0.01 ? 'text-red-600' : 'text-emerald-600'}`}>
                {stats.totalDsrVariance >= 0 ? '+' : ''}₱{formatCurrency(stats.totalDsrVariance)}
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {dsrBreakdown.channels.map((ch) => (
              <div key={ch.label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{ch.label}</span>
                  <span className="font-bold tabular-nums text-[#052F60]">₱{formatCurrency(ch.amount)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div style={{ width: `${ch.widthPct}%` }} className={`h-full rounded-full ${ch.color}`} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between rounded-xl bg-[#F4F8FC] px-4 py-3 text-xs">
            <span className="font-medium text-slate-500">Total cashless</span>
            <span className="font-extrabold text-[#0A4B7F]">₱{formatCurrency(dsrBreakdown.totalCashless)}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DCE7F2] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-[#EAF2FA] p-2.5 text-[#0A4B7F]">
                <Landmark className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[#052F60]">Deposit, Pickup &amp; VDS Reconciliation</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">Cross-check deposits, bank pickups and VDS</p>
              </div>
            </div>
            <button onClick={() => navigate('/bank-pickups')} className="shrink-0 text-[11px] font-bold text-[#0A4B7F] hover:text-[#0A4B7F]">
              View Pickups <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Deposited · {stats.pickupDepositedCount}
              </div>
              <div className="mt-2 text-lg font-extrabold text-emerald-900">₱{formatCurrency(stats.pickupDeposited)}</div>
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                <Clock className="h-3.5 w-3.5" />
                In-transit · {stats.pickupInTransitCount}
              </div>
              <div className="mt-2 text-lg font-extrabold text-amber-900">₱{formatCurrency(stats.pickupInTransit)}</div>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-slate-500">Pickup slip vs. counted</span>
              <span className="font-bold tabular-nums text-[#052F60]">
                ₱{formatCurrency(stats.pickupSlipTotal)} / ₱{formatCurrency(stats.pickupCountedTotal)}
                <span className={reconciliationStats.pickupVariance === 0 ? 'ml-1 text-emerald-600' : 'ml-1 text-amber-600'}>
                  (Var: ₱{formatCurrency(reconciliationStats.pickupVariance)})
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-slate-500">VDS vs. shift deposits</span>
              <span className="font-bold tabular-nums text-[#052F60]">
                {reconciliationStats.vdsCoveragePct.toFixed(1)}% matched
                <span className="ml-1 font-medium text-slate-500">(Δ ₱{formatCurrency(reconciliationStats.vdsVsDepositDiff)})</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-slate-500">Reconciling items total</span>
              <span className="font-bold tabular-nums text-amber-700">₱{formatCurrency(dsrBreakdown.reconcilingTotal)}</span>
            </div>
            {reconciliationStats.depositTypes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="text-slate-500">Shift deposit mix</span>
                <div className="flex flex-wrap gap-1.5">
                  {reconciliationStats.depositTypes.map((dt) => (
                    <span key={dt.type} className="rounded-full border border-[#C8E2F1] bg-[#EAF4FA] px-2.5 py-1 text-[10px] font-semibold text-[#0A4B7F]">
                      {dt.type}: ₱{formatCurrency(dt.amount)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>


  {/* STATION PERFORMANCE + RECONCILIATION ALERTS */}
  <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
    {/* STATION PERFORMANCE */}
    <div className="rounded-2xl border border-[#DCE7F2] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
          <TrendingUp className="h-[18px] w-[18px]" />
        </span>
        <div>
          <h2 className="text-[15px] font-bold text-[#052F60]">
            Station Performance
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {selectedStation === 'All Stations'
              ? 'Station ranking based on uploaded DSR tender totals'
              : 'Individual station DSR performance'}
          </p>
        </div>
      </div>

      {stationPerformance.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">
          No uploaded DSR records available
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {stationPerformance.map((st, index) => {
            const maxSales = Math.max(
              1,
              ...stationPerformance.map((s) => s.totalSales)
            );

            return (
              <div key={st.station} className="space-y-3 py-4 first:pt-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF2FA] text-[11px] font-extrabold text-[#0A4B7F]">
                      {selectedStation === 'All Stations' ? index + 1 : '•'}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#052F60]">
                        {formatStationOption(st.station)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {st.reportCount} DSR reports
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold tabular-nums text-[#0A4B7F]">
                    ₱{formatCurrency(st.totalSales)}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{
                      width: `${(st.totalSales / maxSales) * 100}%`,
                    }}
                    className="h-full rounded-full bg-gradient-to-r from-[#0A4B7F] to-[#17D5D2]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F4F8FC] px-3 py-2.5 text-[10px] sm:grid-cols-3">
                  <span className="text-slate-500">
                    Cash <b className="text-slate-700">₱{formatCurrency(st.cash)}</b>
                  </span>
                  <span className="text-slate-500">
                    Cashless <b className="text-slate-700">₱{formatCurrency(st.cashless)}</b>
                  </span>
                  <span className="text-slate-500">
                    Variance{' '}
                    <b className={Math.abs(st.variance) > 0.01 ? 'text-red-600' : 'text-emerald-600'}>
                      ₱{formatCurrency(st.variance)}
                    </b>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>

    {/* RECONCILIATION ALERTS */}
    <div className="rounded-2xl border border-[#DCE7F2] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
            <CircleAlert className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-[#052F60]">
              Reconciliation Alerts
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              DSR variances and reconciling items
            </p>
          </div>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-bold text-amber-700">
          {reconciliationAlerts.length} Items
        </span>
      </div>

      {reconciliationAlerts.length === 0 ? (
        <div className="flex min-h-40 flex-col items-center justify-center text-center">
          <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-500" />
          <div className="text-sm font-bold text-[#052F60]">
            No DSR alerts
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            No recorded DSR variances or reconciling items.
          </div>
        </div>
      ) : (
        <div className="max-h-[390px] divide-y divide-slate-100 overflow-y-auto">
          {reconciliationAlerts.slice(0, 10).map((alert, index) => (
            <div key={`${alert.station}-${alert.date}-${alert.title}-${index}`} className="flex items-start gap-3 py-3">
              <span className={`mt-0.5 rounded-lg p-2 ${
                alert.severity === 'Critical'
                  ? 'bg-red-50 text-red-600'
                  : 'bg-amber-50 text-amber-600'
              }`}>
                <CircleAlert className="h-4 w-4" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#052F60]">
                    {alert.title}
                  </span>
                  <Badge variant={alert.severity === 'Critical' ? 'danger' : 'warning'}>
                    {alert.severity}
                  </Badge>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {formatStationOption(alert.station)} · {alert.date}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {alert.detail}
                </div>
                <div className="mt-1 text-xs font-bold tabular-nums text-[#052F60]">
                  ₱{formatCurrency(alert.amount)}
                </div>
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
