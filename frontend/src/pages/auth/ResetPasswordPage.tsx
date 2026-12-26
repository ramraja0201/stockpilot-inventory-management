import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { authApi } from '@/services/endpoints';
import { getErrorMessage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error('Reset token is missing from the URL.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token, password });
      toast.success('Password reset successfully. Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-ivory-300 pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta-600">
          Security Update
        </p>
        <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.025em] text-charcoal-900">
          Set new password
        </h2>
        <p className="mt-1.5 text-sm text-charcoal-500">
          Use at least 8 characters including letters and numbers.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input id="confirm" type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading || !token}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Update password
        </Button>
        <p className="text-center text-sm text-charcoal-500">
          <Link to="/login" className="text-forest-900 font-medium hover:underline">
            Return to sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
