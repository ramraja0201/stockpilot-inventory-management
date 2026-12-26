import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, ShoppingCart, Eye } from 'lucide-react';
import { saleApi } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  SaleStatusBadge,
  SearchBar,
} from '@/components/common/SharedUI';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SelectNative } from '@/components/ui/input';

export function SalesPage() {
  const { business } = useAuth();
  const currency = business?.currency ?? 'USD';
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 300);
  const [status, setStatus] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [page, setPage] = useState(1);

  const { data: res, isLoading } = useQuery({
    queryKey: ['sales', { page, search: debounced, status, paymentMethod }],
    queryFn: () =>
      saleApi.list({
        page,
        limit: 15,
        search: debounced || undefined,
        status: status || undefined,
        paymentMethod: paymentMethod || undefined,
      }),
  });

  const sales = res?.data ?? [];
  const meta = res?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Invoices"
        description="Process multi-item sales, print invoices, and manage cancellations or refunds."
        actions={
          <Button onClick={() => navigate('/sales/new')}>
            <Plus className="h-4 w-4" /> Create Sale
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search invoice # or customer..."
          />
          <div className="flex flex-wrap gap-2">
            <SelectNative value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-36">
              <option value="">All Status</option>
              <option value="COMPLETED">Completed</option>
              <option value="REFUNDED">Refunded</option>
              <option value="CANCELLED">Cancelled</option>
            </SelectNative>
            <SelectNative value={paymentMethod} onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }} className="w-40">
              <option value="">All Methods</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="OTHER">Other</option>
            </SelectNative>
          </div>
        </CardContent>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : sales.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ShoppingCart}
              title="No sales recorded"
              description="Create your first multi-item sale to automatically deduct inventory and generate an invoice."
              action={
                <Button onClick={() => navigate('/sales/new')}>
                  <Plus className="h-4 w-4" /> Create Sale
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">Invoice #</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-primary">
                        <Link to={`/sales/${s.id}`} className="hover:underline">{s.invoiceNumber}</Link>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(s.createdAt)}</td>
                      <td className="px-4 py-3.5">{s.customerName || 'Walk-in Customer'}</td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">{s.paymentMethod.replace('_', ' ')}</td>
                      <td className="px-4 py-3.5"><SaleStatusBadge status={s.status} /></td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">{formatCurrency(s.totalAmount, currency)}</td>
                      <td className="px-4 py-3.5 text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/sales/${s.id}`}>
                            <Eye className="h-4 w-4" /> View
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />}
          </>
        )}
      </Card>
    </div>
  );
}
