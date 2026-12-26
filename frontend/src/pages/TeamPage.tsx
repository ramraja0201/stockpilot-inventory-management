import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Users, Trash2, Loader2 } from 'lucide-react';
import { memberApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate, getErrorMessage, getInitials } from '@/lib/utils';
import { ConfirmDialog, LoadingSkeleton, PageHeader } from '@/components/common/SharedUI';
import { Badge, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, SelectNative } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { BusinessMember, MemberRole } from '@/types';

export function TeamPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<MemberRole>('STAFF');
  const [removeTarget, setRemoveTarget] = useState<BusinessMember | null>(null);

  const { data: members = [], isLoading } = useQuery({ queryKey: ['members'], queryFn: memberApi.list });

  const addMutation = useMutation({
    mutationFn: () => memberApi.add({ name, email, password: password || undefined, role }),
    onSuccess: () => {
      toast.success('Team member added.');
      queryClient.invalidateQueries({ queryKey: ['members'] });
      setAddOpen(false);
      setName(''); setEmail(''); setPassword(''); setRole('STAFF');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { role?: MemberRole; isActive?: boolean } }) => memberApi.update(id, data),
    onSuccess: () => { toast.success('Member updated.'); queryClient.invalidateQueries({ queryKey: ['members'] }); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => memberApi.remove(id),
    onSuccess: () => { toast.success('Member removed.'); queryClient.invalidateQueries({ queryKey: ['members'] }); setRemoveTarget(null); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Team & Access"
        description="Manage workspace members and assign ADMIN or STAFF roles enforced at the API layer."
        actions={<Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add Member</Button>}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-sage-200 bg-forest-50 p-4 text-xs">
          <Badge variant="success">ADMIN</Badge>
          <p className="mt-2 text-charcoal-600">Full access to catalogue, adjustments, refunds, team permissions, audit logs, and store settings.</p>
        </div>
        <div className="rounded-lg border border-ivory-300 bg-ivory-100 p-4 text-xs">
          <Badge variant="neutral">STAFF</Badge>
          <p className="mt-2 text-charcoal-600">Operational access to browse products, run counter sales, record stock-in/out, and monitor alerts.</p>
        </div>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? <LoadingSkeleton rows={4} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ivory-300 bg-ivory-100/80 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-300">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-900 text-xs font-semibold text-ivory-100">
                          {getInitials(m.user.name)}
                        </div>
                        <div>
                          <p className="font-semibold text-charcoal-900">
                            {m.user.name} {m.userId === user?.id && <span className="text-xs font-normal text-charcoal-400">(You)</span>}
                          </p>
                          <p className="text-xs text-charcoal-500">{m.user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <SelectNative value={m.role} onChange={(e) => updateMutation.mutate({ id: m.id, data: { role: e.target.value as MemberRole } })} className="h-8 w-28 text-xs">
                        <option value="ADMIN">ADMIN</option>
                        <option value="STAFF">STAFF</option>
                      </SelectNative>
                    </td>
                    <td className="px-4 py-3.5"><Badge variant={m.isActive ? 'success' : 'danger'}>{m.isActive ? 'Active' : 'Suspended'}</Badge></td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-charcoal-500">{formatDate(m.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      {m.userId !== user?.id && (
                        <Button variant="ghost" size="icon" className="text-charcoal-400 hover:text-terracotta-600" onClick={() => setRemoveTarget(m)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> Add Team Member</DialogTitle>
            <DialogDescription>Invite an existing user or create a new staff account.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); addMutation.mutate(); }} className="space-y-4">
            <div className="space-y-1.5"><Label>Full name *</Label><Input required value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Email *</Label><Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Temporary password (new users)</Label><Input type="password" minLength={8} placeholder="Min. 8 chars" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <SelectNative value={role} onChange={(e) => setRole(e.target.value as MemberRole)}>
                <option value="STAFF">STAFF</option>
                <option value="ADMIN">ADMIN</option>
              </SelectNative>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={addMutation.isPending}>{addMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Add Member</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
        title="Remove member?"
        description={`Revoke ${removeTarget?.user.name}'s access to this store workspace?`}
        confirmLabel="Remove"
        destructive
        loading={removeMutation.isPending}
        onConfirm={() => removeTarget && removeMutation.mutate(removeTarget.id)}
      />
    </div>
  );
}
