import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Save } from 'lucide-react';
import { authApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/SharedUI';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export function ProfilePage() {
  const { user, role, business, refreshSession } = useAuth();
  const [name, setName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => { if (user) setName(user.name); }, [user]);

  const mutation = useMutation({
    mutationFn: () => authApi.updateProfile({ name, ...(newPassword ? { currentPassword, newPassword } : {}) }),
    onSuccess: async () => { await refreshSession(); setCurrentPassword(''); setNewPassword(''); toast.success('Profile updated.'); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader eyebrow="Account" title="My Profile" description="Manage your personal display name and password." />

      <Card>
        <CardHeader className="border-b border-ivory-300">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{user?.name}</CardTitle>
              <CardDescription>{user?.email} · {business?.name}</CardDescription>
            </div>
            <Badge variant={role === 'ADMIN' ? 'success' : 'neutral'}>{role}</Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="space-y-4">
            <div className="space-y-1.5"><Label>Full name</Label><Input required value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="border-t border-ivory-300 pt-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-charcoal-500">Change Password (optional)</p>
              <div className="space-y-1.5"><Label>Current password</Label><Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>New password</Label><Input type="password" minLength={8} placeholder="Min. 8 chars with letter & number" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
            </div>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Update Profile
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
