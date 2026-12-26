import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Package,
  Tags,
  ArrowLeftRight,
  ShoppingCart,
  Truck,
  Bell,
  BarChart3,
  Sparkles,
  Users,
  Settings,
  UserCircle,
  ClipboardList,
  LogOut,
  Menu,
  X,
  Plus,
  Building2,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { notificationApi } from '@/services/endpoints';
import { cn, getInitials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  badge?: number;
}

export function AppLayout() {
  const { user, business, businesses, role, isAdmin, logout, switchBusiness } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bizMenuOpen, setBizMenuOpen] = useState(false);

  const { data: notifRes } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationApi.list({ page: 1, limit: 1, unreadOnly: true }),
    refetchInterval: 60000,
  });

  const unreadCount = notifRes?.meta?.unreadCount ?? 0;

  const navGroups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: 'Overview',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/restock', label: 'Restock Intel', icon: Sparkles },
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
      ],
    },
    {
      title: 'Catalog & Stock',
      items: [
        { to: '/products', label: 'Products', icon: Package },
        { to: '/categories', label: 'Categories', icon: Tags },
        { to: '/inventory', label: 'Inventory', icon: ArrowLeftRight },
        { to: '/suppliers', label: 'Suppliers', icon: Truck },
      ],
    },
    {
      title: 'Commerce',
      items: [
        { to: '/sales', label: 'Sales & Invoices', icon: ShoppingCart },
        { to: '/reports', label: 'Reports & Export', icon: BarChart3 },
      ],
    },
    {
      title: 'Administration',
      items: [
        { to: '/team', label: 'Team & Roles', icon: Users, adminOnly: true },
        { to: '/audit-logs', label: 'Audit Logs', icon: ClipboardList, adminOnly: true },
        { to: '/settings', label: 'Business Settings', icon: Settings, adminOnly: true },
        { to: '/profile', label: 'My Profile', icon: UserCircle },
      ],
    },
  ];

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const handleSwitchBusiness = async (bizId: string) => {
    setBizMenuOpen(false);
    if (bizId === business?.id) return;
    try {
      await switchBusiness(bizId);
      toast.success('Switched active business workspace');
    } catch {
      toast.error('Failed to switch business workspace');
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Link to="/dashboard" className="flex items-center gap-2.5 text-white">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" strokeLinejoin="round" />
              <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <span className="text-[15px] font-semibold tracking-tight block leading-none">StockPilot</span>
            <span className="text-[10px] text-slate-400 tracking-wide uppercase">Inventory SaaS</span>
          </div>
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Business Switcher */}
      <div className="relative px-3 pt-4 pb-2">
        <button
          type="button"
          onClick={() => businesses.length > 1 && setBizMenuOpen((o) => !o)}
          className={cn(
            'flex w-full items-center justify-between rounded-lg border border-white/10 bg-navy-800/80 px-3 py-2 text-left text-xs transition',
            businesses.length > 1 && 'hover:border-white/20 cursor-pointer'
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-blue-400" />
            <div className="min-w-0">
              <p className="truncate font-medium text-white">{business?.name ?? 'Workspace'}</p>
              <p className="text-[10px] text-slate-400 uppercase">{role}</p>
            </div>
          </div>
          {businesses.length > 1 && <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
        </button>
        {bizMenuOpen && businesses.length > 1 && (
          <div className="absolute left-3 right-3 top-full z-20 mt-1 rounded-lg border border-white/10 bg-navy-800 py-1 shadow-xl">
            {businesses.map((b) => (
              <button
                key={b.id}
                onClick={() => handleSwitchBusiness(b.id)}
                className={cn(
                  'flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-white/10',
                  b.id === business?.id ? 'text-blue-400 font-medium' : 'text-slate-200'
                )}
              >
                <span className="truncate">{b.name}</span>
                <span className="text-[10px] uppercase text-slate-400">{b.role}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((i) => !i.adminOnly || isAdmin);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      )
                    }
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    ) : null}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer user summary */}
      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-xs font-semibold text-blue-300 ring-1 ring-blue-500/30">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">{user?.name}</p>
            <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block no-print">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  connected ? 'bg-emerald-500' : 'bg-amber-400'
                )}
                title={connected ? 'Real-time updates connected' : 'Connecting real-time channel'}
              />
              <span>{connected ? 'Live sync active' : 'Sync standby'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button size="sm" onClick={() => navigate('/sales/new')}>
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Sale</span>
            </Button>

            <Link
              to="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-md border border-border bg-white text-slate-600 hover:bg-secondary"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            <Link
              to="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white hover:opacity-90"
              title={user?.name}
            >
              {getInitials(user?.name)}
            </Link>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 print-full">
          <div className="mx-auto max-w-[1380px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
