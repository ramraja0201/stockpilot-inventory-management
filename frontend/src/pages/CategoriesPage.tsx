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

const PRESET_COLORS = ['#2563EB', '#0D9488', '#7C3AED', '#EA580C', '#DB2777', '#475569', '#16A34A', '#CA8A04'];

export function CategoriesPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list(),
  });

  const form = useForm<CategoryForm>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: '', description: '', color: '#2563EB' },
  });

  const saveMutation = useMutation({
    mutationFn: (v: CategoryForm) =>
      editing ? categoryApi.update(editing.id, v) : categoryApi.create(v),
    onSuccess: () => {
      toast.success(editing ? 'Category updated.' : 'Category created.');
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

  const openCreate = () => {
    setEditing(null);
    form.reset({ name: '', description: '', color: '#2563EB' });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    form.reset({ name: cat.name, description: cat.description ?? '', color: cat.color });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Organize your product catalog. Categories in use are protected from accidental deletion."
        actions={
          isAdmin ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Category
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <Card><LoadingSkeleton rows={4} /></Card>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          description="Create categories to group products and analyze inventory distribution."
          action={isAdmin ? <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Category</Button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id} className="transition hover:shadow-card-hover">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white shadow-sm"
                      style={{ backgroundColor: cat.color }}
                    />
                    <h3 className="truncate font-semibold text-foreground">{cat.name}</h3>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(cat)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(cat)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
                <p className="mt-2 text-xs text-muted-foreground line-clamp-2 min-h-[32px]">
                  {cat.description || 'No description added.'}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="text-muted-foreground">Products assigned</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {cat._count?.products ?? 0}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'New Category'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Category name *</Label>
              <Input id="c-name" placeholder="e.g. Beverages" {...form.register('name')} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-desc">Description</Label>
              <Textarea id="c-desc" rows={2} {...form.register('description')} />
            </div>
            <div className="space-y-1.5">
              <Label>Accent color</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => form.setValue('color', hex)}
                    className={`h-7 w-7 rounded-full transition ring-offset-2 ${form.watch('color') === hex ? 'ring-2 ring-slate-900 scale-105' : 'hover:scale-105'}`}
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
                {editing ? 'Save' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete category?"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Categories with assigned products cannot be deleted.`}
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
