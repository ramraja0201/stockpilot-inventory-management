import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, Package, Pencil, Trash2, Eye, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { categoryApi, productApi, supplierApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { productFormSchema } from '@/validations/schemas';
import { formatCurrency, getErrorMessage } from '@/lib/utils';
import {
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  SearchBar,
  StockStatusBadge,
} from '@/components/common/SharedUI';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label, SelectNative, Textarea } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Product } from '@/types';

type ProductForm = z.infer<typeof productFormSchema>;

export function ProductsPage() {
  const { business, isAdmin } = useAuth();
  const currency = business?.currency ?? 'USD';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryId, setCategoryId] = useState('');
  const [stockStatus, setStockStatus] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list(),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => supplierApi.list(),
  });

  const { data: res, isLoading } = useQuery({
    queryKey: ['products', { page, search: debouncedSearch, categoryId, stockStatus, sortBy, sortOrder }],
    queryFn: () =>
      productApi.list({
        page,
        limit: 12,
        search: debouncedSearch || undefined,
        categoryId: categoryId || undefined,
        stockStatus,
        sortBy,
        sortOrder,
      }),
  });

  const form = useForm<ProductForm>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: '',
      sku: '',
      barcode: '',
      description: '',
      categoryId: '',
      supplierId: '',
      purchasePrice: 0,
      sellingPrice: 0,
      initialStock: 0,
      minStockThreshold: 5,
      safetyStock: 5,
      unit: 'pcs',
      imageUrl: '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (values: ProductForm) => {
      if (editing) {
        const { initialStock: _ignore, ...rest } = values;
        return productApi.update(editing.id, rest);
      }
      return productApi.create(values);
    },
    onSuccess: () => {
      toast.success(editing ? 'Product updated.' : 'Product added to catalog.');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['restock'] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => productApi.remove(id),
    onSuccess: (r) => {
      toast.success(r.message || 'Product removed.');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      sku: '',
      barcode: '',
      description: '',
      categoryId: categories[0]?.id ?? '',
      supplierId: '',
      purchasePrice: 0,
      sellingPrice: 0,
      initialStock: 0,
      minStockThreshold: 5,
      safetyStock: 5,
      unit: 'pcs',
      imageUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    form.reset({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode ?? '',
      description: p.description ?? '',
      categoryId: p.categoryId,
      supplierId: p.supplierId ?? '',
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
      initialStock: p.currentStock,
      minStockThreshold: p.minStockThreshold,
      safetyStock: p.safetyStock,
      unit: p.unit,
      imageUrl: p.imageUrl ?? '',
    });
    setModalOpen(true);
  };

  const products = res?.data ?? [];
  const meta = res?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Manage SKUs, pricing, stock thresholds, and supplier links."
        actions={
          isAdmin ? (
            <Button onClick={openCreate} disabled={categories.length === 0}>
              <Plus className="h-4 w-4" /> Add Product
            </Button>
          ) : null
        }
      />

      {categories.length === 0 && isAdmin && (
        <Card className="border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-800">
          Create at least one{' '}
          <Link to="/categories" className="font-semibold underline">
            category
          </Link>{' '}
          before adding products.
        </Card>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, SKU, or barcode..."
          />
          <div className="flex flex-wrap items-center gap-2">
            <SelectNative
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-40"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </SelectNative>

            <SelectNative
              value={stockStatus}
              onChange={(e) => {
                setStockStatus(e.target.value);
                setPage(1);
              }}
              className="w-36"
            >
              <option value="all">All Status</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </SelectNative>

            <SelectNative
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split(':') as [string, 'asc' | 'desc'];
                setSortBy(sb);
                setSortOrder(so);
              }}
              className="w-40"
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="name:asc">Name A–Z</option>
              <option value="quantity:asc">Stock: Low to High</option>
              <option value="quantity:desc">Stock: High to Low</option>
              <option value="sellingPrice:desc">Price: High to Low</option>
              <option value="sellingPrice:asc">Price: Low to High</option>
            </SelectNative>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : products.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Package}
              title="No products found"
              description={
                search || categoryId || stockStatus !== 'all'
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Add your first SKU to start tracking inventory and sales.'
              }
              action={
                isAdmin && categories.length > 0 && !search ? (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add Product
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Cost</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <Link to={`/products/${p.id}`} className="font-medium text-foreground hover:text-primary">
                          {p.name}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">
                          {p.sku}
                          {p.supplier ? ` • ${p.supplier.name}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.category?.color || '#2563EB' }} />
                          {p.category?.name}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-muted-foreground">
                        {formatCurrency(p.purchasePrice, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium tabular-nums">
                        {formatCurrency(p.sellingPrice, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <span className="font-semibold">{p.currentStock}</span>{' '}
                        <span className="text-xs text-muted-foreground">{p.unit}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <StockStatusBadge status={p.stockStatus} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" asChild title="View details">
                            <Link to={`/products/${p.id}`}>
                              <Eye className="h-4 w-4" />
                            </Link>
                          </Button>
                          {isAdmin && (
                            <>
                              <Button variant="ghost" size="icon" onClick={() => openEdit(p)} title="Edit">
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteTarget(p)}
                                title="Delete"
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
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

      {/* Product Create/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Product' : 'Add New Product'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Update product metadata and reorder thresholds. Use Inventory to adjust stock counts.'
                : 'Register a new SKU with pricing, category, supplier, and opening inventory.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-name">Product name *</Label>
                <Input id="p-name" placeholder="e.g. Organic Arabica Coffee 1kg" {...form.register('name')} />
                {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-sku">SKU *</Label>
                <Input id="p-sku" placeholder="e.g. BEV-1001" className="font-mono uppercase" {...form.register('sku')} />
                {form.formState.errors.sku && <p className="text-xs text-destructive">{form.formState.errors.sku.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-barcode">Barcode (optional)</Label>
                <Input id="p-barcode" placeholder="EAN / UPC" {...form.register('barcode')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-cat">Category *</Label>
                <SelectNative id="p-cat" {...form.register('categoryId')}>
                  <option value="">Select category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </SelectNative>
                {form.formState.errors.categoryId && <p className="text-xs text-destructive">{form.formState.errors.categoryId.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-sup">Supplier (optional)</Label>
                <SelectNative id="p-sup" {...form.register('supplierId')}>
                  <option value="">None</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </SelectNative>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-cost">Purchase price *</Label>
                <Input id="p-cost" type="number" step="0.01" min="0" {...form.register('purchasePrice')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-price">Selling price *</Label>
                <Input id="p-price" type="number" step="0.01" min="0" {...form.register('sellingPrice')} />
              </div>

              {!editing && (
                <div className="space-y-1.5">
                  <Label htmlFor="p-init">Opening stock</Label>
                  <Input id="p-init" type="number" min="0" {...form.register('initialStock')} />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="p-unit">Unit</Label>
                <Input id="p-unit" placeholder="pcs, kg, box, bottle" {...form.register('unit')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-min">Min stock threshold</Label>
                <Input id="p-min" type="number" min="0" {...form.register('minStockThreshold')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-safety">Safety stock buffer</Label>
                <Input id="p-safety" type="number" min="0" {...form.register('safetyStock')} />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-desc">Description</Label>
                <Textarea id="p-desc" rows={2} placeholder="Short product notes..." {...form.register('description')} />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-img">Image URL (optional)</Label>
                <Input id="p-img" type="url" placeholder="https://..." {...form.register('imageUrl')} />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? 'Save Changes' : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete product?"
        description={`Remove "${deleteTarget?.name}" (${deleteTarget?.sku})? If referenced by historical sales invoices, it will be safely archived instead.`}
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
