import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Printer, RotateCcw, Loader2 } from 'lucide-react';
import { saleApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/utils';
import { LoadingSkeleton, SaleStatusBadge } from '@/components/common/SharedUI';
import { BrandMark } from '@/layouts/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label, SelectNative, Textarea } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function SaleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { business, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  const [refundOpen, setRefundOpen] = useState(false);
  const [action, setAction] = useState<'REFUNDED' | 'CANCELLED'>('REFUNDED');
  const [reason, setReason] = useState('');

  const { data: sale, isLoading } = useQuery({
    queryKey: ['sale', id],
    queryFn: () => saleApi.get(id!),
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: () => saleApi.cancel(id!, { action, reason }),
    onSuccess: () => {
      toast.success(`Sale ${action.toLowerCase()} and inventory restored.`);
      queryClient.invalidateQueries({ queryKey: ['sale', id] });
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      setRefundOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading || !sale) return <Card><LoadingSkeleton rows={6} /></Card>;
  const currency = sale.business?.currency ?? business?.currency ?? 'USD';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link to="/sales" className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-forest-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sales Register
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print Invoice
          </Button>
          {isAdmin && sale.status === 'COMPLETED' && (
            <Button variant="destructive" onClick={() => setRefundOpen(true)}>
              <RotateCcw className="h-4 w-4" /> Cancel / Refund
            </Button>
          )}
        </div>
      </div>

      {/* Editorial Retail Invoice Folio */}
      <Card className="mx-auto max-w-3xl overflow-hidden shadow-receipt print-full">
        <div className="h-1.5 bg-forest-900" />
        <CardContent className="p-8 sm:p-10 space-y-7">
          <div className="flex flex-col gap-5 border-b border-ivory-300 pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <BrandMark size="sm" />
                <h2 className="font-display text-xl font-extrabold tracking-tight text-forest-900">
                  {sale.business?.name ?? business?.name}
                </h2>
              </div>
              {sale.business?.address && <p className="text-xs text-charcoal-500">{sale.business.address}</p>}
              {(sale.business?.email || sale.business?.phone) && (
                <p className="text-xs text-charcoal-500">
                  {[sale.business?.email, sale.business?.phone].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-terracotta-600">Retail Invoice</p>
              <p className="font-mono text-lg font-bold text-charcoal-900 mt-0.5">{sale.invoiceNumber}</p>
              <p className="font-mono text-[11px] text-charcoal-500">{formatDateTime(sale.createdAt)}</p>
              <div className="mt-2 sm:flex sm:justify-end"><SaleStatusBadge status={sale.status} /></div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-400">Billed To</p>
              <p className="mt-1 font-semibold text-charcoal-900">{sale.customerName || 'Walk-in Customer'}</p>
              {sale.customerEmail && <p className="text-xs text-charcoal-500">{sale.customerEmail}</p>}
              {sale.customerPhone && <p className="text-xs text-charcoal-500">{sale.customerPhone}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-charcoal-400">Payment</p>
              <p className="mt-1 font-semibold text-charcoal-900">{sale.paymentMethod.replace('_', ' ')}</p>
              <p className="text-xs text-charcoal-500">Issued by {sale.user?.name}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-ivory-300 bg-ivory-100/70 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                  <th className="py-2.5 pl-3 pr-4">Item Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 pl-3 pr-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-300">
                {sale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3.5 pl-3 pr-4">
                      <p className="font-semibold text-charcoal-900">{item.productNameSnapshot}</p>
                      <p className="font-mono text-[11px] text-charcoal-500">{item.skuSnapshot}</p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">{item.quantity}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-charcoal-600">{formatCurrency(item.unitPrice, currency)}</td>
                    <td className="py-3.5 pl-3 pr-3 text-right font-semibold tabular-nums">{formatCurrency(item.lineTotal, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-charcoal-500">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(sale.subtotal, currency)}</span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-charcoal-500">
                  <span>Discount ({sale.discountType === 'PERCENT' ? `${sale.discountValue}%` : 'Fixed'})</span>
                  <span className="font-mono text-forest-800 tabular-nums">−{formatCurrency(sale.discountAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-charcoal-500">
                <span>Tax</span>
                <span className="font-mono tabular-nums">{formatCurrency(sale.taxAmount, currency)}</span>
              </div>
              <div className="receipt-divider h-px pt-2" />
              <div className="flex items-baseline justify-between pt-2">
                <span className="font-display font-bold text-charcoal-900">Total Paid</span>
                <span className="font-display text-2xl font-bold text-forest-900 tabular-nums">{formatCurrency(sale.totalAmount, currency)}</span>
              </div>
            </div>
          </div>

          {sale.notes && (
            <div className="rounded-md bg-ivory-100 border border-ivory-300 px-4 py-3 text-xs text-charcoal-600">
              <strong className="text-charcoal-900">Notes:</strong> {sale.notes}
            </div>
          )}

          {sale.status !== 'COMPLETED' && sale.cancellationReason && (
            <div className="rounded-md border border-terracotta-600/25 bg-terracotta-50 px-4 py-3 text-xs text-terracotta-700">
              <strong>{sale.status}</strong> on {formatDateTime(sale.cancelledAt)} by {sale.cancelledBy?.name ?? 'Admin'} — {sale.cancellationReason}. Stock quantities have been restored to inventory.
            </div>
          )}

          <p className="border-t border-ivory-300 pt-5 text-center text-[11px] text-charcoal-400">
            Thank you for your business · Issued via StockPilot Retail Operations
          </p>
        </CardContent>
      </Card>

      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel or Refund Invoice</DialogTitle>
            <DialogDescription>All item quantities will automatically return to active inventory.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); cancelMutation.mutate(); }} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Action</Label>
              <SelectNative value={action} onChange={(e) => setAction(e.target.value as 'REFUNDED' | 'CANCELLED')}>
                <option value="REFUNDED">Refund Sale (return items to stock)</option>
                <option value="CANCELLED">Cancel Invoice (void & restore stock)</option>
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label>Reason *</Label>
              <Textarea required rows={2} placeholder="Customer return, order error..." value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRefundOpen(false)}>Back</Button>
              <Button type="submit" variant="destructive" disabled={cancelMutation.isPending}>
                {cancelMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm & Restore Stock
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
