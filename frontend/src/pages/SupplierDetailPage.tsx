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

  if (isLoading || !supplier) return <Card><LoadingSkeleton rows={6} /></Card>;

  return (
    <div className="space-y-6">
      <Link to="/suppliers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-forest-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Suppliers
      </Link>

      <PageHeader eyebrow="Vendor Dossier" title={supplier.name} description={supplier.contactPerson || 'Primary supplier profile'} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader className="border-b border-ivory-300"><CardTitle>Contact & Terms</CardTitle></CardHeader>
          <CardContent className="p-5 space-y-3 text-sm text-charcoal-600">
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-charcoal-400" /> {supplier.email || '—'}</p>
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-charcoal-400" /> {supplier.phone || '—'}</p>
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-charcoal-400" /> {supplier.address || '—'}</p>
            <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-charcoal-400" /> Lead time: <strong className="text-charcoal-900">{supplier.leadTimeDays} days</strong></p>
            {supplier.notes && <div className="border-t border-ivory-300 pt-3 text-xs leading-relaxed">{supplier.notes}</div>}
          </CardContent>
        </Card>

        <Card className="overflow-hidden lg:col-span-8">
          <CardHeader className="border-b border-ivory-300">
            <CardTitle>Associated Products ({supplier.products?.length ?? 0})</CardTitle>
            <CardDescription>Catalogue items sourced from this vendor</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ivory-300 bg-ivory-100/70 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                    <th className="px-5 py-2.5">Product</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5 text-right">Cost</th>
                    <th className="px-5 py-2.5 text-right">On Hand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-300">
                  {(supplier.products ?? []).length === 0 ? (
                    <tr><td colSpan={4} className="px-5 py-8 text-center text-xs text-charcoal-500">No products linked.</td></tr>
                  ) : (
                    supplier.products?.map((p) => (
                      <tr key={p.id}>
                        <td className="px-5 py-3">
                          <Link to={`/products/${p.id}`} className="font-semibold text-charcoal-900 hover:text-forest-900">{p.name}</Link>
                          <p className="font-mono text-[11px] text-charcoal-500">{p.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">{p.category?.name}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatCurrency(p.purchasePrice, currency)}</td>
                        <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{p.inventory?.quantity ?? 0} {p.unit}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-ivory-300">
          <CardTitle>Purchase & Delivery History</CardTitle>
          <CardDescription>Stock-in receipts attributed to this supplier</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ivory-300 bg-ivory-100/70 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                  <th className="px-5 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-5 py-2.5">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-300">
                {(supplier.stockTransactions ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-xs text-charcoal-500">No deliveries logged yet.</td></tr>
                ) : (
                  supplier.stockTransactions?.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 font-mono text-[11px] text-charcoal-500">{formatDateTime(t.createdAt)}</td>
                      <td className="px-4 py-3 font-medium">{t.product?.name}</td>
                      <td className="px-4 py-3"><TransactionTypeBadge type={t.type} /></td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold text-forest-800 tabular-nums">+{t.quantityChange}</td>
                      <td className="px-4 py-3 font-mono text-xs">{t.referenceNumber || '—'}</td>
                      <td className="px-5 py-3 text-xs">{t.user?.name}</td>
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
