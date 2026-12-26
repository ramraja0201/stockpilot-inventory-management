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

  // Form state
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

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => supplierApi.list(),
  });

  const { data: txRes, isLoading } = useQuery({
    queryKey: ['transactions', { page, search: debounced, type: typeFilter }],
    queryFn: () =>
      inventoryApi.transactions({
        page,
        limit: 15,
        search: debounced || undefined,
        type: typeFilter || undefined,
      }),
  });

  // Pre-fill modal from query params (e.g. from Smart Restock Intelligence)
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
      toast.success('Inventory updated and transaction logged.');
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
    setProductId('');
    setSupplierId('');
    setQuantity('1');
    setUnitCost('');
    setDirection('INCREASE');
    setReason('');
    setReferenceNumber('');
    setNotes('');
  };

  const selectedProduct = products.find((p) => p.id === productId);
  const transactions = txRes?.data ?? [];
  const meta = txRes?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Ledger"
        description="Atomic, transaction-safe stock-in, stock-out, and adjustment tracking."
        actions={
          <>
            <Button onClick={() => { resetForm(); setMode('stock_in'); }}>
              <ArrowDownLeft className="h-4 w-4" /> Stock In
            </Button>
            <Button variant="outline" onClick={() => { resetForm(); setMode('stock_out'); }}>
              <ArrowUpRight className="h-4 w-4" /> Stock Out
            </Button>
            {isAdmin && (
              <Button variant="secondary" onClick={() => { resetForm(); setMode('adjust'); }}>
                <SlidersHorizontal className="h-4 w-4" /> Adjust Stock
              </Button>
            )}
          </>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search SKU, product, reference, or reason..."
          />
          <SelectNative
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-44"
          >
            <option value="">All Movements</option>
            <option value="STOCK_IN">Stock In</option>
            <option value="STOCK_OUT">Stock Out</option>
            <option value="ADJUSTMENT_IN">Adjustment (+)</option>
            <option value="ADJUSTMENT_OUT">Adjustment (−)</option>
            <option value="SALE">Sale</option>
            <option value="SALE_REFUND">Sale Refund</option>
            <option value="INITIAL">Initial Balance</option>
          </SelectNative>
        </CardContent>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : transactions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ArrowLeftRight}
              title="No stock transactions yet"
              description="Record stock-in deliveries, stock-out removals, or sales to populate your audit ledger."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">Timestamp</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Change</th>
                    <th className="px-4 py-3 text-right">Before → After</th>
                    <th className="px-4 py-3">Reference / Reason</th>
                    <th className="px-4 py-3">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{t.product?.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{t.product?.sku}</p>
                      </td>
                      <td className="px-4 py-3"><TransactionTypeBadge type={t.type} /></td>
                      <td className={`px-4 py-3 text-right font-semibold tabular-nums ${t.quantityChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {t.quantityChange >= 0 ? `+${t.quantityChange}` : t.quantityChange}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground tabular-nums">
                        {t.quantityBefore} → <strong className="text-foreground">{t.quantityAfter}</strong>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-xs">
                        {t.reason || '—'}
                        {t.referenceNumber && <span className="ml-1 font-mono text-slate-600">[{t.referenceNumber}]</span>}
                      </td>
                      <td className="px-4 py-3 text-xs">{t.user?.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && (
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <Dialog open={Boolean(mode)} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {mode === 'stock_in' ? 'Record Stock In' : mode === 'stock_out' ? 'Record Stock Out' : 'Stock Adjustment'}
            </DialogTitle>
            <DialogDescription>
              All operations execute in an atomic PostgreSQL transaction and cannot produce negative stock.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Product *</Label>
              <SelectNative required value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — On hand: {p.currentStock} {p.unit}
                  </option>
                ))}
              </SelectNative>
              {selectedProduct && (
                <p className="text-xs text-muted-foreground">
                  Current stock: <strong>{selectedProduct.currentStock} {selectedProduct.unit}</strong>
                </p>
              )}
            </div>

            {mode === 'adjust' && (
              <div className="space-y-1.5">
                <Label>Adjustment direction</Label>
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
                  <Label>Unit cost (optional)</Label>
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

            {mode === 'stock_in' && (
              <div className="space-y-1.5">
                <Label>Supplier (optional)</Label>
                <SelectNative value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Default / Unspecified</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </SelectNative>
              </div>
            )}

            {(mode === 'stock_out' || mode === 'adjust') && (
              <div className="space-y-1.5">
                <Label>Reason *</Label>
                <Input
                  required
                  placeholder={mode === 'stock_out' ? 'e.g. Damaged, Expired, Internal use' : 'e.g. Cycle count reconciliation'}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Reference number (optional)</Label>
              <Input placeholder="PO-1042 / GRN-88" value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMode(null)}>Cancel</Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Movement
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
