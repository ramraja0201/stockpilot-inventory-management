import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, Truck, Pencil, Trash2, Mail, Phone, Clock, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { supplierApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { supplierFormSchema } from '@/validations/schemas';
import { useDebounce } from '@/hooks/useDebounce';
import { getErrorMessage } from '@/lib/utils';
import { ConfirmDialog, EmptyState, LoadingSkeleton, PageHeader, SearchBar } from '@/components/common/SharedUI';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Supplier } from '@/types';

type SupplierForm = z.infer<typeof supplierFormSchema>;

export function SuppliersPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 300);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);

  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ['suppliers', debounced],
    queryFn: () => supplierApi.list(debounced || undefined),
  });

  const form = useForm<SupplierForm>({
    resolver: zodResolver(supplierFormSchema),
    defaultValues: { name: '', contactPerson: '', email: '', phone: '', address: '', notes: '', leadTimeDays: 7 },
  });

  const saveMutation = useMutation({
    mutationFn: (v: SupplierForm) =>
      editing ? supplierApi.update(editing.id, v) : supplierApi.create(v),
    onSuccess: () => {
      toast.success(editing ? 'Supplier updated.' : 'Supplier added.');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => supplierApi.remove(id),
    onSuccess: () => {
      toast.success('Supplier deleted.');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({ name: '', contactPerson: '', email: '', phone: '', address: '', notes: '', leadTimeDays: 7 });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    form.reset({
      name: s.name,
      contactPerson: s.contactPerson ?? '',
      email: s.email ?? '',
      phone: s.phone ?? '',
      address: s.address ?? '',
      notes: s.notes ?? '',
      leadTimeDays: s.leadTimeDays,
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        description="Manage vendor contacts, lead times, and purchase relationships."
        actions={
          isAdmin ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Supplier
            </Button>
          ) : null
        }
      />

      <Card>
        <CardContent className="p-4">
          <SearchBar value={search} onChange={setSearch} placeholder="Search suppliers by name or contact..." />
        </CardContent>
      </Card>

      {isLoading ? (
        <Card><LoadingSkeleton rows={4} /></Card>
      ) : suppliers.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No suppliers found"
          description="Add suppliers to track lead times for Smart Restock Intelligence and purchase history."
          action={isAdmin ? <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Supplier</Button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((s) => (
            <Card key={s.id} className="transition hover:shadow-card-hover">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/suppliers/${s.id}`} className="font-semibold text-foreground hover:text-primary truncate block">
                      {s.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{s.contactPerson || 'No primary contact'}</p>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(s)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(s)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  {s.email && (
                    <p className="flex items-center gap-2 truncate"><Mail className="h-3.5 w-3.5" /> {s.email}</p>
                  )}
                  {s.phone && (
                    <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" /> {s.phone}</p>
                  )}
                  <p className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5" /> Lead time: <strong className="text-foreground">{s.leadTimeDays} days</strong>
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="text-muted-foreground">{s._count?.products ?? 0} linked product(s)</span>
                  <Link to={`/suppliers/${s.id}`} className="font-medium text-primary hover:underline">
                    View history →
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Supplier' : 'Add Supplier'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="s-name">Supplier name *</Label>
                <Input id="s-name" {...form.register('name')} />
                {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-cp">Contact person</Label>
                <Input id="s-cp" {...form.register('contactPerson')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-lead">Lead time (days)</Label>
                <Input id="s-lead" type="number" min="1" {...form.register('leadTimeDays')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-email">Email</Label>
                <Input id="s-email" type="email" {...form.register('email')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-phone">Phone</Label>
                <Input id="s-phone" {...form.register('phone')} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="s-addr">Address</Label>
                <Input id="s-addr" {...form.register('address')} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="s-notes">Notes</Label>
                <Textarea id="s-notes" rows={2} {...form.register('notes')} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? 'Save Changes' : 'Create Supplier'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete supplier?"
        description={`Remove "${deleteTarget?.name}"? Associated products will remain in your catalog with supplier unlinked.`}
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
