import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, Package, Pencil, Trash2, Eye, Loader2, LayoutGrid, List } from 'lucide-react';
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
  ProductThumbnail,
  SearchBar,
  StockMeter,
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

const STATUS_TABS = [
  { id: 'all', label: 'All Items' },
  { id: 'in_stock', label: 'In Stock' },
  { id: 'low_stock', label: 'Low Stock' },
  { id: 'out_of_stock', label: 'Out of Stock' },
];

export function ProductsPage() {
  const { business, isAdmin } = useAuth();
  const currency = business?.currency ?? 'USD';
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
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

  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: () => categoryApi.list() });
  const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers'], queryFn: () => supplierApi.list() });

  const { data: res, isLoading } = useQuery({
    queryKey: ['products', { page, search: debouncedSearch, categoryId, stockStatus, sortBy, sortOrder }],
    queryFn: () =>
      productApi.list({
        page,
        limit: viewMode === 'grid' ? 12 : 12,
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
      name: '', sku: '', barcode: '', description: '', categoryId: '', supplierId: '',
      purchasePrice: 0, sellingPrice: 0, initialStock: 0, minStockThreshold: 5, safetyStock: 5, unit: 'pcs', imageUrl: '',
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
      toast.success(editing ? 'Catalogue item updated.' : 'Product added to catalogue.');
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
      name: '', sku: '', barcode: '', description: '', categoryId: categories[0]?.id ?? '', supplierId: '',
      purchasePrice: 0, sellingPrice: 0, initialStock: 0, minStockThreshold: 5, safetyStock: 5, unit: 'pcs', imageUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    form.reset({
      name: p.name, sku: p.sku, barcode: p.barcode ?? '', description: p.description ?? '',
      categoryId: p.categoryId, supplierId: p.supplierId ?? '', purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice, initialStock: p.currentStock, minStockThreshold: p.minStockThreshold,
      safetyStock: p.safetyStock, unit: p.unit, imageUrl: p.imageUrl ?? '',
    });
    setModalOpen(true);
  };

  const products = res?.data ?? [];
  const meta = res?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Merchandising & SKUs"
        title="Inventory Catalogue"
        description="Browse products, inspect availability meters, manage retail pricing, and link preferred suppliers."
        actions={
          isAdmin ? (
            <Button onClick={openCreate} disabled={categories.length === 0}>
              <Plus className="h-4 w-4" /> Add Product
            </Button>
          ) : null
        }
      />

      {categories.length === 0 && isAdmin && (
        <div className="rounded-lg border border-terracotta-600/25 bg-terracotta-50 px-4 py-3 text-xs text-terracotta-700">
          Create at least one{' '}
          <Link to="/categories" className="font-semibold underline">category</Link>{' '}
          before adding products to your catalogue.
        </div>
      )}

      {/* Editorial Filter & View Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => { setStockStatus(t.id); setPage(1); }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition border ${
                  stockStatus === t.id
                    ? 'border-forest-900 bg-forest-900 text-ivory-50'
                    : 'border-ivory-300 bg-ivory-50 text-charcoal-600 hover:border-forest-900/30 hover:text-charcoal-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-ivory-300 bg-ivory-50 p-0.5">
              <button
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium transition ${
                  viewMode === 'table' ? 'bg-forest-900 text-ivory-50' : 'text-charcoal-500 hover:text-charcoal-900'
                }`}
                aria-label="Table view"
              >
                <List className="h-3.5 w-3.5" /> Table
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium transition ${
                  viewMode === 'grid' ? 'bg-forest-900 text-ivory-50' : 'text-charcoal-500 hover:text-charcoal-900'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Grid
              </button>
            </div>
          </div>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <SearchBar
              value={search}
              onChange={(v) => { setSearch(v); setPage(1); }}
              placeholder="Search product name, SKU, or barcode..."
            />
            <div className="flex flex-wrap items-center gap-2">
              <SelectNative
                value={categoryId}
                onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
                className="w-40"
              >
                <option value="">All Categories</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </SelectNative>

              <SelectNative
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [sb, so] = e.target.value.split(':') as [string, 'asc' | 'desc'];
                  setSortBy(sb);
                  setSortOrder(so);
                }}
                className="w-44"
              >
                <option value="createdAt:desc">Newest added</option>
                <option value="name:asc">Name A–Z</option>
                <option value="quantity:asc">Stock: Low to High</option>
                <option value="quantity:desc">Stock: High to Low</option>
                <option value="sellingPrice:desc">Price: High to Low</option>
                <option value="sellingPrice:asc">Price: Low to High</option>
              </SelectNative>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Catalogue Content */}
      {isLoading ? (
        <Card><LoadingSkeleton rows={6} /></Card>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products match your filter"
          description={
            search || categoryId || stockStatus !== 'all'
              ? 'Try clearing your search or selecting a different stock status.'
              : 'Add your first product SKU to populate the retail catalogue.'
          }
          action={
            isAdmin && categories.length > 0 && !search ? (
              <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Product</Button>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p) => (
              <Card key={p.id} className="group flex flex-col overflow-hidden transition hover:border-forest-900/35 hover:shadow-editorial-md">
                <Link to={`/products/${p.id}`} className="block relative">
                  <ProductThumbnail
                    name={p.name}
                    imageUrl={p.imageUrl}
                    accentColor={p.category?.color || '#163A2E'}
                    size="lg"
                  />
                  <div className="absolute right-2.5 top-2.5">
                    <StockStatusBadge status={p.stockStatus} />
                  </div>
                </Link>
                <CardContent className="flex flex-1 flex-col p-4">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-charcoal-500">
                    {p.sku} · {p.category?.name}
                  </p>
                  <Link
                    to={`/products/${p.id}`}
                    className="mt-1 font-display text-sm font-bold text-charcoal-900 hover:text-forest-900 line-clamp-2"
                  >
                    {p.name}
                  </Link>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="font-mono text-charcoal-600 tabular-nums">
                      {p.currentStock} {p.unit}
                    </span>
                    <StockMeter current={p.currentStock} min={p.minStockThreshold} />
                  </div>
                  <div className="mt-auto pt-3.5 flex items-center justify-between border-t border-ivory-300 mt-3.5">
                    <div>
                      <span className="block text-[10px] text-charcoal-400">Retail</span>
                      <span className="font-display text-base font-bold text-charcoal-900 tabular-nums">
                        {formatCurrency(p.sellingPrice, currency)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                        <Link to={`/products/${p.id}`}><Eye className="h-3.5 w-3.5" /></Link>
                      </Button>
                      {isAdmin && (
                        <>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(p)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-charcoal-400 hover:text-terracotta-600" onClick={() => setDeleteTarget(p)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {meta && (
            <Card className="overflow-hidden">
              <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
            </Card>
          )}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ivory-300 bg-ivory-100/80 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                  <th className="px-5 py-3">Item & SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Cost</th>
                  <th className="px-4 py-3 text-right">Retail Price</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-300">
                {products.map((p) => (
                  <tr key={p.id} className="transition hover:bg-ivory-100/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <ProductThumbnail name={p.name} imageUrl={p.imageUrl} accentColor={p.category?.color} size="sm" />
                        <div className="min-w-0">
                          <Link to={`/products/${p.id}`} className="font-semibold text-charcoal-900 hover:text-forest-900 truncate block">
                            {p.name}
                          </Link>
                          <p className="font-mono text-[11px] text-charcoal-500">
                            {p.sku}{p.supplier ? ` · ${p.supplier.name}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-charcoal-700 whitespace-nowrap">
                      {p.category?.name}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-charcoal-500 tabular-nums">
                      {formatCurrency(p.purchasePrice, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-charcoal-900 tabular-nums">
                      {formatCurrency(p.sellingPrice, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <span className="font-mono text-xs font-semibold text-charcoal-900 tabular-nums">
                          {p.currentStock} <span className="font-normal text-charcoal-500">{p.unit}</span>
                        </span>
                        <StockMeter current={p.currentStock} min={p.minStockThreshold} />
                      </div>
                    </td>
                    <td className="px-4 py-3"><StockStatusBadge status={p.stockStatus} /></td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" asChild title="Inspect">
                          <Link to={`/products/${p.id}`}><Eye className="h-4 w-4" /></Link>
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
                              className="text-charcoal-400 hover:text-terracotta-600"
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
          {meta && <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />}
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Catalogue Item' : 'New Catalogue Item'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Modify item details and reorder thresholds. Use the Ledger to adjust live stock.'
                : 'Register a new SKU with category, supplier, retail price, and opening stock.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-name">Product name *</Label>
                <Input id="p-name" placeholder="e.g. Organic Arabica Coffee 1kg" {...form.register('name')} />
                {form.formState.errors.name && <p className="text-xs text-terracotta-600">{form.formState.errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-sku">SKU *</Label>
                <Input id="p-sku" placeholder="e.g. BEV-1001" className="font-mono uppercase" {...form.register('sku')} />
                {form.formState.errors.sku && <p className="text-xs text-terracotta-600">{form.formState.errors.sku.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-barcode">Barcode</Label>
                <Input id="p-barcode" placeholder="EAN / UPC" {...form.register('barcode')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-cat">Category *</Label>
                <SelectNative id="p-cat" {...form.register('categoryId')}>
                  <option value="">Select category...</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-sup">Supplier</Label>
                <SelectNative id="p-sup" {...form.register('supplierId')}>
                  <option value="">Unassigned</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-cost">Purchase cost *</Label>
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
                <Input id="p-unit" placeholder="pcs, kg, bottle" {...form.register('unit')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-min">Min threshold</Label>
                <Input id="p-min" type="number" min="0" {...form.register('minStockThreshold')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-safety">Safety buffer</Label>
                <Input id="p-safety" type="number" min="0" {...form.register('safetyStock')} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-desc">Description</Label>
                <Textarea id="p-desc" rows={2} {...form.register('description')} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-img">Product image URL</Label>
                <Input id="p-img" type="url" placeholder="https://..." {...form.register('imageUrl')} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? 'Save Changes' : 'Add to Catalogue'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Remove catalogue item?"
        description={`Remove "${deleteTarget?.name}" (${deleteTarget?.sku})? Items linked to historical invoices are safely archived instead of deleted.`}
        confirmLabel="Remove"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
