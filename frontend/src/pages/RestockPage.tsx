import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, PackageCheck, SlidersHorizontal } from 'lucide-react';
import { dashboardApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/utils';
import { EmptyState, LoadingSkeleton, PageHeader, PriorityBadge } from '@/components/common/SharedUI';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function RestockPage() {
  const { business } = useAuth();
  const navigate = useNavigate();
  const currency = business?.currency ?? 'USD';
  const [windowDays, setWindowDays] = useState(30);

  const { data, isLoading } = useQuery({
    queryKey: ['restock', windowDays],
    queryFn: () => dashboardApi.restock(windowDays),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Replenishment Desk"
        title="Restock Queue"
        description="Explainable reorder queue calculated from recent sales velocity, safety stock buffers, and supplier lead times."
        actions={
          <div className="inline-flex rounded-md border border-ivory-300 bg-ivory-100 p-1">
            {[7, 14, 30, 60].map((d) => (
              <button
                key={d}
                onClick={() => setWindowDays(d)}
                className={`rounded px-3 py-1 text-xs font-semibold transition ${
                  windowDays === d
                    ? 'bg-forest-900 text-ivory-50'
                    : 'text-charcoal-600 hover:text-charcoal-900'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      />

      {/* Method note */}
      <div className="flex items-start gap-3 rounded-lg border border-sage-200 bg-sage-50 px-4 py-3 text-xs text-charcoal-700">
        <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-forest-800" />
        <p className="leading-relaxed">
          <strong className="text-forest-900">Calculation method:</strong> Reorder Point = max(Min Threshold, ceil(Avg Daily Sales × Lead Time Days) + Safety Stock). Target Stock covers supplier lead time plus a 14-day sales cycle and safety buffer.
        </p>
      </div>

      {isLoading ? (
        <Card><LoadingSkeleton rows={6} /></Card>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No items require restocking"
          description="Every SKU is currently above its calculated reorder point."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 divide-x divide-ivory-300 overflow-hidden rounded-lg border border-ivory-300 bg-ivory-50 lg:grid-cols-4">
            <div className="p-4 sm:p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-500">Flagged SKUs</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{data.summary.totalFlagged}</p>
            </div>
            <div className="p-4 sm:p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-terracotta-600">Critical</p>
              <p className="mt-1 font-display text-2xl font-bold text-terracotta-600 tabular-nums">{data.summary.criticalCount}</p>
            </div>
            <div className="p-4 sm:p-5 border-t border-ivory-300 lg:border-t-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-700">High Priority</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">{data.summary.highCount}</p>
            </div>
            <div className="p-4 sm:p-5 border-t border-ivory-300 lg:border-t-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-500">Est. Reorder Cost</p>
              <p className="mt-1 font-display text-2xl font-bold text-forest-900 tabular-nums">
                {formatCurrency(data.summary.estimatedTotalReorderCost, currency)}
              </p>
            </div>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="divide-y divide-ivory-300">
                {data.items.map((item) => {
                  const rail =
                    item.priority === 'CRITICAL'
                      ? 'bg-terracotta-600'
                      : item.priority === 'HIGH'
                      ? 'bg-amber-600'
                      : 'bg-sage-500';
                  return (
                    <div
                      key={item.productId}
                      className="relative flex flex-col gap-4 p-5 pl-6 transition hover:bg-ivory-100/60 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <span className={`absolute left-0 top-4 bottom-4 w-1 rounded-r ${rail}`} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/products/${item.productId}`}
                            className="font-display text-sm font-bold text-charcoal-900 hover:text-forest-900"
                          >
                            {item.name}
                          </Link>
                          <PriorityBadge priority={item.priority} />
                          <span className="font-mono text-[11px] text-charcoal-500">{item.sku}</span>
                        </div>
                        <p className="text-xs text-charcoal-600">{item.reason}</p>
                        <p className="text-[11px] text-charcoal-500">
                          Supplier: <strong className="text-charcoal-700">{item.supplier?.name ?? 'Unassigned'}</strong> · Lead time: {item.leadTimeDays}d · Velocity: {item.avgDailySales}/day ({item.unitsSoldInWindow} sold in {data.windowDays}d)
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-5 shrink-0">
                        <div className="text-xs">
                          <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Stock / ROP</span>
                          <span className="font-mono font-semibold text-charcoal-900 tabular-nums">
                            {item.currentStock} / {item.reorderPoint}
                          </span>
                        </div>
                        <div className="text-xs">
                          <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Cover</span>
                          <span className="font-mono font-semibold text-charcoal-900 tabular-nums">
                            {item.daysOfCover !== null ? `${item.daysOfCover}d` : '—'}
                          </span>
                        </div>
                        <div className="text-xs">
                          <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Order Qty</span>
                          <span className="font-display font-bold text-forest-900 tabular-nums">
                            +{item.suggestedReorderQty} {item.unit}
                          </span>
                        </div>
                        <div className="text-xs">
                          <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Est. Cost</span>
                          <span className="font-semibold text-charcoal-900 tabular-nums">
                            {formatCurrency(item.estimatedOrderCost, currency)}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => navigate(`/inventory?stockIn=${item.productId}&qty=${item.suggestedReorderQty}`)}
                        >
                          Restock <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
