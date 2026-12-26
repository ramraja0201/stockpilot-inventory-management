import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Trash2, ShoppingBag, Loader2 } from 'lucide-react';
import { productApi, saleApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, getErrorMessage } from '@/lib/utils';
import { PageHeader, SearchBar } from '@/components/common/SharedUI';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { product, quantity: 1, unitPrice: product.sellingPrice }];
    });
  };

  const updateLineQty = (productId: string, qty: number) => {
    setCart((prev) =>
      prev.map((l) => {
        if (l.product.id !== productId) return l;
        const clamped = Math.max(1, Math.min(l.product.currentStock, qty || 1));
        if (qty > l.product.currentStock) {
          toast.warning(`Capped at available stock (${l.product.currentStock}).`);
        }
        return { ...l, quantity: clamped };
      })
    );
  };

  const removeLine = (productId: string) => {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
    const dVal = Math.max(0, Number(discountValue) || 0);
    const discountAmount =
      discountType === 'PERCENT'
        ? Math.min(subtotal, (subtotal * Math.min(100, dVal)) / 100)
        : Math.min(subtotal, dVal);
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = (taxable * taxRate) / 100;
    const total = taxable + taxAmount;
    return { subtotal, discountAmount, taxAmount, total };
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
        items: cart.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      }),
    onSuccess: (sale) => {
      toast.success(`Invoice ${sale.invoiceNumber} created and stock updated!`);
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
    <div className="space-y-6">
      <Link to="/sales" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to Sales
      </Link>

      <PageHeader
        title="Create New Sale"
        description="Add multiple products to an invoice. Stock balances are atomically validated and deducted."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Product Picker */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Catalog Picker</CardTitle>
            <CardDescription>Click a product to add it to the invoice</CardDescription>
            <div className="pt-2">
              <SearchBar value={search} onChange={setSearch} placeholder="Search name or SKU..." className="sm:max-w-full" />
            </div>
          </CardHeader>
          <CardContent className="max-h-[540px] overflow-y-auto space-y-2">
            {filteredProducts.map((p) => {
              const outOfStock = p.currentStock <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(p)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-white p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {p.sku} • <span className={outOfStock ? 'text-red-600 font-semibold' : ''}>{p.currentStock} {p.unit} in stock</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold tabular-nums">{formatCurrency(p.sellingPrice, currency)}</span>
                    <Plus className="h-4 w-4 text-primary" />
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Invoice Builder */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-primary" /> Invoice Summary ({cart.length} line{cart.length === 1 ? '' : 's'})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {cart.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                Select products from the catalog on the left to build this invoice.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-slate-50 text-left text-xs font-medium text-muted-foreground">
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 w-24">Qty</th>
                      <th className="px-3 py-2 text-right">Price</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-2 py-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {cart.map((line) => (
                      <tr key={line.product.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-foreground">{line.product.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">Avail: {line.product.currentStock}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <Input
                            type="number"
                            min={1}
                            max={line.product.currentStock}
                            value={line.quantity}
                            onChange={(e) => updateLineQty(line.product.id, Number(e.target.value))}
                            className="h-8 w-20 text-center tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatCurrency(line.unitPrice, currency)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                          {formatCurrency(line.unitPrice * line.quantity, currency)}
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeLine(line.product.id)}
                            className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Customer name</Label>
                <Input placeholder="Walk-in Customer" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Email (optional)</Label>
                <Input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Phone (optional)</Label>
                <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Discount type</Label>
                <SelectNative value={discountType} onChange={(e) => setDiscountType(e.target.value as DiscountType)}>
                  <option value="AMOUNT">Fixed Amount ({currency})</option>
                  <option value="PERCENT">Percentage (%)</option>
                </SelectNative>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Discount value</Label>
                <Input type="number" min="0" step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Payment method</Label>
                <SelectNative value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
                  <option value="CARD">Card</option>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER">Other</option>
                </SelectNative>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Invoice notes</Label>
              <Textarea rows={2} placeholder="Optional delivery or payment notes..." value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <div className="rounded-lg bg-slate-50 p-4 space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(totals.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Discount</span>
                <span className="tabular-nums text-emerald-600">−{formatCurrency(totals.discountAmount, currency)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Tax ({taxRate}%)</span>
                <span className="tabular-nums">{formatCurrency(totals.taxAmount, currency)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-foreground">
                <span>Total Due</span>
                <span className="tabular-nums">{formatCurrency(totals.total, currency)}</span>
              </div>
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={cart.length === 0 || saleMutation.isPending}
              onClick={() => saleMutation.mutate()}
            >
              {saleMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Complete Sale & Deduct Stock ({formatCurrency(totals.total, currency)})
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
