import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  ChevronDown,
  ClipboardList,
  LogOut,
  Menu,
  Plus,
  Settings,
  Tags,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { notificationApi } from '@/services/endpoints';
import { cn, getInitials } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  return (
    <div className={cn(dim, 'flex shrink-0 items-center justify-center rounded-md bg-forest-900')}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
        <path d="M5 7.5H19M5 12H15M5 16.5H11" stroke="#F9F6F0" strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="17.5" cy="16.5" r="2.3" fill="#C95B2B" />
      </svg>
    </div>
  );
}

const PRIMARY_LINKS = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/products', label: 'Catalogue' },
  { to: '/inventory', label: 'Ledger' },
  { to: '/sales', label: 'Sales' },
  { to: '/restock', label: 'Restock' },
  { to: '/suppliers', label: 'Suppliers' },
  { to: '/reports', label: 'Reports' },
];

export function AppLayout() {
  const { user, business, businesses, role, isAdmin, logout, switchBusiness } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bizOpen, setBizOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const bizRef = useRef<HTMLDivElement>(null);

  const { data: notifRes } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationApi.list({ page: 1, limit: 1, unreadOnly: true }),
    refetchInterval: 60000,
  });
  const unreadCount = notifRes?.meta?.unreadCount ?? 0;

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
      if (bizRef.current && !bizRef.current.contains(e.target as Node)) setBizOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleLogout = async () => {
    setAccountOpen(false);
    await logout();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const handleSwitchBusiness = async (bizId: string) => {
    setBizOpen(false);
    if (bizId === business?.id) return;
    try {
      await switchBusiness(bizId);
      toast.success('Switched active workspace');
    } catch {
      toast.error('Could not switch workspace');
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Compact Editorial Top Masthead */}
      <header className="sticky top-0 z-40 border-b border-ivory-300 bg-ivory-50/95 backdrop-blur-md no-print">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand & Workspace Pill */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ivory-300 text-charcoal-700 hover:bg-ivory-200 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0">
              <BrandMark />
              <div className="hidden sm:block leading-none">
                <span className="font-display text-[15px] font-extrabold tracking-[-0.03em] text-forest-900">
                  StockPilot
                </span>
                <span className="block text-[9px] font-semibold uppercase tracking-[0.14em] text-charcoal-500 mt-0.5">
                  Retail Ops
                </span>
              </div>
            </Link>

            <span className="hidden h-5 w-px bg-ivory-300 md:block" />

            {/* Business Switcher */}
            <div className="relative hidden md:block" ref={bizRef}>
              <button
                type="button"
                onClick={() => businesses.length > 1 && setBizOpen((o) => !o)}
                className={cn(
                  'flex items-center gap-2 rounded-full border border-ivory-300 bg-ivory-100/90 px-3 py-1.5 text-xs transition',
                  businesses.length > 1 && 'hover:border-forest-900/30 cursor-pointer'
                )}
              >
                <Building2 className="h-3.5 w-3.5 text-forest-900 shrink-0" />
                <span className="max-w-[140px] truncate font-medium text-charcoal-900">
                  {business?.name ?? 'Workspace'}
                </span>
                {businesses.length > 1 && <ChevronDown className="h-3 w-3 text-charcoal-500" />}
              </button>
              {bizOpen && businesses.length > 1 && (
                <div className="absolute left-0 top-full z-50 mt-2 w-60 rounded-lg border border-ivory-300 bg-ivory-50 p-1.5 shadow-editorial-md">
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-400">
                    Workspaces
                  </p>
                  {businesses.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => handleSwitchBusiness(b.id)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs transition hover:bg-ivory-200',
                        b.id === business?.id ? 'font-semibold text-forest-900 bg-forest-50' : 'text-charcoal-700'
                      )}
                    >
                      <span className="truncate">{b.name}</span>
                      <span className="text-[10px] uppercase text-charcoal-400">{b.role}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Center: Horizontal Editorial Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {PRIMARY_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'relative px-3 py-2 text-[13px] font-medium transition-colors rounded-md',
                    isActive
                      ? 'text-forest-900 font-semibold'
                      : 'text-charcoal-500 hover:text-charcoal-900 hover:bg-ivory-200/60'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute bottom-[-13px] left-3 right-3 h-[2px] rounded-full bg-forest-900" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right: Live sync, Quick POS CTA, Notifications, Account menu */}
          <div className="flex items-center gap-2">
            <span
              className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-ivory-300 bg-ivory-100 px-2.5 py-1 text-[11px] text-charcoal-600"
              title={connected ? 'Real-time updates connected' : 'Real-time standby'}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  connected ? 'bg-forest-700' : 'bg-terracotta-500'
                )}
              />
              {connected ? 'Live' : 'Sync'}
            </span>

            <Button size="sm" variant="highlight" onClick={() => navigate('/sales/new')}>
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Sale</span>
            </Button>

            <Link
              to="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-md border border-ivory-300 bg-ivory-50 text-charcoal-600 transition hover:bg-ivory-200 hover:text-charcoal-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-terracotta-600 px-1 text-[10px] font-bold text-ivory-50">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-ivory-300 bg-ivory-50 p-0.5 pr-2.5 transition hover:border-forest-900/30"
                aria-label="Account menu"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-900 text-xs font-semibold text-ivory-100">
                  {getInitials(user?.name)}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-charcoal-500 hidden sm:block" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-lg border border-ivory-300 bg-ivory-50 p-1.5 shadow-editorial-md">
                  <div className="border-b border-ivory-300 px-3 py-2.5 mb-1">
                    <p className="truncate text-sm font-semibold text-charcoal-900">{user?.name}</p>
                    <p className="truncate text-xs text-charcoal-500">{user?.email}</p>
                    <span className="mt-1.5 inline-block rounded-full bg-sage-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-forest-900">
                      {role}
                    </span>
                  </div>

                  <MenuLink to="/categories" icon={Tags} label="Categories" onClick={() => setAccountOpen(false)} />
                  <MenuLink to="/profile" icon={UserCircle} label="My Profile" onClick={() => setAccountOpen(false)} />

                  {isAdmin && (
                    <>
                      <div className="my-1 border-t border-ivory-300" />
                      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-400">
                        Administration
                      </p>
                      <MenuLink to="/team" icon={Users} label="Team & Roles" onClick={() => setAccountOpen(false)} />
                      <MenuLink to="/audit-logs" icon={ClipboardList} label="Audit Logs" onClick={() => setAccountOpen(false)} />
                      <MenuLink to="/settings" icon={Settings} label="Business Settings" onClick={() => setAccountOpen(false)} />
                    </>
                  )}

                  <div className="my-1 border-t border-ivory-300" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-terracotta-700 hover:bg-terracotta-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileOpen && (
          <div className="border-t border-ivory-300 bg-ivory-50 px-4 py-4 lg:hidden">
            <div className="mb-3 flex items-center gap-2 rounded-md border border-ivory-300 bg-ivory-100 px-3 py-2 text-xs">
              <Building2 className="h-3.5 w-3.5 text-forest-900" />
              <span className="font-semibold text-charcoal-900 truncate">{business?.name}</span>
              <span className="ml-auto text-[10px] uppercase text-charcoal-500">{role}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PRIMARY_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-md px-3 py-2 text-sm font-medium',
                      isActive
                        ? 'bg-forest-900 text-ivory-100'
                        : 'text-charcoal-700 hover:bg-ivory-200'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/categories"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn('rounded-md px-3 py-2 text-sm font-medium', isActive ? 'bg-forest-900 text-ivory-100' : 'text-charcoal-700 hover:bg-ivory-200')
                }
              >
                Categories
              </NavLink>
              {isAdmin && (
                <>
                  <NavLink to="/team" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm font-medium text-charcoal-700 hover:bg-ivory-200">
                    Team & Roles
                  </NavLink>
                  <NavLink to="/settings" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm font-medium text-charcoal-700 hover:bg-ivory-200">
                    Settings
                  </NavLink>
                  <NavLink to="/audit-logs" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm font-medium text-charcoal-700 hover:bg-ivory-200">
                    Audit Logs
                  </NavLink>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 print-full">
        <div className="mx-auto max-w-[1440px]">
          <Outlet />
        </div>
      </main>

      {/* Subtle Editorial Footer */}
      <footer className="border-t border-ivory-300 bg-ivory-100/60 py-3.5 px-4 sm:px-6 lg:px-8 no-print">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1 text-[11px] text-charcoal-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong className="font-display font-bold text-forest-900">StockPilot</strong> · Retail Inventory Operations
          </span>
          <span>
            {business?.name} · Currency: {business?.currency ?? 'USD'}
          </span>
        </div>
      </footer>
    </div>
  );
}

function MenuLink({
  to,
  icon: Icon,
  label,
  onClick,
}: {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-charcoal-700 transition hover:bg-ivory-200 hover:text-charcoal-900"
    >
      <Icon className="h-3.5 w-3.5 text-charcoal-500" />
      {label}
    </Link>
  );
}
