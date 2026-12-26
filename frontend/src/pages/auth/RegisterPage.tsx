import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Loader2, ArrowRight } from 'lucide-react';
import { z } from 'zod';
import { registerFormSchema } from '@/validations/schemas';
import { authApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { getErrorMessage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label, SelectNative } from '@/components/ui/input';

type RegisterForm = z.infer<typeof registerFormSchema>;

export function RegisterPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { name: '', email: '', password: '', businessName: '', currency: 'USD' },
  });

  const onSubmit = async (values: RegisterForm) => {
    try {
      const session = await authApi.register(values);
      setSession(session);
      toast.success('Workspace created! Welcome to StockPilot.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create account'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-ivory-300 pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta-600">
          New Workspace
        </p>
        <h2 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.025em] text-charcoal-900">
          Open your ledger
        </h2>
        <p className="mt-1.5 text-sm text-charcoal-500">
          Create an isolated retail inventory workspace for your business.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" placeholder="Alex Morgan" {...register('name')} />
          {errors.name && <p className="text-xs text-terracotta-600">{errors.name.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Work email</Label>
          <Input id="email" type="email" placeholder="alex@yourstore.com" {...register('email')} />
          {errors.email && <p className="text-xs text-terracotta-600">{errors.email.message}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="businessName">Business name</Label>
            <Input id="businessName" placeholder="Harbor Goods Co." {...register('businessName')} />
            {errors.businessName && (
              <p className="text-xs text-terracotta-600">{errors.businessName.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="currency">Currency</Label>
            <SelectNative id="currency" {...register('currency')}>
              <option value="USD">USD</option>
              <option value="INR">INR</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="CAD">CAD</option>
              <option value="AUD">AUD</option>
            </SelectNative>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" placeholder="Min. 8 chars with letter & number" {...register('password')} />
          {errors.password && <p className="text-xs text-terracotta-600">{errors.password.message}</p>}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isSubmitting ? 'Creating workspace...' : 'Create workspace'}
          {!isSubmitting && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <div className="border-t border-ivory-300 pt-5 text-center text-sm text-charcoal-500">
        Already have a workspace?{' '}
        <Link to="/login" className="font-semibold text-forest-900 hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  );
}
