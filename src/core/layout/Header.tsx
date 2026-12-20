import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  ChevronDown,
  Mail,
  LogOut,
  MapPin,
  Bell,
  Check,
} from 'lucide-react';
import { authService } from '../auth/authService';
import { firestoreService } from '../../services/firestoreService';
import { useDataCache } from '../../context/DataCacheContext';
import { formatStationOption } from '../../data/visaMasterData';

interface HeaderProps {
  onOpenMobileSidebar?: () => void;
  selectedStation: string;
  onSelectStation: (station: string) => void;
  stations: string[];
}

export const Header: React.FC<HeaderProps> = ({
  onOpenMobileSidebar,
  selectedStation,
  onSelectStation,
  stations,
}) => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [stationDropdownOpen, setStationDropdownOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const stationDropdownRef = useRef<HTMLDivElement>(null);
  const isCloud = firestoreService.isCloudEnabled();

  const { deposits, collections, bankPickups, vdsRecords, dsrCashReports } = useDataCache();

  const stationOptions = useMemo(() => {
    const stationSet = new Set<string>(stations);
    deposits.forEach((d) => d.stationId && stationSet.add(d.stationId));
    collections.forEach((c) => c.stationId && stationSet.add(c.stationId));
    bankPickups.forEach((b) => b.stationId && stationSet.add(b.stationId));
    vdsRecords.forEach((v) => v.stationId && stationSet.add(v.stationId));
    dsrCashReports.forEach((f) => f.stationId && stationSet.add(f.stationId));
    return Array.from(stationSet).sort();
  }, [deposits, collections, bankPickups, vdsRecords, dsrCashReports, stations]);

  useEffect(() => {
    return authService.subscribe((session) => {
      setCurrentUser(session?.user ?? null);
      setAvatarError(false);
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
      if (stationDropdownRef.current && !stationDropdownRef.current.contains(event.target as Node)) {
        setStationDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await authService.logout();
    navigate('/login');
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <header className="sticky top-0 z-30 flex h-[64px] w-full shrink-0 select-none items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-[#073F78] via-[#052F60] to-[#031D43] px-4 text-white shadow-md shadow-[#031D43]/30 sm:px-6">
      {/* Left: mobile menu and global station selector */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={onOpenMobileSidebar}
          className="shrink-0 rounded-lg p-2 text-white/80 transition hover:bg-white/10 hover:text-white lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div
          ref={stationDropdownRef}
          className="relative flex h-10 min-w-0 w-full max-w-[420px] items-center gap-2.5 rounded-full border border-white/20 bg-[#0A4B7F] px-3 shadow-inner shadow-black/15 sm:px-4"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setStationDropdownOpen(false);
          }}
        >
          <MapPin className="h-4 w-4 shrink-0 text-[#B8F4F2]" />
          <span className="hidden shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#C2DDF0] sm:inline">
            Station:
          </span>
          <button
            type="button"
            aria-label="Filter by station"
            aria-haspopup="menu"
            aria-expanded={stationDropdownOpen}
            onClick={() => setStationDropdownOpen((open) => !open)}
            className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left outline-none"
          >
            <span className="truncate text-xs font-bold text-white">
              {selectedStation === 'All Stations'
                ? `All Stations (${stationOptions.length} Active)`
                : formatStationOption(selectedStation)}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-white/80 transition-transform duration-200 ${
                stationDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {stationDropdownOpen && (
            <div
              role="menu"
              aria-label="Select station"
              className="absolute left-0 top-full z-[100] mt-2 w-full min-w-[280px] overflow-hidden rounded-xl border border-white/15 bg-gradient-to-br from-[#073F78] via-[#052F60] to-[#031D43] py-2 text-white shadow-2xl shadow-[#001B30]/35 ring-1 ring-black/10 sm:min-w-[340px]"
            >
              <div className="border-b border-white/10 px-3 pb-2.5 pt-1">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#17D5D2]">
                  Select Station
                </p>
                <p className="mt-0.5 text-[10px] text-white/55">
                  {stationOptions.length} active station{stationOptions.length === 1 ? '' : 's'}
                </p>
              </div>

              <div className="max-h-72 overflow-y-auto p-1.5">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={selectedStation === 'All Stations'}
                  onClick={() => {
                    onSelectStation('All Stations');
                    setStationDropdownOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs transition ${
                    selectedStation === 'All Stations'
                      ? 'bg-[#17D5D2]/18 font-bold text-white ring-1 ring-inset ring-[#17D5D2]/35'
                      : 'font-medium text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#17D5D2]" />
                    <span>All Stations</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-[10px] text-white/45">{stationOptions.length} Active</span>
                    {selectedStation === 'All Stations' && <Check className="h-3.5 w-3.5 text-[#17D5D2]" />}
                  </span>
                </button>

                <div className="my-1.5 border-t border-white/10" />

                {stationOptions.map((station) => {
                  const isSelected = selectedStation === station;
                  return (
                    <button
                      key={station}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      onClick={() => {
                        onSelectStation(station);
                        setStationDropdownOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs transition ${
                        isSelected
                          ? 'bg-[#17D5D2]/18 font-bold text-white ring-1 ring-inset ring-[#17D5D2]/35'
                          : 'font-medium text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-white/45" />
                        <span className="truncate">{formatStationOption(station)}</span>
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#17D5D2]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: system status, notification indicator, and user profile */}
      <div className="flex shrink-0 items-center gap-3 sm:gap-5">
        <div
          className={`hidden h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold sm:flex ${
            isCloud
              ? 'border-emerald-300/20 bg-emerald-400/10 text-emerald-100'
              : 'border-amber-300/20 bg-amber-400/10 text-amber-100'
          }`}
          title={isCloud ? 'Connected to Firebase Firestore' : 'Local offline mode'}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isCloud ? 'animate-pulse bg-emerald-400' : 'bg-yellow-400'
            }`}
          />
          <span>{isCloud ? 'Firestore Live' : 'Local Mode'}</span>
        </div>

        {/* Visual notification indicator; connect to a notification feature when available. */}
        <div
          role="img"
          aria-label="Notifications"
          title="Notifications"
          className="relative flex h-8 w-8 shrink-0 items-center justify-center text-white/90"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute right-[5px] top-[4px] h-2 w-2 rounded-full border-2 border-[#052F60] bg-[#17D5D2]" />
        </div>

        {/* User profile */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-expanded={profileDropdownOpen}
            onClick={() => setProfileDropdownOpen((previous) => !previous)}
            className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1.5 transition hover:bg-white/10 sm:gap-2 sm:pr-1.5"
          >
            {currentUser?.photoURL && !avatarError ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.fullName || 'User profile'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-10 w-10 shrink-0 rounded-full border border-white/30 object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white text-xs font-extrabold text-[#073F78]">
                {getInitials(currentUser?.fullName)}
              </div>
            )}

            <div className="hidden min-w-0 text-left sm:block">
              <p className="max-w-[150px] truncate text-xs font-bold leading-tight text-white">
                {currentUser?.fullName || 'Operator'}
              </p>
              <p className="mt-0.5 max-w-[150px] truncate text-[10px] font-medium capitalize leading-tight text-[#C2DDF0]">
                {currentUser?.role?.replace('_', ' ') || 'station clerk'}
              </p>
            </div>

            <ChevronDown
              className={`hidden h-3.5 w-3.5 shrink-0 text-white/70 transition-transform duration-200 sm:block ${
                profileDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {profileDropdownOpen && (
            <div className="absolute right-0 z-50 mt-3 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white py-2 text-slate-800 shadow-2xl animate-in fade-in duration-150">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-xs font-bold text-[#073F78]">
                  {currentUser?.fullName || 'Operator'}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Mail className="h-3 w-3 shrink-0" />
                  <span className="truncate">{currentUser?.email}</span>
                </p>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
