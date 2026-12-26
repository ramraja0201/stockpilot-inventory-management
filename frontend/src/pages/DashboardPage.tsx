import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Package,
  Plus,
} from 'lucide-react';
import { dashboardApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/utils';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  PriorityBadge,
  SaleStatusBadge,
} from '@/components/common/SharedUI';
import { InventoryDistributionList, SalesTrendChart } from '@/components/charts/Charts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function DashboardPage() {
  const { business } = useAuth();
  const navigate = useNavigate();
  const currency = business?.currency ?? 'USD';

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: dashboardApi.overview,
  });

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow={todayLabel} title="Operations Overview" />
        <Card className="p-6"><LoadingSkeleton rows={5} /></Card>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load operations overview"
        description="Could not retrieve live store metrics from the backend API."
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  const {
    metrics,
    salesTrend,
    inventoryDistribution,
    bestSellingProducts,
    recentTransactions,
    recentSales,
    restockHighlights,
  } = data;

  const isNewAccount = metrics.totalProducts === 0;
  const healthyCount = Math.max(0, metrics.totalProducts - metrics.lowStockProducts - metrics.outOfStockProducts);
  const totalSkus = Math.max(1, metrics.totalProducts);
  const healthyPct = Math.round((healthyCount / totalSkus) * 100);
  const lowPct = Math.round((metrics.lowStockProducts / totalSkus) * 100);
  const outPct = Math.round((metrics.outOfStockProducts / totalSkus) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${todayLabel} · ${business?.name ?? 'Store Desk'}`}
        title="Retail Operations Overview"
        description="Live inventory health, daily revenue, replenishment queue, and recent stock movements."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/inventory')}>
              Record Stock Move
            </Button>
            <Button variant="highlight" onClick={() => navigate('/sales/new')}>
              <Plus className="h-4 w-4" /> New Sale
            </Button>
          </>
        }
      />

      {/* Signature Editorial Inventory Health Overview Band */}
      <section className="overflow-hidden rounded-xl border border-forest-900 bg-forest-900 text-ivory-100 shadow-editorial-md">
        <div className="grid grid-cols-1 divide-y divide-ivory-100/15 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left: Health Meter */}
          <div className="p-6 lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sage-200">
                  Inventory Health Index
                </p>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="font-display text-4xl font-bold tracking-[-0.03em] text-ivory-50 tabular-nums">
                    {isNewAccount ? '—' : `${healthyPct}%`}
                  </span>
                  <span className="text-xs text-sage-200">
                    {healthyCount} of {metrics.totalProducts} SKUs well-stocked
                  </span>
                </div>
              </div>
              <Link
                to="/products"
                className="inline-flex items-center gap-1 rounded-full border border-ivory-100/20 px-3 py-1 text-[11px] font-medium text-ivory-100 transition hover:bg-ivory-100/10 shrink-0"
              >
                Catalogue <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2.5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-forest-950/60">
                <div className="bg-ivory-100 transition-all" style={{ width: `${healthyPct}%` }} />
                <div className="bg-amber-400 transition-all" style={{ width: `${lowPct}%` }} />
                <div className="bg-terracotta-500 transition-all" style={{ width: `${outPct}%` }} />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-sage-100">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-ivory-100" /> Healthy ({healthyCount})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> Low ({metrics.lowStockProducts})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-terracotta-500" /> Out ({metrics.outOfStockProducts})
                </span>
              </div>
            </div>
          </div>

          {/* Right: Ruled Operational Figures */}
          <div className="grid grid-cols-2 divide-x divide-y divide-ivory-100/15 lg:col-span-7">
            <div className="p-5 sm:p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sage-200">
                Today's Revenue
              </p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ivory-50 tabular-nums">
                {formatCurrency(metrics.todaysSales, currency)}
              </p>
              <p className="mt-1 text-xs text-sage-200">
                {metrics.todaysOrders} completed sale{metrics.todaysOrders === 1 ? '' : 's'}
              </p>
            </div>

            <div className="p-5 sm:p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sage-200">
                Monthly Revenue
              </p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ivory-50 tabular-nums">
                {formatCurrency(metrics.monthlyRevenue, currency)}
              </p>
              <p className="mt-1 text-xs text-sage-200">
                {metrics.monthlyOrders} orders this month
              </p>
            </div>

            <div className="p-5 sm:p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sage-200">
                Stock Valuation
              </p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ivory-50 tabular-nums">
                {formatCurrency(metrics.totalInventoryValuation, currency)}
              </p>
              <p className="mt-1 text-xs text-sage-200">
                {formatNumber(metrics.totalInventoryQuantity)} units on hand
              </p>
            </div>

            <div
              onClick={() => navigate('/restock')}
              className="cursor-pointer p-5 sm:p-6 transition hover:bg-forest-800/80"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-terracotta-100">
                Attention Queue
              </p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-terracotta-500 tabular-nums">
                {metrics.lowStockProducts + metrics.outOfStockProducts} SKUs
              </p>
              <p className="mt-1 text-xs text-sage-200">
                Review restock queue →
              </p>
            </div>
          </div>
        </div>
      </section>

      {isNewAccount ? (
        <EmptyState
          icon={Package}
          title="Your shelf ledger is ready"
          description="Begin by adding a product category and your first SKU. Live revenue charts, health percentages, and restock guidance populate automatically from real records."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => navigate('/categories')}>
                Create Category
              </Button>
              <Button variant="highlight" onClick={() => navigate('/products')}>
                <Plus className="h-4 w-4" /> Add First Product
              </Button>
            </div>
          }
        />
      ) : (
        <>
          {/* Primary Operational Split */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column (7): Sales Chart + Restock Queue */}
            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-ivory-300">
                  <div>
                    <CardTitle>Sales Performance</CardTitle>
                    <CardDescription>Daily completed revenue over the last 14 days</CardDescription>
                  </div>
                  <Link to="/reports" className="text-xs font-semibold text-forest-900 hover:underline">
                    Full report →
                  </Link>
                </CardHeader>
                <CardContent className="pt-5">
                  <SalesTrendChart data={salesTrend} currency={currency} />
                </CardContent>
              </Card>

              {/* Dedicated Restock Queue */}
              <Card>
                <CardHeader className="flex flex-row items-start justify-between space-y-0 border-b border-ivory-300">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-terracotta-600">
                      Replenishment Desk
                    </p>
                    <CardTitle className="mt-0.5">Priority Restock Queue</CardTitle>
                    <CardDescription>
                      Calculated from 30-day sales velocity, safety buffer, and supplier lead times
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/restock">
                      All ({restockHighlights.summary.totalFlagged}) <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  {restockHighlights.items.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-charcoal-500">
                      All products are stocked above their reorder thresholds.
                    </p>
                  ) : (
                    <div className="divide-y divide-ivory-300">
                      {restockHighlights.items.map((item) => {
                        const railColor =
                          item.priority === 'CRITICAL'
                            ? 'bg-terracotta-600'
                            : item.priority === 'HIGH'
                            ? 'bg-amber-600'
                            : 'bg-sage-500';
                        return (
                          <div
                            key={item.productId}
                            className="relative flex flex-col gap-3 px-5 py-4 pl-6 transition hover:bg-ivory-100/70 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r ${railColor}`} />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  to={`/products/${item.productId}`}
                                  className="font-semibold text-sm text-charcoal-900 hover:text-forest-900 truncate"
                                >
                                  {item.name}
                                </Link>
                                <PriorityBadge priority={item.priority} />
                              </div>
                              <p className="mt-1 text-xs text-charcoal-500 line-clamp-1">
                                <span className="font-mono text-charcoal-600">{item.sku}</span> · {item.reason}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                              <div className="text-left sm:text-right">
                                <p className="font-mono text-xs text-charcoal-500">
                                  On hand: <strong className="text-charcoal-900">{item.currentStock}</strong>
                                </p>
                                <p className="text-xs font-bold text-forest-900 tabular-nums">
                                  Order +{item.suggestedReorderQty} {item.unit}
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="sage"
                                onClick={() => navigate(`/inventory?stockIn=${item.productId}&qty=${item.suggestedReorderQty}`)}
                              >
                                Restock
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column (5): Activity Timeline + Category Allocation */}
            <div className="space-y-6 lg:col-span-5">
              {/* Vertical Stock Movement Activity Timeline */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-ivory-300">
                  <div>
                    <CardTitle>Stock Movement Timeline</CardTitle>
                    <CardDescription>Audit-logged inflows, sales, and adjustments</CardDescription>
                  </div>
                  <Link to="/inventory" className="text-xs font-semibold text-forest-900 hover:underline">
                    Full ledger →
                  </Link>
                </CardHeader>
                <CardContent className="pt-5">
                  {recentTransactions.length === 0 ? (
                    <p className="py-6 text-center text-xs text-charcoal-500">No inventory movements yet.</p>
                  ) : (
                    <div className="relative space-y-4 pl-6 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-ivory-300">
                      {recentTransactions.slice(0, 7).map((t) => {
                        const dotColor =
                          t.type === 'STOCK_IN' || t.type === 'INITIAL'
                            ? 'bg-forest-800'
                            : t.type === 'STOCK_OUT' || t.type === 'SALE_REFUND'
                            ? 'bg-terracotta-600'
                            : t.type === 'SALE'
                            ? 'bg-sage-600'
                            : 'bg-amber-600';
                        return (
                          <div key={t.id} className="relative flex items-start justify-between gap-3">
                            <span
                              className={`absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-ivory-50 ${dotColor}`}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-charcoal-900 truncate">
                                {t.product?.name ?? 'Product'}
                              </p>
                              <p className="mt-0.5 text-[11px] text-charcoal-500">
                                {t.type.replace(/_/g, ' ')} · {t.user?.name}
                              </p>
                              <p className="font-mono text-[10px] text-charcoal-400">
                                {formatDateTime(t.createdAt)}
                              </p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <span
                                className={`font-mono text-xs font-semibold ${
                                  t.quantityChange >= 0 ? 'text-forest-800' : 'text-terracotta-600'
                                }`}
                              >
                                {t.quantityChange >= 0 ? `+${t.quantityChange}` : t.quantityChange}
                              </span>
                              <p className="text-[10px] text-charcoal-400">Bal {t.quantityAfter}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Category Value Allocation */}
              <Card>
                <CardHeader className="border-b border-ivory-300">
                  <CardTitle>Value by Category</CardTitle>
                  <CardDescription>Share of inventory cost across departments</CardDescription>
                </CardHeader>
                <CardContent className="pt-5">
                  <InventoryDistributionList data={inventoryDistribution} currency={currency} />
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Bottom Split: Top Movers + Recent Invoices */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader className="border-b border-ivory-300">
                <CardTitle>Best-Selling SKUs</CardTitle>
                <CardDescription>Ranked by completed units sold</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {bestSellingProducts.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-charcoal-500">No sales recorded yet.</p>
                ) : (
                  <div className="divide-y divide-ivory-300">
                    {bestSellingProducts.map((p, idx) => (
                      <div key={p.productId} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs font-semibold text-charcoal-400 w-5">
                            0{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-charcoal-900">{p.name}</p>
                            <p className="font-mono text-[11px] text-charcoal-500">{p.sku}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="text-sm font-semibold text-charcoal-900">
                            {formatCurrency(p.revenue, currency)}
                          </p>
                          <p className="text-[11px] text-charcoal-500">{p.unitsSold} sold</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-ivory-300">
                <div>
                  <CardTitle>Recent Invoices</CardTitle>
                  <CardDescription>Latest retail counter & online orders</CardDescription>
                </div>
                <Link to="/sales" className="text-xs font-semibold text-forest-900 hover:underline">
                  All sales →
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {recentSales.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-charcoal-500">No invoices yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-ivory-300 bg-ivory-100/70 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                          <th className="px-5 py-2.5">Invoice</th>
                          <th className="px-4 py-2.5">Customer</th>
                          <th className="px-4 py-2.5">Method</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-5 py-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ivory-300">
                        {recentSales.map((s) => (
                          <tr
                            key={s.id}
                            onClick={() => navigate(`/sales/${s.id}`)}
                            className="cursor-pointer transition hover:bg-ivory-100/70"
                          >
                            <td className="px-5 py-3 font-mono text-xs font-medium text-forest-900">
                              {s.invoiceNumber}
                            </td>
                            <td className="px-4 py-3 text-charcoal-800">{s.customerName || 'Walk-in'}</td>
                            <td className="px-4 py-3 text-xs text-charcoal-500">{s.paymentMethod.replace('_', ' ')}</td>
                            <td className="px-4 py-3"><SaleStatusBadge status={s.status} /></td>
                            <td className="px-5 py-3 text-right font-semibold tabular-nums text-charcoal-900">
                              {formatCurrency(s.totalAmount, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
