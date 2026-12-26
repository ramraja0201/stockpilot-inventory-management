import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Printer, RotateCcw, Loader2 } from 'lucide-react';
import { saleApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/utils';
import { LoadingSkeleton, SaleStatusBadge } from '@/components/common/SharedUI';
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

  if (isLoading || !sale) {
    return <Card><LoadingSkeleton rows={6} /></Card>;
  }

  const currency = sale.business?.currency ?? business?.currency ?? 'USD';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link to="/sales" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Sales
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

      {/* Printable Invoice Card */}
      <Card className="mx-auto max-w-3xl print-full">
        <CardContent className="p-8 space-y-6">
          <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-md bg-navy-900 flex items-center justify-center text-white text-xs font-bold">SP</div>
                <h2 className="text-xl font-bold text-foreground">{sale.business?.name ?? business?.name}</h2>
              </div>
              {sale.business?.address && <p className="mt-1 text-xs text-muted-foreground">{sale.business.address}</p>}
              {(sale.business?.email || sale.business?.phone) && (
                <p className="text-xs text-muted-foreground">
                  {[sale.business?.email, sale.business?.phone].filter(Boolean).join(' • ')}
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Invoice</p>
              <p className="font-mono text-lg font-bold text-foreground">{sale.invoiceNumber}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(sale.createdAt)}</p>
              <div className="mt-2 sm:flex sm:justify-end">
                <SaleStatusBadge status={sale.status} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Billed To</p>
              <p className="mt-1 font-medium text-foreground">{sale.customerName || 'Walk-in Customer'}</p>
              {sale.customerEmail && <p className="text-xs text-muted-foreground">{sale.customerEmail}</p>}
              {sale.customerPhone && <p className="text-xs text-muted-foreground">{sale.customerPhone}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment Info</p>
              <p className="mt-1 font-medium">{sale.paymentMethod.replace('_', ' ')}</p>
              <p className="text-xs text-muted-foreground">Processed by {sale.user?.name}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-border bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 pr-4 pl-2">Item</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 pl-3 pr-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 pl-2">
                      <p className="font-medium text-foreground">{item.productNameSnapshot}</p>
                      <p className="font-mono text-xs text-muted-foreground">{item.skuSnapshot}</p>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">{item.quantity}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatCurrency(item.unitPrice, currency)}</td>
                    <td className="py-3 pl-3 pr-2 text-right font-medium tabular-nums">{formatCurrency(item.lineTotal, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(sale.subtotal, currency)}</span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Discount ({sale.discountType === 'PERCENT' ? `${sale.discountValue}%` : 'Fixed'})</span>
                  <span className="tabular-nums">−{formatCurrency(sale.discountAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Tax</span>
                <span className="tabular-nums">{formatCurrency(sale.taxAmount, currency)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(sale.totalAmount, currency)}</span>
              </div>
            </div>
          </div>

          {sale.notes && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Notes:</strong> {sale.notes}
            </div>
          )}

          {sale.status !== 'COMPLETED' && sale.cancellationReason && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>{sale.status}</strong> on {formatDateTime(sale.cancelledAt)} by {sale.cancelledBy?.name ?? 'Admin'} — Reason: {sale.cancellationReason}. Stock quantities were automatically restored.
            </div>
          )}

          <p className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
            Thank you for your business! Generated by StockPilot Inventory Management System.
          </p>
        </CardContent>
      </Card>

      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel or Refund Sale</DialogTitle>
            <DialogDescription>
              This action restores all sold item quantities back into inventory and records audit transactions.
            </DialogDescription>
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
              <Textarea required rows={2} placeholder="Customer return, order error, etc." value={reason} onChange={(e) => setReason(e.target.value)} />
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
