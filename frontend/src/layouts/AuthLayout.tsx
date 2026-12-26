import React from 'react';
import { Outlet } from 'react-router-dom';
import { CheckCircle2, Layers, LineChart, ShieldCheck } from 'lucide-react';

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left Brand Panel */}
      <div className="relative hidden flex-col justify-between bg-navy-900 p-10 text-white lg:flex overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-blue-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 shadow-sm">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" strokeLinejoin="round" />
              <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-xl font-semibold tracking-tight">StockPilot</span>
        </div>

        <div className="relative max-w-md space-y-6">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight">
            Inventory control built for fast-moving teams.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Track real-time stock balances, process multi-item sales with atomic inventory updates,
            monitor supplier lead times, and act on explainable restock intelligence from one workspace.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: Layers, text: 'Transactional stock-in, stock-out, and adjustment audit trail' },
              { icon: LineChart, text: 'Smart Restock Intelligence powered by sales velocity' },
              { icon: ShieldCheck, text: 'Strict multi-tenant isolation & role-based access control' },
              { icon: CheckCircle2, text: 'Real-time Socket.IO low-stock & sales alerts' },
            ].map((item) => (
              <div key={item.text} className="flex items-start gap-3 text-sm text-slate-200">
                <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          © {new Date().getFullYear()} StockPilot Inventory Systems. Production-ready SaaS platform.
        </p>
      </div>

      {/* Right Form Area */}
      <div className="flex flex-col items-center justify-center bg-background p-6 sm:p-10">
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900">
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 text-blue-400" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" strokeLinejoin="round" />
              <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-lg font-semibold text-foreground">StockPilot</span>
        </div>
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
