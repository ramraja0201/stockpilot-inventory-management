import React from 'react';
import { Outlet } from 'react-router-dom';
import { BrandMark } from './AppLayout';

export function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-12">
      {/* Left Editorial Broadsheet Panel */}
      <div className="relative hidden flex-col justify-between bg-forest-900 p-12 text-ivory-100 lg:col-span-5 lg:flex overflow-hidden">
        <div className="pointer-events-none absolute inset-0 editorial-grid-bg opacity-60" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-ivory-100">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
              <path d="M5 7.5H19M5 12H15M5 16.5H11" stroke="#163A2E" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="17.5" cy="16.5" r="2.3" fill="#C95B2B" />
            </svg>
          </div>
          <div>
            <span className="font-display text-lg font-extrabold tracking-[-0.03em] block leading-none">
              StockPilot
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-sage-200">
              Retail Operations
            </span>
          </div>
        </div>

        <div className="relative space-y-6 my-auto py-8">
          <div className="h-0.5 w-12 bg-terracotta-500" />
          <h1 className="font-display text-[36px] font-bold leading-[1.12] tracking-[-0.03em] text-ivory-50">
            Calm precision for busy shelves and storerooms.
          </h1>
          <p className="text-sm leading-relaxed text-sage-100/90 max-w-sm">
            A dedicated retail ledger built to keep your catalogue accurate, prevent stockouts
            before they hit the counter, and reconcile every sale atomically.
          </p>

          <div className="border-t border-ivory-100/15 pt-6 space-y-3 text-xs text-sage-100/90">
            <div className="flex items-center justify-between border-b border-ivory-100/10 pb-2.5">
              <span className="uppercase tracking-[0.1em] text-sage-200">Stock Integrity</span>
              <span className="font-mono text-ivory-50">Row-Locked Ledger</span>
            </div>
            <div className="flex items-center justify-between border-b border-ivory-100/10 pb-2.5">
              <span className="uppercase tracking-[0.1em] text-sage-200">Replenishment</span>
              <span className="font-mono text-ivory-50">Velocity Restock Queue</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="uppercase tracking-[0.1em] text-sage-200">Tenancy</span>
              <span className="font-mono text-ivory-50">Strict RBAC Isolation</span>
            </div>
          </div>
        </div>

        <p className="relative text-[11px] text-sage-200/80">
          StockPilot · Editorial Retail Inventory Management
        </p>
      </div>

      {/* Right Warm Ivory Form Column */}
      <div className="flex flex-col items-center justify-center px-6 py-10 sm:px-10 lg:col-span-7">
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <BrandMark />
          <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-forest-900">
            StockPilot
          </span>
        </div>
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
