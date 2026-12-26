import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, Printer } from 'lucide-react';
import { reportApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/utils';
import { LoadingSkeleton, PageHeader, StockStatusBadge } from '@/components/common/SharedUI';
import { RevenueBarChart } from '@/components/charts/Charts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function ReportsPage() {
  const { business } = useAuth();
  const currency = business?.currency ?? 'USD';

  const [tab, setTab] = useState<'sales' | 'inventory' | 'low_stock'>('sales');
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const queryParams =
    range === 'custom' && startDate && endDate ? { startDate, endDate } : { range: range === 'custom' ? 'monthly' : range };

  const { data: salesData, isLoading: loadingSales } = useQuery({
    queryKey: ['reports', 'sales', queryParams],
    queryFn: () => reportApi.sales(queryParams),
  });

  const { data: invData, isLoading: loadingInv } = useQuery({
    queryKey: ['reports', 'inventory'],
    queryFn: reportApi.inventory,
  });

  const handleCsv = async (type: string) => {
    try {
      await reportApi.downloadCsv({ type, ...queryParams });
      toast.success('CSV report downloaded.');
    } catch {
      toast.error('Failed to export CSV.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Live sales performance, profit estimates, inventory valuation, and low-stock exports."
        actions={
          <>
            <Button variant="outline" onClick={() => handleCsv(tab)}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
            <Button variant="outline" onClick={() => handleCsv('transactions')}>
              <Download className="h-4 w-4" /> Movements CSV
            </Button>
            <Button variant="navy" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print Report
            </Button>
          </>
        }
      />

      {/* Tabs + Range Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
        <div className="inline-flex rounded-lg border border-border bg-white p-1">
          {[
            { id: 'sales', label: 'Sales & Revenue' },
            { id: 'inventory', label: 'Inventory Valuation' },
            { id: 'low_stock', label: 'Low Stock Report' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${tab === t.id ? 'bg-navy-900 text-white' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'sales' && (
          <div className="flex flex-wrap items-center gap-2">
            {(['daily', 'weekly', 'monthly', 'custom'] as const).map((r) => (
              <Button key={r} size="sm" variant={range === r ? 'default' : 'outline'} onClick={() => setRange(r)} className="capitalize">
                {r}
              </Button>
            ))}
            {range === 'custom' && (
              <div className="flex items-center gap-1.5">
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-8 w-36 text-xs" />
                <span className="text-xs text-muted-foreground">to</span>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-8 w-36 text-xs" />
              </div>
            )}
          </div>
        )}
      </div>

      {tab === 'sales' && (
        loadingSales || !salesData ? (
          <Card><LoadingSkeleton rows={6} /></Card>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Revenue</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCurrency(salesData.summary.totalRevenue, currency)}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Est. Gross Profit</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">{formatCurrency(salesData.summary.estimatedGrossProfit, currency)}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Completed Orders</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{salesData.summary.totalOrders}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Avg Order Value</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCurrency(salesData.summary.averageOrderValue, currency)}</p>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Revenue vs. Estimated Gross Profit</CardTitle>
                <CardDescription>Daily comparison for selected period</CardDescription>
              </CardHeader>
              <CardContent>
                <RevenueBarChart data={salesData.timeline} currency={currency} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Product Performance</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-y border-border bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        <th className="px-5 py-2.5">Product</th>
                        <th className="px-4 py-2.5 text-right">Units Sold</th>
                        <th className="px-4 py-2.5 text-right">Revenue</th>
                        <th className="px-4 py-2.5 text-right">Est. Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {salesData.productPerformance.length === 0 ? (
                        <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">No completed sales in this period.</td></tr>
                      ) : (
                        salesData.productPerformance.map((p: any) => (
                          <tr key={p.productId}>
                            <td className="px-5 py-3">
                              <p className="font-medium">{p.name}</p>
                              <p className="font-mono text-xs text-muted-foreground">{p.sku}</p>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">{p.unitsSold}</td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums">{formatCurrency(p.revenue, currency)}</td>
                            <td className="px-4 py-3 text-right text-emerald-600 font-medium tabular-nums">{formatCurrency(p.profit, currency)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )
      )}

      {(tab === 'inventory' || tab === 'low_stock') && (
        loadingInv || !invData ? (
          <Card><LoadingSkeleton rows={6} /></Card>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Total Cost Value</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCurrency(invData.summary.totalCostValue, currency)}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Total Retail Value</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCurrency(invData.summary.totalRetailValue, currency)}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Potential Margin</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">{formatCurrency(invData.summary.potentialGrossProfit, currency)}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Low / Out SKUs</p>
                <p className="mt-1 text-2xl font-semibold text-amber-600 tabular-nums">
                  {invData.summary.lowStockCount} / {invData.summary.outOfStockCount}
                </p>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>{tab === 'low_stock' ? 'Low & Out-of-Stock Items' : 'Full Inventory Valuation'}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-y border-border bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        <th className="px-5 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5 text-right">Stock</th>
                        <th className="px-4 py-2.5 text-right">Cost Value</th>
                        <th className="px-4 py-2.5 text-right">Retail Value</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {invData.items
                        .filter((i: any) => tab === 'inventory' || i.status !== 'IN_STOCK')
                        .map((i: any) => (
                          <tr key={i.id}>
                            <td className="px-5 py-3">
                              <p className="font-medium">{i.name}</p>
                              <p className="font-mono text-xs text-muted-foreground">{i.sku}</p>
                            </td>
                            <td className="px-4 py-3 text-xs">{i.category}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{i.quantity} {i.unit}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(i.costValue, currency)}</td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums">{formatCurrency(i.retailValue, currency)}</td>
                            <td className="px-4 py-3"><StockStatusBadge status={i.status} /></td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )
      )}
    </div>
  );
}
