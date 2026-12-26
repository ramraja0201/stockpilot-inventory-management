import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Save } from 'lucide-react';
import { businessApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/SharedUI';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, SelectNative } from '@/components/ui/input';

export function SettingsPage() {
  const { business, refreshSession } = useAuth();
  const [form, setForm] = useState({
    name: '',
    currency: 'USD',
    taxRate: '0',
    invoicePrefix: 'INV',
    defaultSafetyStock: '5',
    defaultLeadTimeDays: '7',
    email: '',
    phone: '',
    address: '',
  });

  useEffect(() => {
    if (business) {
      setForm({
        name: business.name,
        currency: business.currency,
        taxRate: String(business.taxRate),
        invoicePrefix: business.invoicePrefix,
        defaultSafetyStock: String(business.defaultSafetyStock),
        defaultLeadTimeDays: String(business.defaultLeadTimeDays),
        email: business.email ?? '',
        phone: business.phone ?? '',
        address: business.address ?? '',
      });
    }
  }, [business]);

  const mutation = useMutation({
    mutationFn: () =>
      businessApi.update({
        name: form.name,
        currency: form.currency,
        taxRate: Number(form.taxRate),
        invoicePrefix: form.invoicePrefix.toUpperCase(),
        defaultSafetyStock: Number(form.defaultSafetyStock),
        defaultLeadTimeDays: Number(form.defaultLeadTimeDays),
        email: form.email || undefined,
        phone: form.phone || undefined,
        address: form.address || undefined,
      }),
    onSuccess: async () => {
      await refreshSession();
      toast.success('Business settings saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="Business Settings" description="Configure invoice branding, tax rates, currency, and restock engine defaults." />

      <Card>
        <CardHeader>
          <CardTitle>Organization Profile</CardTitle>
          <CardDescription>Displayed on printed invoices and reports</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Business name</Label>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Currency</Label>
                <SelectNative value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="CAD">CAD ($)</option>
                  <option value="AUD">AUD ($)</option>
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label>Default Tax Rate (%)</Label>
                <Input type="number" step="0.01" min="0" max="100" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Invoice Prefix</Label>
                <Input maxLength={10} value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-1.5">
                <Label>Contact Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Address</Label>
                <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Default Safety Stock (units)</Label>
                <Input type="number" min="0" value={form.defaultSafetyStock} onChange={(e) => setForm({ ...form, defaultSafetyStock: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Default Supplier Lead Time (days)</Label>
                <Input type="number" min="1" value={form.defaultLeadTimeDays} onChange={(e) => setForm({ ...form, defaultLeadTimeDays: e.target.value })} />
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Settings
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
