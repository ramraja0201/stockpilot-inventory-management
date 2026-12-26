import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Mail, Phone, MapPin, Clock } from 'lucide-react';
import { supplierApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { LoadingSkeleton, PageHeader, TransactionTypeBadge } from '@/components/common/SharedUI';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { business } = useAuth();
  const currency = business?.currency ?? 'USD';

  const { data: supplier, isLoading } = useQuery({
    queryKey: ['supplier', id],
    queryFn: () => supplierApi.get(id!),
    enabled: Boolean(id),
  });

  if (isLoading || !supplier) {
    return <Card><LoadingSkeleton rows={6} /></Card>;
  }

  return (
    <div className="space-y-6">
      <Link to="/suppliers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to Suppliers
      </Link>

      <PageHeader title={supplier.name} description={supplier.contactPerson || 'Supplier profile'} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Contact Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="flex items-center gap-2 text-muted-foreground"><Mail className="h-4 w-4" /> {supplier.email || '—'}</p>
            <p className="flex items-center gap-2 text-muted-foreground"><Phone className="h-4 w-4" /> {supplier.phone || '—'}</p>
            <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="h-4 w-4" /> {supplier.address || '—'}</p>
            <p className="flex items-center gap-2 text-muted-foreground"><Clock className="h-4 w-4" /> Lead time: <strong className="text-foreground">{supplier.leadTimeDays} days</strong></p>
            {supplier.notes && (
              <div className="border-t border-border pt-3 text-xs text-muted-foreground">{supplier.notes}</div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Supplied Products ({supplier.products?.length ?? 0})</CardTitle>
            <CardDescription>Active SKUs sourced from this supplier</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-2.5">Product</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5 text-right">Purchase Price</th>
                    <th className="px-4 py-2.5 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(supplier.products ?? []).length === 0 ? (
                    <tr><td colSpan={4} className="px-5 py-6 text-center text-muted-foreground">No products linked.</td></tr>
                  ) : (
                    supplier.products?.map((p) => (
                      <tr key={p.id}>
                        <td className="px-5 py-3">
                          <Link to={`/products/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link>
                          <p className="font-mono text-xs text-muted-foreground">{p.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">{p.category?.name}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(p.purchasePrice, currency)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{p.inventory?.quantity ?? 0} {p.unit}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Purchase & Stock-In History</CardTitle>
          <CardDescription>Recent deliveries received from this supplier</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-4 py-2.5">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(supplier.stockTransactions ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-6 text-center text-muted-foreground">No stock-in deliveries yet.</td></tr>
                ) : (
                  supplier.stockTransactions?.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 text-xs text-muted-foreground">{formatDateTime(t.createdAt)}</td>
                      <td className="px-4 py-3 font-medium">{t.product?.name}</td>
                      <td className="px-4 py-3"><TransactionTypeBadge type={t.type} /></td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600 tabular-nums">+{t.quantityChange}</td>
                      <td className="px-4 py-3 font-mono text-xs">{t.referenceNumber || '—'}</td>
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
  );
}
