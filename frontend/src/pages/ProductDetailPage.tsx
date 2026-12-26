import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowLeftRight, Tag, Truck } from 'lucide-react';
import { productApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import {
  LoadingSkeleton,
  PageHeader,
  ProductThumbnail,
  StockMeter,
  StockStatusBadge,
  TransactionTypeBadge,
} from '@/components/common/SharedUI';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { business } = useAuth();
  const currency = business?.currency ?? 'USD';

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productApi.get(id!),
    enabled: Boolean(id),
  });

  if (isLoading || !product) {
    return <Card><LoadingSkeleton rows={6} /></Card>;
  }

  const margin = product.sellingPrice > 0
    ? (((product.sellingPrice - product.purchasePrice) / product.sellingPrice) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-6">
      <Link to="/products" className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-forest-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Catalogue
      </Link>

      <PageHeader
        eyebrow={`${product.category?.name ?? 'Product'} · SKU ${product.sku}`}
        title={product.name}
        description={product.barcode ? `Barcode ${product.barcode}` : undefined}
        actions={
          <Button asChild>
            <Link to={`/inventory?stockIn=${product.id}`}>
              <ArrowLeftRight className="h-4 w-4" /> Record Stock Move
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Product Dossier */}
        <Card className="overflow-hidden lg:col-span-4">
          <ProductThumbnail name={product.name} imageUrl={product.imageUrl} accentColor={product.category?.color} size="lg" />
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">On Hand</p>
                <p className="font-display text-2xl font-bold tabular-nums text-charcoal-900">
                  {product.currentStock} <span className="text-sm font-normal text-charcoal-500">{product.unit}</span>
                </p>
              </div>
              <StockStatusBadge status={product.stockStatus} />
            </div>
            <StockMeter current={product.currentStock} min={product.minStockThreshold} className="w-full h-2" />
            <p className="text-xs text-charcoal-500">
              Min threshold: <strong>{product.minStockThreshold}</strong> · Safety buffer: <strong>{product.safetyStock}</strong>
            </p>

            <div className="grid grid-cols-2 gap-3 border-t border-ivory-300 pt-4 text-sm">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Retail Price</span>
                <span className="font-display text-lg font-bold tabular-nums">{formatCurrency(product.sellingPrice, currency)}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Unit Cost</span>
                <span className="font-mono text-sm font-semibold tabular-nums text-charcoal-700">{formatCurrency(product.purchasePrice, currency)}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Gross Margin</span>
                <span className="font-semibold text-forest-800 tabular-nums">{margin}%</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-charcoal-400">Stock Value</span>
                <span className="font-semibold tabular-nums">{formatCurrency(product.inventoryValue, currency)}</span>
              </div>
            </div>

            <div className="space-y-2 border-t border-ivory-300 pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-charcoal-500"><Tag className="h-3.5 w-3.5" /> Category</span>
                <span className="font-semibold text-charcoal-900">{product.category?.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-charcoal-500"><Truck className="h-3.5 w-3.5" /> Supplier</span>
                {product.supplier ? (
                  <Link to={`/suppliers/${product.supplier.id}`} className="font-semibold text-forest-900 hover:underline">
                    {product.supplier.name}
                  </Link>
                ) : <span className="text-charcoal-400">Unassigned</span>}
              </div>
            </div>

            {product.description && (
              <div className="border-t border-ivory-300 pt-4 text-xs text-charcoal-600 leading-relaxed">
                {product.description}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stock Ledger */}
        <Card className="overflow-hidden lg:col-span-8">
          <CardHeader className="border-b border-ivory-300">
            <CardTitle>Item Movement History</CardTitle>
            <CardDescription>Audit trail of opening balances, receipts, sales, and adjustments</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ivory-300 bg-ivory-100/70 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5 text-right">Delta</th>
                    <th className="px-4 py-2.5 text-right">Balance</th>
                    <th className="px-4 py-2.5">Reason / Ref</th>
                    <th className="px-5 py-2.5">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-300">
                  {(product.stockTransactions ?? []).length === 0 ? (
                    <tr><td colSpan={6} className="px-5 py-10 text-center text-xs text-charcoal-500">No stock movements logged yet.</td></tr>
                  ) : (
                    product.stockTransactions?.map((t) => (
                      <tr key={t.id} className="hover:bg-ivory-100/50">
                        <td className="px-5 py-3 font-mono text-[11px] text-charcoal-500 whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                        <td className="px-4 py-3"><TransactionTypeBadge type={t.type} /></td>
                        <td className={`px-4 py-3 text-right font-mono text-xs font-bold tabular-nums ${t.quantityChange >= 0 ? 'text-forest-800' : 'text-terracotta-600'}`}>
                          {t.quantityChange >= 0 ? `+${t.quantityChange}` : t.quantityChange}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{t.quantityAfter}</td>
                        <td className="px-4 py-3 text-xs text-charcoal-600">
                          {t.reason || '—'}
                          {t.referenceNumber && <span className="ml-1 font-mono text-charcoal-400">[{t.referenceNumber}]</span>}
                        </td>
                        <td className="px-5 py-3 text-xs text-charcoal-700">{t.user?.name}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
