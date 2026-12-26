import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Minus, Plus, Trash2, Receipt, Loader2 } from 'lucide-react';
import { productApi, saleApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, getErrorMessage } from '@/lib/utils';
import { PageHeader, ProductThumbnail, SearchBar } from '@/components/common/SharedUI';
import { Button } from '@/components/ui/button';
import { Input, Label, SelectNative, Textarea } from '@/components/ui/input';
import type { DiscountType, PaymentMethod, Product } from '@/types';

interface CartLine {
  product: Product;
  quantity: number;
  unitPrice: number;
}

export function CreateSalePage() {
  const { business } = useAuth();
  const currency = business?.currency ?? 'USD';
  const taxRate = business?.taxRate ?? 0;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('AMOUNT');
  const [discountValue, setDiscountValue] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CARD');
  const [notes, setNotes] = useState('');

  const { data: productsRes } = useQuery({
    queryKey: ['products', 'pos-catalog'],
    queryFn: () => productApi.list({ page: 1, limit: 100 }),
  });

  const filteredProducts = useMemo(() => {
    const items = productsRes?.data ?? [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  }, [productsRes, search]);

  const addToCart = (product: Product) => {
    if (product.currentStock <= 0) {
      toast.error(`${product.name} is out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.currentStock) {
          toast.error(`Only ${product.currentStock} ${product.unit} available.`);
          return prev;
        }
        return prev.map((l) => (l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { product, quantity: 1, unitPrice: product.sellingPrice }];
    });
  };

  const stepQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const next = l.quantity + delta;
          if (next <= 0) return null;
          if (next > l.product.currentStock) {
            toast.warning(`Max available: ${l.product.currentStock}`);
            return { ...l, quantity: l.product.currentStock };
          }
          return { ...l, quantity: next };
        })
        .filter((x): x is CartLine => x !== null)
    );
  };

  const removeLine = (productId: string) => setCart((prev) => prev.filter((l) => l.product.id !== productId));

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
    const dVal = Math.max(0, Number(discountValue) || 0);
    const discountAmount =
      discountType === 'PERCENT'
        ? Math.min(subtotal, (subtotal * Math.min(100, dVal)) / 100)
        : Math.min(subtotal, dVal);
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = (taxable * taxRate) / 100;
    return { subtotal, discountAmount, taxAmount, total: taxable + taxAmount };
  }, [cart, discountType, discountValue, taxRate]);

  const saleMutation = useMutation({
    mutationFn: () =>
      saleApi.create({
        customerName: customerName || undefined,
        customerEmail: customerEmail || undefined,
        customerPhone: customerPhone || undefined,
        discountType,
        discountValue: Number(discountValue) || 0,
        paymentMethod,
        notes: notes || undefined,
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity, unitPrice: l.unitPrice })),
      }),
    onSuccess: (sale) => {
      toast.success(`Receipt ${sale.invoiceNumber} issued and stock deducted!`);
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['restock'] });
      navigate(`/sales/${sale.id}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <Link to="/sales" className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-forest-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Sales Register
      </Link>

      <PageHeader
        eyebrow="Point of Sale"
        title="New Counter Sale"
        description="Tap products to add them to the receipt ticket. Stock balances deduct atomically on checkout."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Visual Product Tile Grid */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <SearchBar value={search} onChange={setSearch} placeholder="Search SKU or product name..." className="sm:max-w-md" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((p) => {
              const outOfStock = p.currentStock <= 0;
              const inCart = cart.find((l) => l.product.id === p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(p)}
                  className={`group flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                    inCart
                      ? 'border-forest-900 bg-forest-50 shadow-editorial'
                      : 'border-ivory-300 bg-ivory-50 hover:border-forest-900/40 hover:shadow-editorial'
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <ProductThumbnail name={p.name} imageUrl={p.imageUrl} accentColor={p.category?.color} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-charcoal-900">{p.name}</p>
                    <p className="font-mono text-[10px] text-charcoal-500">
                      {p.sku} ·{' '}
                      <span className={outOfStock ? 'text-terracotta-600 font-bold' : ''}>
                        {outOfStock ? 'Out of stock' : `${p.currentStock} left`}
                      </span>
                    </p>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-forest-900 tabular-nums">
                        {formatCurrency(p.sellingPrice, currency)}
                      </span>
                      {inCart && (
                        <span className="rounded-full bg-forest-900 px-2 py-0.5 font-mono text-[10px] font-bold text-ivory-50">
                          ×{inCart.quantity}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pinned Editorial Paper Receipt Ticket */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-xl border border-ivory-400 bg-ivory-50 shadow-receipt">
            <div className="bg-forest-900 px-5 py-4 text-ivory-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-terracotta-500" />
                <span className="font-display text-sm font-bold tracking-tight">Sale Ticket</span>
              </div>
              <span className="font-mono text-[11px] text-sage-200">
                {cart.reduce((s, l) => s + l.quantity, 0)} item(s)
              </span>
            </div>

            <div className="p-5 space-y-4">
              {/* Line items */}
              {cart.length === 0 ? (
                <div className="rounded-md border border-dashed border-ivory-400 py-8 text-center text-xs text-charcoal-500">
                  Select products from the catalogue to start this ticket.
                </div>
              ) : (
                <div className="divide-y divide-ivory-300 max-h-[260px] overflow-y-auto pr-1">
                  {cart.map((line) => (
                    <div key={line.product.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-charcoal-900">{line.product.name}</p>
                        <p className="font-mono text-[10px] text-charcoal-500">
                          {formatCurrency(line.unitPrice, currency)} ea
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => stepQty(line.product.id, -1)}
                          className="h-6 w-6 rounded border border-ivory-300 flex items-center justify-center hover:bg-ivory-200"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">{line.quantity}</span>
                        <button
                          type="button"
                          onClick={() => stepQty(line.product.id, 1)}
                          className="h-6 w-6 rounded border border-ivory-300 flex items-center justify-center hover:bg-ivory-200"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeLine(line.product.id)}
                          className="ml-1 text-charcoal-400 hover:text-terracotta-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="receipt-divider h-px" />

              {/* Customer & Payment */}
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <Label className="text-[10px]">Customer</Label>
                  <Input placeholder="Walk-in Customer" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[10px]">Discount Type</Label>
                    <SelectNative value={discountType} onChange={(e) => setDiscountType(e.target.value as DiscountType)} className="h-8 text-xs">
                      <option value="AMOUNT">Fixed ({currency})</option>
                      <option value="PERCENT">Percent (%)</option>
                    </SelectNative>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Value</Label>
                    <Input type="number" min="0" step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className="h-8 text-xs" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Payment Method</Label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['CARD', 'CASH', 'UPI', 'BANK_TRANSFER'] as PaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`rounded border py-1.5 text-[10px] font-semibold transition ${
                          paymentMethod === m
                            ? 'border-forest-900 bg-forest-900 text-ivory-50'
                            : 'border-ivory-300 bg-ivory-100 text-charcoal-600 hover:bg-ivory-200'
                        }`}
                      >
                        {m === 'BANK_TRANSFER' ? 'Bank' : m}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Notes</Label>
                  <Textarea rows={1} placeholder="Optional invoice note" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[36px] text-xs" />
                </div>
              </div>

              <div className="receipt-divider h-px" />

              {/* Totals */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-charcoal-500">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal, currency)}</span>
                </div>
                <div className="flex justify-between text-charcoal-500">
                  <span>Discount</span>
                  <span className="font-mono text-forest-800 tabular-nums">−{formatCurrency(totals.discountAmount, currency)}</span>
                </div>
                <div className="flex justify-between text-charcoal-500">
                  <span>Tax ({taxRate}%)</span>
                  <span className="font-mono tabular-nums">{formatCurrency(totals.taxAmount, currency)}</span>
                </div>
                <div className="flex items-baseline justify-between pt-2 border-t border-ivory-300">
                  <span className="font-display text-sm font-bold text-charcoal-900">Total Due</span>
                  <span className="font-display text-2xl font-bold text-forest-900 tabular-nums">
                    {formatCurrency(totals.total, currency)}
                  </span>
                </div>
              </div>

              <Button
                variant="highlight"
                size="lg"
                className="w-full"
                disabled={cart.length === 0 || saleMutation.isPending}
                onClick={() => saleMutation.mutate()}
              >
                {saleMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Complete Sale · {formatCurrency(totals.total, currency)}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
