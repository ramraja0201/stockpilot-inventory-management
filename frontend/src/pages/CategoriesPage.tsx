import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, Tags, Pencil, Trash2, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { categoryApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { categoryFormSchema } from '@/validations/schemas';
import { getErrorMessage } from '@/lib/utils';
import { ConfirmDialog, EmptyState, LoadingSkeleton, PageHeader } from '@/components/common/SharedUI';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Category } from '@/types';

type CategoryForm = z.infer<typeof categoryFormSchema>;

const PRESET_COLORS = ['#163A2E', '#5D7B6B', '#C95B2B', '#8C6239', '#496356', '#72766F', '#27614D', '#A5451D'];

export function CategoriesPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const { data: categories = [], isLoading } = useQuery({ queryKey: ['categories'], queryFn: () => categoryApi.list() });

  const form = useForm<CategoryForm>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: '', description: '', color: '#163A2E' },
  });

  const saveMutation = useMutation({
    mutationFn: (v: CategoryForm) => (editing ? categoryApi.update(editing.id, v) : categoryApi.create(v)),
    onSuccess: () => {
      toast.success(editing ? 'Department updated.' : 'Department created.');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => categoryApi.remove(id),
    onSuccess: () => {
      toast.success('Category deleted.');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openCreate = () => { setEditing(null); form.reset({ name: '', description: '', color: '#163A2E' }); setModalOpen(true); };
  const openEdit = (cat: Category) => { setEditing(cat); form.reset({ name: cat.name, description: cat.description ?? '', color: cat.color }); setModalOpen(true); };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taxonomy"
        title="Departments & Categories"
        description="Organize catalogue items. Categories assigned to products are protected against accidental removal."
        actions={isAdmin ? <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Category</Button> : null}
      />

      {isLoading ? (
        <Card><LoadingSkeleton rows={4} /></Card>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories created"
          description="Create departments to organize your retail catalogue and track valuation share."
          action={isAdmin ? <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Category</Button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id} className="overflow-hidden transition hover:border-forest-900/35 hover:shadow-editorial-md">
              <div className="h-1" style={{ backgroundColor: cat.color || '#163A2E' }} />
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-charcoal-900 truncate">{cat.name}</h3>
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(cat)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-charcoal-400 hover:text-terracotta-600" onClick={() => setDeleteTarget(cat)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-charcoal-500 line-clamp-2 min-h-[32px]">
                  {cat.description || 'No description added.'}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-ivory-300 pt-3 text-xs">
                  <span className="text-charcoal-500">Assigned SKUs</span>
                  <span className="font-mono font-bold text-forest-900 tabular-nums">{cat._count?.products ?? 0}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit Category' : 'New Category'}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Category name *</Label>
              <Input id="c-name" placeholder="e.g. Pantry & Dry Goods" {...form.register('name')} />
              {form.formState.errors.name && <p className="text-xs text-terracotta-600">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-1.5"><Label htmlFor="c-desc">Description</Label><Textarea id="c-desc" rows={2} {...form.register('description')} /></div>
            <div className="space-y-1.5">
              <Label>Swatch color</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => form.setValue('color', hex)}
                    className={`h-7 w-7 rounded-full transition ring-offset-2 ring-offset-ivory-50 ${form.watch('color') === hex ? 'ring-2 ring-forest-900 scale-105' : 'hover:scale-105'}`}
                    style={{ backgroundColor: hex }}
                    aria-label={hex}
                  />
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? 'Save Changes' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete category?"
        description={`Delete "${deleteTarget?.name}"? Categories with assigned products cannot be removed.`}
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
