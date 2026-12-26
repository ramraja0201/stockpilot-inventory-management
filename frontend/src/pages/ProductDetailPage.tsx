import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Package, Truck, Tag, ArrowLeftRight } from 'lucide-react';
import { productApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { LoadingSkeleton, PageHeader, StockStatusBadge, TransactionTypeBadge } from '@/components/common/SharedUI';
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
    return (
      <Card>
        <LoadingSkeleton rows={6} />
      </Card>
    );
  }

  const margin = product.sellingPrice > 0
    ? (((product.sellingPrice - product.purchasePrice) / product.sellingPrice) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/products" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Products
        </Link>
      </div>

      <PageHeader
        title={product.name}
        description={`SKU: ${product.sku}${product.barcode ? ` • Barcode: ${product.barcode}` : ''}`}
        actions={
          <Button asChild>
            <Link to={`/inventory?stockIn=${product.id}`}>
              <ArrowLeftRight className="h-4 w-4" /> Record Stock Move
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">On Hand</p>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-2xl font-semibold tabular-nums">
              {product.currentStock} {product.unit}
            </span>
            <StockStatusBadge status={product.stockStatus} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Min: {product.minStockThreshold} • Safety: {product.safetyStock}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Selling Price</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatCurrency(product.sellingPrice, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Margin: {margin}%</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Purchase Cost</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatCurrency(product.purchasePrice, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">per {product.unit}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Inventory Value</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatCurrency(product.inventoryValue, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">At cost price</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" /> Metadata
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {product.imageUrl && (
              <img
                src={product.imageUrl}
                alt={product.name}
                className="h-40 w-full rounded-lg border border-border object-cover"
              />
            )}
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground"><Tag className="h-3.5 w-3.5" /> Category</span>
              <span className="font-medium">{product.category?.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground"><Truck className="h-3.5 w-3.5" /> Supplier</span>
              {product.supplier ? (
                <Link to={`/suppliers/${product.supplier.id}`} className="font-medium text-primary hover:underline">
                  {product.supplier.name}
                </Link>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">Description</p>
              <p className="mt-1 text-sm text-foreground">{product.description || 'No description provided.'}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Stock Movement History</CardTitle>
            <CardDescription>Complete ledger of stock-in, stock-out, adjustments, and sales</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5 text-right">Change</th>
                    <th className="px-4 py-2.5 text-right">Balance</th>
                    <th className="px-4 py-2.5">Reason / Ref</th>
                    <th className="px-4 py-2.5">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(product.stockTransactions ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    product.stockTransactions?.map((t) => (
                      <tr key={t.id}>
                        <td className="px-5 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                        <td className="px-4 py-3"><TransactionTypeBadge type={t.type} /></td>
                        <td className={`px-4 py-3 text-right font-semibold tabular-nums ${t.quantityChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {t.quantityChange >= 0 ? `+${t.quantityChange}` : t.quantityChange}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{t.quantityAfter}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {t.reason || '—'}
                          {t.referenceNumber && <span className="ml-1 font-mono text-slate-500">({t.referenceNumber})</span>}
                        </td>
                        <td className="px-4 py-3 text-xs">{t.user?.name}</td>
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
