import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { authApi } from '@/services/endpoints';
import { getErrorMessage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setSubmitted(true);
      if (res.data?.devResetToken) setDevToken(res.data.devResetToken);
      toast.success('Reset instructions processed.');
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
          Account Recovery
        </p>
        <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.025em] text-charcoal-900">
          Reset password
        </h2>
        <p className="mt-1.5 text-sm text-charcoal-500">
          Enter your account email and we will generate a secure reset link.
        </p>
      </div>

      {submitted ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-sage-200 bg-forest-50 p-4 text-sm text-forest-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest-700" />
            <div>
              <p className="font-semibold">Check your inbox</p>
              <p className="mt-1 text-xs text-charcoal-600">
                If an account exists for <strong>{email}</strong>, a reset link has been sent.
              </p>
            </div>
          </div>
          {devToken && (
            <div className="rounded-lg border border-ivory-300 bg-ivory-100 p-3 text-xs text-charcoal-700">
              <p className="font-semibold">Local development reset link:</p>
              <Link to={`/reset-password?token=${devToken}`} className="mt-1 block break-all text-forest-900 underline">
                Continue to Reset Password
              </Link>
            </div>
          )}
          <Button asChild variant="outline" className="w-full">
            <Link to="/login">
              <ArrowLeft className="h-4 w-4" /> Back to sign in
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              type="email"
              required
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Send reset link
          </Button>
          <div className="text-center">
            <Link to="/login" className="inline-flex items-center gap-1 text-sm text-charcoal-500 hover:text-forest-900">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
