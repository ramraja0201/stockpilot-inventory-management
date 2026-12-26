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
import { Badge, Card, CardContent } from '@/components/ui/card';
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
    mutationFn: (v: SupplierForm) => (editing ? supplierApi.update(editing.id, v) : supplierApi.create(v)),
    onSuccess: () => {
      toast.success(editing ? 'Supplier profile updated.' : 'Supplier added.');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => supplierApi.remove(id),
    onSuccess: () => {
      toast.success('Supplier removed.');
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
      name: s.name, contactPerson: s.contactPerson ?? '', email: s.email ?? '',
      phone: s.phone ?? '', address: s.address ?? '', notes: s.notes ?? '', leadTimeDays: s.leadTimeDays,
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vendor Directory"
        title="Suppliers"
        description="Structured supplier profiles, contact details, delivery lead times, and associated SKUs."
        actions={isAdmin ? <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Supplier</Button> : null}
      />

      <Card><CardContent className="p-3.5"><SearchBar value={search} onChange={setSearch} placeholder="Search vendors or contacts..." /></CardContent></Card>

      {isLoading ? (
        <Card><LoadingSkeleton rows={4} /></Card>
      ) : suppliers.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No supplier dossiers yet"
          description="Add vendors to link products and power lead-time-aware restock calculations."
          action={isAdmin ? <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Supplier</Button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((s) => (
            <Card key={s.id} className="overflow-hidden transition hover:border-forest-900/35 hover:shadow-editorial-md">
              <div className="h-1 bg-sage-500" />
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/suppliers/${s.id}`} className="font-display text-base font-bold text-charcoal-900 hover:text-forest-900 truncate block">
                      {s.name}
                    </Link>
                    <p className="text-xs text-charcoal-500">{s.contactPerson || 'Primary contact not set'}</p>
                  </div>
                  <Badge variant="sage"><Clock className="h-3 w-3" /> {s.leadTimeDays}d lead</Badge>
                </div>

                <div className="space-y-1.5 text-xs text-charcoal-600 border-y border-ivory-300 py-3">
                  <p className="flex items-center gap-2 truncate"><Mail className="h-3.5 w-3.5 text-charcoal-400" /> {s.email || '—'}</p>
                  <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-charcoal-400" /> {s.phone || '—'}</p>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-charcoal-500">
                    <strong className="text-charcoal-900">{s._count?.products ?? 0}</strong> linked SKUs
                  </span>
                  <div className="flex items-center gap-1">
                    <Link to={`/suppliers/${s.id}`} className="font-semibold text-forest-900 hover:underline mr-2">
                      Profile →
                    </Link>
                    {isAdmin && (
                      <>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(s)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-charcoal-400 hover:text-terracotta-600" onClick={() => setDeleteTarget(s)}>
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
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? 'Edit Supplier Profile' : 'New Supplier Profile'}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="s-name">Supplier name *</Label>
                <Input id="s-name" {...form.register('name')} />
                {form.formState.errors.name && <p className="text-xs text-terracotta-600">{form.formState.errors.name.message}</p>}
              </div>
              <div className="space-y-1.5"><Label htmlFor="s-cp">Contact person</Label><Input id="s-cp" {...form.register('contactPerson')} /></div>
              <div className="space-y-1.5"><Label htmlFor="s-lead">Lead time (days)</Label><Input id="s-lead" type="number" min="1" {...form.register('leadTimeDays')} /></div>
              <div className="space-y-1.5"><Label htmlFor="s-email">Email</Label><Input id="s-email" type="email" {...form.register('email')} /></div>
              <div className="space-y-1.5"><Label htmlFor="s-phone">Phone</Label><Input id="s-phone" {...form.register('phone')} /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="s-addr">Address</Label><Input id="s-addr" {...form.register('address')} /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="s-notes">Notes</Label><Textarea id="s-notes" rows={2} {...form.register('notes')} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? 'Save Profile' : 'Add Supplier'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete supplier?"
        description={`Remove "${deleteTarget?.name}"? Associated products will remain in the catalogue unlinked.`}
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
