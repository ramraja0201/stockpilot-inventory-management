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
      toast.success('CSV export downloaded.');
    } catch {
      toast.error('Failed to export CSV.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics & Reconciliation"
        title="Reports & Exports"
        description="Revenue comparisons, estimated gross margins, stock valuation, and downloadable CSV ledgers."
        actions={
          <>
            <Button variant="outline" onClick={() => handleCsv(tab)}><Download className="h-4 w-4" /> Export CSV</Button>
            <Button variant="outline" onClick={() => handleCsv('transactions')}><Download className="h-4 w-4" /> Movements CSV</Button>
            <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
        <div className="inline-flex rounded-md border border-ivory-300 bg-ivory-100 p-1">
          {[
            { id: 'sales', label: 'Sales & Margin' },
            { id: 'inventory', label: 'Inventory Valuation' },
            { id: 'low_stock', label: 'Low Stock' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === t.id ? 'bg-forest-900 text-ivory-50' : 'text-charcoal-600 hover:text-charcoal-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'sales' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(['daily', 'weekly', 'monthly', 'custom'] as const).map((r) => (
              <Button key={r} size="sm" variant={range === r ? 'default' : 'outline'} onClick={() => setRange(r)} className="capitalize">
                {r}
              </Button>
            ))}
            {range === 'custom' && (
              <div className="flex items-center gap-1.5">
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-8 w-36 text-xs" />
                <span className="text-xs text-charcoal-500">to</span>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-8 w-36 text-xs" />
              </div>
            )}
          </div>
        )}
      </div>

      {tab === 'sales' && (
        loadingSales || !salesData ? <Card><LoadingSkeleton rows={6} /></Card> : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 divide-x divide-ivory-300 overflow-hidden rounded-lg border border-ivory-300 bg-ivory-50 lg:grid-cols-4">
              <div className="p-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-500">Gross Revenue</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">{formatCurrency(salesData.summary.totalRevenue, currency)}</p>
              </div>
              <div className="p-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-forest-800">Est. Gross Profit</p>
                <p className="mt-1 font-display text-2xl font-bold text-forest-900 tabular-nums">{formatCurrency(salesData.summary.estimatedGrossProfit, currency)}</p>
              </div>
              <div className="p-5 border-t border-ivory-300 lg:border-t-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-500">Orders</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">{salesData.summary.totalOrders}</p>
              </div>
              <div className="p-5 border-t border-ivory-300 lg:border-t-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-500">Avg Order Value</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">{formatCurrency(salesData.summary.averageOrderValue, currency)}</p>
              </div>
            </div>

            <Card>
              <CardHeader className="border-b border-ivory-300">
                <CardTitle>Revenue vs. Estimated Gross Profit</CardTitle>
                <CardDescription>Daily comparison for the selected reporting period</CardDescription>
              </CardHeader>
              <CardContent className="pt-5">
                <RevenueBarChart data={salesData.timeline} currency={currency} />
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="border-b border-ivory-300"><CardTitle>Product Performance</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-ivory-300 bg-ivory-100/80 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                        <th className="px-5 py-2.5">Product</th>
                        <th className="px-4 py-2.5 text-right">Units Sold</th>
                        <th className="px-4 py-2.5 text-right">Revenue</th>
                        <th className="px-5 py-2.5 text-right">Est. Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ivory-300">
                      {salesData.productPerformance.length === 0 ? (
                        <tr><td colSpan={4} className="px-5 py-8 text-center text-xs text-charcoal-500">No completed sales in this period.</td></tr>
                      ) : (
                        salesData.productPerformance.map((p: any) => (
                          <tr key={p.productId}>
                            <td className="px-5 py-3">
                              <p className="font-semibold text-charcoal-900">{p.name}</p>
                              <p className="font-mono text-[11px] text-charcoal-500">{p.sku}</p>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">{p.unitsSold}</td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCurrency(p.revenue, currency)}</td>
                            <td className="px-5 py-3 text-right font-semibold text-forest-800 tabular-nums">{formatCurrency(p.profit, currency)}</td>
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
        loadingInv || !invData ? <Card><LoadingSkeleton rows={6} /></Card> : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 divide-x divide-ivory-300 overflow-hidden rounded-lg border border-ivory-300 bg-ivory-50 lg:grid-cols-4">
              <div className="p-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-500">Cost Value</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">{formatCurrency(invData.summary.totalCostValue, currency)}</p>
              </div>
              <div className="p-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-500">Retail Value</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums">{formatCurrency(invData.summary.totalRetailValue, currency)}</p>
              </div>
              <div className="p-5 border-t border-ivory-300 lg:border-t-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-forest-800">Potential Margin</p>
                <p className="mt-1 font-display text-2xl font-bold text-forest-900 tabular-nums">{formatCurrency(invData.summary.potentialGrossProfit, currency)}</p>
              </div>
              <div className="p-5 border-t border-ivory-300 lg:border-t-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-terracotta-600">Low / Out SKUs</p>
                <p className="mt-1 font-display text-2xl font-bold text-terracotta-600 tabular-nums">
                  {invData.summary.lowStockCount} / {invData.summary.outOfStockCount}
                </p>
              </div>
            </div>

            <Card className="overflow-hidden">
              <CardHeader className="border-b border-ivory-300">
                <CardTitle>{tab === 'low_stock' ? 'Low & Out-of-Stock Items' : 'Full Inventory Valuation'}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-ivory-300 bg-ivory-100/80 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                        <th className="px-5 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5 text-right">Stock</th>
                        <th className="px-4 py-2.5 text-right">Cost Value</th>
                        <th className="px-4 py-2.5 text-right">Retail Value</th>
                        <th className="px-5 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ivory-300">
                      {invData.items
                        .filter((i: any) => tab === 'inventory' || i.status !== 'IN_STOCK')
                        .map((i: any) => (
                          <tr key={i.id}>
                            <td className="px-5 py-3">
                              <p className="font-semibold text-charcoal-900">{i.name}</p>
                              <p className="font-mono text-[11px] text-charcoal-500">{i.sku}</p>
                            </td>
                            <td className="px-4 py-3 text-xs">{i.category}</td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{i.quantity} {i.unit}</td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatCurrency(i.costValue, currency)}</td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCurrency(i.retailValue, currency)}</td>
                            <td className="px-5 py-3"><StockStatusBadge status={i.status} /></td>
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
