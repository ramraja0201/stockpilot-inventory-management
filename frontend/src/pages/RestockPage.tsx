import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sparkles, ArrowUpRight, AlertTriangle, PackageCheck } from 'lucide-react';
import { dashboardApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/utils';
import { EmptyState, LoadingSkeleton, PageHeader, PriorityBadge } from '@/components/common/SharedUI';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SelectNative } from '@/components/ui/input';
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
        title="Smart Restock Intelligence"
        description="Transparent, velocity-driven reorder recommendations using sales history, minimum threshold, safety stock, and supplier lead times."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Velocity window:</span>
            <SelectNative
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
              className="w-32"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={60}>Last 60 days</option>
            </SelectNative>
          </div>
        }
      />

      {/* Explainable Formula Box */}
      <Card className="border-blue-100 bg-blue-50/40">
        <CardContent className="flex items-start gap-3 p-4 text-xs text-slate-700">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div>
            <p className="font-semibold text-slate-900">How recommendations are calculated</p>
            <p className="mt-1">
              <strong>Reorder Point (ROP)</strong> = max(Min Threshold, ceil(Avg Daily Sales × Lead Time Days) + Safety Stock).{' '}
              <strong>Target Stock</strong> covers supplier lead time + 14-day sales cycle + safety buffer.{' '}
              <strong>Suggested Reorder Qty</strong> = max(0, Target Stock − Current Stock).
            </p>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card><LoadingSkeleton rows={6} /></Card>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="Inventory looks healthy"
          description="No products are currently below their calculated reorder point."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Flagged SKUs</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{data.summary.totalFlagged}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-red-600">Critical Priority</p>
              <p className="mt-1 text-2xl font-semibold text-red-600 tabular-nums">{data.summary.criticalCount}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-amber-600">High Priority</p>
              <p className="mt-1 text-2xl font-semibold text-amber-600 tabular-nums">{data.summary.highCount}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Est. Reorder Cost</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {formatCurrency(data.summary.estimatedTotalReorderCost, currency)}
              </p>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Recommended Purchase Orders
              </CardTitle>
              <CardDescription>Prioritized by stockout risk and daily sales velocity</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-3">Product</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Stock / ROP</th>
                      <th className="px-4 py-3">Velocity</th>
                      <th className="px-4 py-3">Days Cover</th>
                      <th className="px-4 py-3">Suggest Order</th>
                      <th className="px-4 py-3">Est. Cost</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.items.map((item) => (
                      <tr key={item.productId} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5 max-w-xs">
                          <Link to={`/products/${item.productId}`} className="font-medium text-foreground hover:text-primary">
                            {item.name}
                          </Link>
                          <p className="font-mono text-xs text-muted-foreground">
                            {item.sku} • {item.supplier?.name ?? 'No supplier'} ({item.leadTimeDays}d lead)
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{item.reason}</p>
                        </td>
                        <td className="px-4 py-3.5 align-top"><PriorityBadge priority={item.priority} /></td>
                        <td className="px-4 py-3.5 align-top tabular-nums">
                          <span className="font-medium">{item.currentStock}</span> / {item.reorderPoint} {item.unit}
                        </td>
                        <td className="px-4 py-3.5 align-top tabular-nums">
                          {item.avgDailySales}/day
                          <span className="block text-xs text-muted-foreground">{item.unitsSoldInWindow} in {data.windowDays}d</span>
                        </td>
                        <td className="px-4 py-3.5 align-top tabular-nums">
                          {item.daysOfCover !== null ? `${item.daysOfCover}d` : '—'}
                        </td>
                        <td className="px-4 py-3.5 align-top font-semibold text-primary tabular-nums">
                          +{item.suggestedReorderQty} {item.unit}
                        </td>
                        <td className="px-4 py-3.5 align-top tabular-nums">
                          {formatCurrency(item.estimatedOrderCost, currency)}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/inventory?stockIn=${item.productId}&qty=${item.suggestedReorderQty}`)}
                          >
                            Restock <ArrowUpRight className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
