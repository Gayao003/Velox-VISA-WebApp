import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Landmark,
  Wallet,
  Truck,
  Receipt,
  ChevronRight,
  Maximize2,
  Minimize2,
  MousePointer2,
  Settings,
  Fuel,
} from 'lucide-react';
import { cn } from '../../lib/utils';

type SidebarMode = 'expanded' | 'collapsed' | 'hover';

interface SidebarProps {
  onCloseMobile?: () => void;
  onCollapsedChange?: (collapsed: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onCloseMobile,
  onCollapsedChange,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [mode, setMode] = useState<SidebarMode>('expanded');
  const [isHovered, setIsHovered] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  const isExpanded = mode === 'expanded' || (mode === 'hover' && isHovered);
  const isCollapsed = !isExpanded;

  useEffect(() => {
    onCollapsedChange?.(isCollapsed);
  }, [isCollapsed, onCollapsedChange]);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideButton = toggleBtnRef.current?.contains(target);
      const insideMenu = modeMenuRef.current?.contains(target);

      if (!insideButton && !insideMenu) {
        setModeMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const openModeMenu = () => {
    if (!toggleBtnRef.current) return;

    const rect = toggleBtnRef.current.getBoundingClientRect();
    const menuHeight = 178;
    const menuWidth = 208;
    const viewportWidth = window.innerWidth;
    const top = Math.max(8, rect.top - menuHeight - 6);
    const left = Math.min(rect.left, viewportWidth - menuWidth - 12);

    setMenuPos({ top, left });
    setModeMenuOpen((previous) => !previous);
  };

  const navItems = [
    {
      title: 'Dashboard',
      path: '/dashboard',
      icon: <LayoutDashboard className="h-5 w-5 shrink-0" />,
    },
    {
      title: 'Shift Deposit Registry',
      path: '/shift-deposits',
      icon: <Landmark className="h-5 w-5 shrink-0" />,
    },
    {
      title: 'Shift Collection Registry',
      path: '/shift-collections',
      icon: <Wallet className="h-5 w-5 shrink-0" />,
    },
    {
      title: 'Bank Pickup Registry',
      path: '/bank-pickups',
      icon: <Truck className="h-5 w-5 shrink-0" />,
    },
    {
      title: 'VDS Registry',
      path: '/vds-registry',
      icon: <Receipt className="h-5 w-5 shrink-0" />,
    },
    {
      title: 'Daily Sales Report (DSR)',
      path: '/dsr-fuel-sales',
      icon: <Fuel className="h-5 w-5 shrink-0" />,
    },
    {
      title: 'Sales Transactions',
      path: '/sales-transactions',
      icon: <Receipt className="h-5 w-5 shrink-0" />,
    },
    {
      title: 'Meter Reading',
      path: '/meter-reading',
      icon: <Fuel className="h-5 w-5 shrink-0" />,
    },
  ];

  const modeOptions: {
    key: SidebarMode;
    label: string;
    icon: React.ReactNode;
    desc: string;
  }[] = [
    {
      key: 'expanded',
      label: 'Expand',
      icon: <Maximize2 className="h-3.5 w-3.5" />,
      desc: 'Always show labels',
    },
    {
      key: 'collapsed',
      label: 'Collapse',
      icon: <Minimize2 className="h-3.5 w-3.5" />,
      desc: 'Icons only',
    },
    {
      key: 'hover',
      label: 'Hover to Expand',
      icon: <MousePointer2 className="h-3.5 w-3.5" />,
      desc: 'Collapsed by default, expand on hover',
    },
  ];

  return (
    <aside
      className={cn(
        'relative flex h-full shrink-0 select-none flex-col overflow-hidden border-r border-white/15 bg-gradient-to-b from-[#073F78] via-[#052F60] to-[#031D43] transition-[width] duration-300',
        isExpanded ? 'w-[216px]' : 'w-16'
      )}
      onMouseEnter={() => mode === 'hover' && setIsHovered(true)}
      onMouseLeave={() => {
        if (mode === 'hover') setIsHovered(false);
        setModeMenuOpen(false);
      }}
    >
      {/* Subtle ocean-wave accents */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-40 overflow-hidden opacity-80">
        <div className="absolute -bottom-16 -left-12 h-28 w-72 rotate-[-13deg] rounded-[50%] border-t-[5px] border-[#00D8D5]/80" />
        <div className="absolute -bottom-20 -left-8 h-28 w-72 rotate-[-13deg] rounded-[50%] border-t-[5px] border-[#078FC0]/70" />
        <div className="absolute -bottom-24 -left-16 h-32 w-80 rotate-[-13deg] rounded-[50%] border-t-[3px] border-[#00A9B7]/50" />
      </div>

      {/* BRAND LOGO */}
      <div
        className={cn(
          'relative z-10 flex h-16 shrink-0 items-center justify-center overflow-hidden border-b border-white/10',
          isExpanded ? 'px-3' : 'px-1.5'
        )}
      >
        <img
          src="/TRACE-Logo-White-Teal.png"
          alt="TRACE"
          className={cn(
            'object-contain transition-all duration-200',
            isExpanded ? 'h-12 w-full max-w-[188px]' : 'h-9 w-full'
          )}
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      </div>

      {/* Navigation links */}
      <div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-2 py-4">
        <div className="space-y-1.5">
          {navItems.map((item) => {
            const isActive =
              location.pathname === item.path ||
              (item.path === '/dashboard' && location.pathname === '/');

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                title={isCollapsed ? item.title : undefined}
                className={cn(
                  'group relative flex min-h-10 items-center rounded-lg px-3 py-2.5 text-[12px] font-semibold transition-all duration-200',
                  isActive
                    ? 'bg-gradient-to-r from-[#00D8D5] to-[#00B9BD] text-[#042B45] shadow-md shadow-[#00D8D5]/15'
                    : 'text-[#D5E5EF] hover:bg-white/[0.09] hover:text-white',
                  isCollapsed && 'justify-center px-0'
                )}
              >
                {isActive && (
                  <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-white/90" />
                )}

                <span
                  className={cn(
                    'flex shrink-0 items-center justify-center transition-colors',
                    isActive
                      ? 'text-[#042B45]'
                      : 'text-[#A8C4D5] group-hover:text-[#00D8D5]'
                  )}
                >
                  {item.icon}
                </span>

                <span
                  className={cn(
                    'ml-3 min-w-0 overflow-hidden whitespace-nowrap transition-all duration-200',
                    isExpanded ? 'max-w-[160px] opacity-100' : 'ml-0 max-w-0 opacity-0'
                  )}
                >
                  {item.title}
                </span>
              </NavLink>
            );
          })}
        </div>
      </div>

      {/* Bottom actions */}
      <div className="relative z-10 shrink-0 space-y-1 border-t border-white/10 bg-[#031D43]/35 px-2 py-3">
        <button
          type="button"
          onClick={() => {
            navigate('/settings');
            onCloseMobile?.();
          }}
          title={isCollapsed ? 'Settings' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[12px] font-semibold text-[#D8E6EF] transition-colors hover:bg-[#00D8D5]/10 hover:text-[#00D8D5]',
            isCollapsed && 'justify-center px-0'
          )}
        >
          <Settings className="h-5 w-5 shrink-0" />
          <span
            className={cn(
              'overflow-hidden whitespace-nowrap transition-all duration-200',
              isExpanded ? 'max-w-[160px] opacity-100' : 'max-w-0 opacity-0'
            )}
          >
            Settings
          </span>
        </button>

        {/* Sidebar display mode */}
        <div className={cn('relative flex', isExpanded ? 'justify-end' : 'justify-center')}>
          <button
            ref={toggleBtnRef}
            type="button"
            onClick={openModeMenu}
            title="Sidebar display mode"
            aria-label="Sidebar display mode"
            className="flex cursor-pointer items-center gap-1 rounded-md p-1.5 text-[#8EADBF] transition-colors hover:bg-white/10 hover:text-white"
          >
            {mode === 'expanded' && <Maximize2 className="h-3.5 w-3.5" />}
            {mode === 'collapsed' && <Minimize2 className="h-3.5 w-3.5" />}
            {mode === 'hover' && <MousePointer2 className="h-3.5 w-3.5" />}
            {isExpanded && <ChevronRight className="h-3 w-3" />}
          </button>

          {modeMenuOpen &&
            menuPos &&
            createPortal(
              <div
                ref={modeMenuRef}
                style={{
                  position: 'fixed',
                  top: menuPos.top,
                  left: menuPos.left,
                  zIndex: 9999,
                  minWidth: '13rem',
                }}
                className="w-52 rounded-xl border border-[#D7E6ED] bg-white py-1 shadow-2xl animate-in fade-in duration-150"
              >
                <div className="mb-0.5 border-b border-slate-100 px-3 pb-1 pt-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Sidebar Mode
                  </span>
                </div>

                {modeOptions.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => {
                      setMode(option.key);
                      setModeMenuOpen(false);
                      setIsHovered(false);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[#EFFBFB]',
                      mode === option.key ? 'bg-[#E7FAF9]' : ''
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 shrink-0',
                        mode === option.key ? 'text-[#008F96]' : 'text-slate-400'
                      )}
                    >
                      {option.icon}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          'text-xs font-bold',
                          mode === option.key ? 'text-[#075B68]' : 'text-slate-800'
                        )}
                      >
                        {option.label}
                        {mode === option.key && (
                          <span className="ml-1.5 text-[10px] text-[#008F96]">
                            ✓ Active
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] font-normal text-slate-500">
                        {option.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>,
              document.body
            )}
        </div>
      </div>
    </aside>
  );
};
