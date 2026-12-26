import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal, ArrowLeftRight, Loader2 } from 'lucide-react';
import { inventoryApi, productApi, supplierApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDateTime, getErrorMessage } from '@/lib/utils';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  SearchBar,
  TransactionTypeBadge,
} from '@/components/common/SharedUI';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, SelectNative, Textarea } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type ModalMode = 'stock_in' | 'stock_out' | 'adjust' | null;

export function InventoryPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mode, setMode] = useState<ModalMode>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 300);
  const [typeFilter, setTypeFilter] = useState('');

  const [productId, setProductId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('');
  const [direction, setDirection] = useState<'INCREASE' | 'DECREASE'>('INCREASE');
  const [reason, setReason] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const { data: productsRes } = useQuery({
    queryKey: ['products', 'all-select'],
    queryFn: () => productApi.list({ page: 1, limit: 100 }),
  });
  const products = productsRes?.data ?? [];

  const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers'], queryFn: () => supplierApi.list() });

  const { data: txRes, isLoading } = useQuery({
    queryKey: ['transactions', { page, search: debounced, type: typeFilter }],
    queryFn: () =>
      inventoryApi.transactions({ page, limit: 15, search: debounced || undefined, type: typeFilter || undefined }),
  });

  useEffect(() => {
    const preProduct = searchParams.get('stockIn');
    if (preProduct) {
      setProductId(preProduct);
      const q = searchParams.get('qty');
      if (q) setQuantity(q);
      setMode('stock_in');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const mutation = useMutation({
    mutationFn: async () => {
      const qtyNum = Number(quantity);
      if (mode === 'stock_in') {
        return inventoryApi.stockIn({
          productId,
          quantity: qtyNum,
          unitCost: unitCost ? Number(unitCost) : undefined,
          supplierId: supplierId || undefined,
          referenceNumber: referenceNumber || undefined,
          notes: notes || undefined,
        });
      }
      if (mode === 'stock_out') {
        return inventoryApi.stockOut({
          productId,
          quantity: qtyNum,
          reason,
          referenceNumber: referenceNumber || undefined,
          notes: notes || undefined,
        });
      }
      return inventoryApi.adjust({
        productId,
        direction,
        quantity: qtyNum,
        reason,
        referenceNumber: referenceNumber || undefined,
        notes: notes || undefined,
      });
    },
    onSuccess: () => {
      toast.success('Stock balance updated and logged.');
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['restock'] });
      setMode(null);
      resetForm();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const resetForm = () => {
    setProductId(''); setSupplierId(''); setQuantity('1'); setUnitCost('');
    setDirection('INCREASE'); setReason(''); setReferenceNumber(''); setNotes('');
  };

  const selectedProduct = products.find((p) => p.id === productId);
  const qtyNum = Math.max(0, Number(quantity) || 0);
  const projectedBalance = selectedProduct
    ? mode === 'stock_in'
      ? selectedProduct.currentStock + qtyNum
      : mode === 'stock_out'
      ? selectedProduct.currentStock - qtyNum
      : direction === 'INCREASE'
      ? selectedProduct.currentStock + qtyNum
      : selectedProduct.currentStock - qtyNum
    : null;

  const transactions = txRes?.data ?? [];
  const meta = txRes?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit-Tracked Movements"
        title="Inventory Ledger"
        description="Every stock receipt, dispatch, sale, and reconciliation executes inside a row-locked PostgreSQL transaction."
      />

      {/* Visually Distinct Operation Action Strips */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => { resetForm(); setMode('stock_in'); }}
          className="group flex items-start gap-4 rounded-xl border border-forest-900/20 bg-forest-50 p-5 text-left transition hover:border-forest-900 hover:shadow-editorial-md"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-forest-900 text-ivory-50">
            <ArrowDownLeft className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-forest-900">Record Stock In</p>
            <p className="mt-0.5 text-xs text-charcoal-600">Receive supplier deliveries, update unit cost, and add inventory.</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => { resetForm(); setMode('stock_out'); }}
          className="group flex items-start gap-4 rounded-xl border border-terracotta-600/25 bg-terracotta-50 p-5 text-left transition hover:border-terracotta-600 hover:shadow-editorial-md"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-terracotta-600 text-ivory-50">
            <ArrowUpRight className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-terracotta-700">Record Stock Out</p>
            <p className="mt-0.5 text-xs text-charcoal-600">Log damaged goods, expiries, samples, or internal transfers.</p>
          </div>
        </button>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => { resetForm(); setMode('adjust'); }}
            className="group flex items-start gap-4 rounded-xl border border-sage-200 bg-sage-50 p-5 text-left transition hover:border-sage-700 hover:shadow-editorial-md"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sage-600 text-ivory-50">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-charcoal-900">Stock Adjustment</p>
              <p className="mt-0.5 text-xs text-charcoal-600">Reconcile physical cycle counts with required audit reasons.</p>
            </div>
          </button>
        ) : (
          <div className="flex items-start gap-4 rounded-xl border border-ivory-300 bg-ivory-100 p-5 text-left opacity-70">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ivory-300 text-charcoal-600">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-charcoal-700">Stock Adjustment</p>
              <p className="mt-0.5 text-xs text-charcoal-500">Restricted to workspace administrators.</p>
            </div>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar
            value={search}
            onChange={(v) => { setSearch(v); setPage(1); }}
            placeholder="Search SKU, product, reference, or reason..."
          />
          <SelectNative value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="w-48">
            <option value="">All Movement Types</option>
            <option value="STOCK_IN">Stock In</option>
            <option value="STOCK_OUT">Stock Out</option>
            <option value="ADJUSTMENT_IN">Adjustment (+)</option>
            <option value="ADJUSTMENT_OUT">Adjustment (−)</option>
            <option value="SALE">Sale</option>
            <option value="SALE_REFUND">Sale Refund</option>
            <option value="INITIAL">Opening Balance</option>
          </SelectNative>
        </CardContent>
      </Card>

      {/* Ledger Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : transactions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ArrowLeftRight}
              title="No movements logged"
              description="Use the Stock In, Stock Out, or POS Sale actions to build your audit trail."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ivory-300 bg-ivory-100/80 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                    <th className="px-5 py-3">Timestamp</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Movement</th>
                    <th className="px-4 py-3 text-right">Delta</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3">Reference / Reason</th>
                    <th className="px-5 py-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-300">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-ivory-100/60">
                      <td className="px-5 py-3 font-mono text-[11px] text-charcoal-500 whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-charcoal-900">{t.product?.name}</p>
                        <p className="font-mono text-[11px] text-charcoal-500">{t.product?.sku}</p>
                      </td>
                      <td className="px-4 py-3"><TransactionTypeBadge type={t.type} /></td>
                      <td className={`px-4 py-3 text-right font-mono text-xs font-bold tabular-nums ${t.quantityChange >= 0 ? 'text-forest-800' : 'text-terracotta-600'}`}>
                        {t.quantityChange >= 0 ? `+${t.quantityChange}` : t.quantityChange}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-charcoal-500 tabular-nums whitespace-nowrap">
                        {t.quantityBefore} → <strong className="text-charcoal-900">{t.quantityAfter}</strong>
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-600 max-w-xs">
                        {t.reason || '—'}
                        {t.referenceNumber && <span className="ml-1.5 font-mono text-[11px] text-charcoal-400">[{t.referenceNumber}]</span>}
                      </td>
                      <td className="px-5 py-3 text-xs text-charcoal-700">{t.user?.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />}
          </>
        )}
      </Card>

      {/* Operation Dialog */}
      <Dialog open={Boolean(mode)} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {mode === 'stock_in' ? 'Stock In Receipt' : mode === 'stock_out' ? 'Stock Out Dispatch' : 'Inventory Adjustment'}
            </DialogTitle>
            <DialogDescription>
              Balances are checked atomically and negative stock is automatically blocked.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Product *</Label>
              <SelectNative required value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — {p.currentStock} {p.unit}
                  </option>
                ))}
              </SelectNative>
            </div>

            {mode === 'adjust' && (
              <div className="space-y-1.5">
                <Label>Direction</Label>
                <SelectNative value={direction} onChange={(e) => setDirection(e.target.value as 'INCREASE' | 'DECREASE')}>
                  <option value="INCREASE">Increase (+)</option>
                  <option value="DECREASE">Decrease (−)</option>
                </SelectNative>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Quantity *</Label>
                <Input type="number" min="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
              {mode === 'stock_in' && (
                <div className="space-y-1.5">
                  <Label>Unit cost</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={selectedProduct ? String(selectedProduct.purchasePrice) : '0.00'}
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Live Balance Preview */}
            {selectedProduct && projectedBalance !== null && (
              <div className={`flex items-center justify-between rounded-md border px-3.5 py-2.5 text-xs ${
                projectedBalance < 0
                  ? 'border-terracotta-600/40 bg-terracotta-50 text-terracotta-700'
                  : 'border-sage-200 bg-sage-50 text-forest-900'
              }`}>
                <span>Projected stock balance</span>
                <span className="font-mono font-bold tabular-nums">
                  {selectedProduct.currentStock} → {projectedBalance} {selectedProduct.unit}
                </span>
              </div>
            )}

            {mode === 'stock_in' && (
              <div className="space-y-1.5">
                <Label>Supplier</Label>
                <SelectNative value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Default / Unspecified</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </SelectNative>
              </div>
            )}

            {(mode === 'stock_out' || mode === 'adjust') && (
              <div className="space-y-1.5">
                <Label>Reason *</Label>
                <Input
                  required
                  placeholder={mode === 'stock_out' ? 'Damaged, expired, sample...' : 'Cycle count reconciliation...'}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Reference #</Label>
              <Input placeholder="PO-1042 / GRN-88" value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMode(null)}>Cancel</Button>
              <Button
                type="submit"
                variant={mode === 'stock_out' ? 'highlight' : 'default'}
                disabled={mutation.isPending || (projectedBalance !== null && projectedBalance < 0)}
              >
                {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Movement
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
