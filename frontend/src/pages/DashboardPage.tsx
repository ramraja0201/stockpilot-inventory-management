import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Boxes,
  DollarSign,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  XCircle,
  Sparkles,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { dashboardApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/utils';
import { StatCard } from '@/components/common/StatCard';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  PriorityBadge,
  SaleStatusBadge,
  TransactionTypeBadge,
} from '@/components/common/SharedUI';
import { InventoryDistributionChart, SalesTrendChart } from '@/components/charts/Charts';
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

  if (isLoading) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Real-time overview of your inventory and sales." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-5">
              <LoadingSkeleton rows={2} />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load dashboard"
        description="Could not retrieve live analytics from the backend API."
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  const { metrics, salesTrend, inventoryDistribution, bestSellingProducts, recentTransactions, recentSales, restockHighlights } = data;
  const isNewAccount = metrics.totalProducts === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Live snapshot for ${business?.name ?? 'your workspace'}.`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/inventory')}>
              Record Stock Move
            </Button>
            <Button onClick={() => navigate('/sales/new')}>
              <Plus className="h-4 w-4" /> New Sale
            </Button>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Inventory Valuation"
          value={formatCurrency(metrics.totalInventoryValuation, currency)}
          subtitle={`${formatNumber(metrics.totalInventoryQuantity)} units across ${metrics.totalProducts} SKUs`}
          icon={Boxes}
          tone="blue"
          onClick={() => navigate('/products')}
        />
        <StatCard
          title="Today's Sales"
          value={formatCurrency(metrics.todaysSales, currency)}
          subtitle={`${metrics.todaysOrders} completed order(s) today`}
          icon={ShoppingBag}
          tone="emerald"
          onClick={() => navigate('/sales')}
        />
        <StatCard
          title="Monthly Revenue"
          value={formatCurrency(metrics.monthlyRevenue, currency)}
          subtitle={`${metrics.monthlyOrders} orders this month`}
          icon={TrendingUp}
          tone="blue"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Attention Needed"
          value={`${metrics.lowStockProducts + metrics.outOfStockProducts} SKUs`}
          subtitle={`${metrics.lowStockProducts} low stock • ${metrics.outOfStockProducts} out of stock`}
          icon={metrics.outOfStockProducts > 0 ? XCircle : AlertTriangle}
          tone={metrics.outOfStockProducts > 0 ? 'red' : 'amber'}
          onClick={() => navigate('/restock')}
        />
      </div>

      {/* Secondary KPI strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Active Products</p>
            <p className="text-lg font-semibold tabular-nums">{formatNumber(metrics.totalProducts)}</p>
          </div>
          <Package className="h-4 w-4 text-slate-400" />
        </Card>
        <Card className="px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Total Stock Qty</p>
            <p className="text-lg font-semibold tabular-nums">{formatNumber(metrics.totalInventoryQuantity)}</p>
          </div>
          <Boxes className="h-4 w-4 text-slate-400" />
        </Card>
        <Card className="px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Low Stock</p>
            <p className="text-lg font-semibold text-amber-600 tabular-nums">{metrics.lowStockProducts}</p>
          </div>
          <AlertTriangle className="h-4 w-4 text-amber-500" />
        </Card>
        <Card className="px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Out of Stock</p>
            <p className="text-lg font-semibold text-red-600 tabular-nums">{metrics.outOfStockProducts}</p>
          </div>
          <XCircle className="h-4 w-4 text-red-500" />
        </Card>
      </div>

      {isNewAccount ? (
        <EmptyState
          icon={Package}
          title="Welcome to StockPilot!"
          description="Your workspace is ready. Start by adding a category and your first product to unlock live sales tracking, valuation analytics, and restock recommendations."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => navigate('/categories')}>
                Create Category
              </Button>
              <Button onClick={() => navigate('/products')}>
                <Plus className="h-4 w-4" /> Add First Product
              </Button>
            </div>
          }
        />
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Sales Trend (14 days)</CardTitle>
                  <CardDescription>Daily completed revenue from live invoices</CardDescription>
                </div>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <SalesTrendChart data={salesTrend} currency={currency} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Inventory Distribution</CardTitle>
                <CardDescription>Cost value by category</CardDescription>
              </CardHeader>
              <CardContent>
                <InventoryDistributionChart data={inventoryDistribution} currency={currency} />
              </CardContent>
            </Card>
          </div>

          {/* Smart Restock Intelligence Highlight */}
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle>Smart Restock Intelligence</CardTitle>
                  <CardDescription>
                    Explainable reorder suggestions calculated from 30-day sales velocity, safety stock & lead times.
                  </CardDescription>
                </div>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/restock">
                  View all ({restockHighlights.summary.totalFlagged}) <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {restockHighlights.items.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  All products are comfortably stocked above their calculated reorder points.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 pr-4">Product</th>
                        <th className="py-2.5 pr-4">Priority</th>
                        <th className="py-2.5 pr-4">On Hand</th>
                        <th className="py-2.5 pr-4">Reorder Qty</th>
                        <th className="py-2.5 pr-4">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {restockHighlights.items.map((item) => (
                        <tr key={item.productId} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4">
                            <Link to={`/products/${item.productId}`} className="font-medium text-foreground hover:text-primary">
                              {item.name}
                            </Link>
                            <p className="font-mono text-xs text-muted-foreground">{item.sku}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <PriorityBadge priority={item.priority} />
                          </td>
                          <td className="py-3 pr-4 tabular-nums">
                            {item.currentStock} {item.unit}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-primary tabular-nums">
                            +{item.suggestedReorderQty} {item.unit}
                          </td>
                          <td className="py-3 pr-4 text-xs text-muted-foreground max-w-md">
                            {item.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bottom Split: Best Sellers + Recent Sales + Recent Transactions */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Best-Selling Products</CardTitle>
                  <CardDescription>Top performers by units sold</CardDescription>
                </div>
                <Link to="/reports" className="text-xs font-medium text-primary hover:underline">
                  Full report
                </Link>
              </CardHeader>
              <CardContent>
                {bestSellingProducts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No sales recorded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {bestSellingProducts.map((p, idx) => (
                      <div key={p.productId} className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">{p.sku}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold tabular-nums">{formatCurrency(p.revenue, currency)}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">{p.unitsSold} sold</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Recent Stock Movements</CardTitle>
                  <CardDescription>Latest audit-tracked inventory transactions</CardDescription>
                </div>
                <Link to="/inventory" className="text-xs font-medium text-primary hover:underline">
                  View ledger
                </Link>
              </CardHeader>
              <CardContent>
                {recentTransactions.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No stock transactions yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {recentTransactions.slice(0, 6).map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-0 last:pb-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <TransactionTypeBadge type={t.type} />
                            <span className="truncate text-sm font-medium text-foreground">
                              {t.product?.name ?? 'Product'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {t.user?.name} • {formatDateTime(t.createdAt)}
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className={`text-sm font-semibold ${t.quantityChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {t.quantityChange >= 0 ? `+${t.quantityChange}` : t.quantityChange}
                          </p>
                          <p className="text-[11px] text-muted-foreground">Bal: {t.quantityAfter}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Sales */}
          {recentSales.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Recent Invoices</CardTitle>
                  <CardDescription>Latest customer sales transactions</CardDescription>
                </div>
                <Link to="/sales" className="text-xs font-medium text-primary hover:underline">
                  All sales
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-y border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        <th className="px-5 py-2.5">Invoice</th>
                        <th className="px-4 py-2.5">Customer</th>
                        <th className="px-4 py-2.5">Items</th>
                        <th className="px-4 py-2.5">Method</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {recentSales.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/60 cursor-pointer" onClick={() => navigate(`/sales/${s.id}`)}>
                          <td className="px-5 py-3 font-mono text-xs font-medium text-primary">{s.invoiceNumber}</td>
                          <td className="px-4 py-3 text-foreground">{s.customerName || 'Walk-in'}</td>
                          <td className="px-4 py-3 text-muted-foreground tabular-nums">{s.itemCount}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{s.paymentMethod.replace('_', ' ')}</td>
                          <td className="px-4 py-3"><SaleStatusBadge status={s.status} /></td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCurrency(s.totalAmount, currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
