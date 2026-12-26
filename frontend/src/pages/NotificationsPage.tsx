import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Bell, CheckCheck, AlertTriangle, XCircle, ArrowDownLeft, ShoppingCart, Info } from 'lucide-react';
import { notificationApi } from '@/services/endpoints';
import { formatDateTime } from '@/lib/utils';
import { EmptyState, LoadingSkeleton, PageHeader, Pagination } from '@/components/common/SharedUI';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { NotificationType } from '@/types';

const iconMap: Record<NotificationType, React.ReactNode> = {
  OUT_OF_STOCK: <XCircle className="h-4 w-4 text-red-600" />,
  LOW_STOCK: <AlertTriangle className="h-4 w-4 text-amber-600" />,
  STOCK_IN: <ArrowDownLeft className="h-4 w-4 text-emerald-600" />,
  SALE_COMPLETED: <ShoppingCart className="h-4 w-4 text-blue-600" />,
  INVENTORY_CHANGE: <Info className="h-4 w-4 text-violet-600" />,
  SYSTEM: <Bell className="h-4 w-4 text-slate-600" />,
};

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data: res, isLoading } = useQuery({
    queryKey: ['notifications', { page, unreadOnly }],
    queryFn: () => notificationApi.list({ page, limit: 15, unreadOnly }),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      toast.success('All notifications marked as read.');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const items = res?.data ?? [];
  const meta = res?.meta;
  const unreadCount = meta?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Real-time low-stock alerts, out-of-stock warnings, deliveries, and completed sales."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant={unreadOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setUnreadOnly((v) => !v);
                setPage(1);
              }}
            >
              {unreadOnly ? 'Showing Unread' : `Unread Only (${unreadCount})`}
            </Button>
            <Button variant="outline" size="sm" disabled={unreadCount === 0} onClick={() => markAll.mutate()}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          </div>
        }
      />

      <Card>
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Bell}
              title="All caught up"
              description={unreadOnly ? 'No unread notifications right now.' : 'Notifications will appear here in real time.'}
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-border">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-4 p-4 transition ${n.isRead ? 'bg-white' : 'bg-blue-50/40'}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                      {iconMap[n.type]}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">{n.title}</p>
                        {!n.isRead && <span className="h-2 w-2 rounded-full bg-primary" />}
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">{n.message}</p>
                      <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                    </div>
                  </div>
                  {!n.isRead && (
                    <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {meta && <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />}
          </>
        )}
      </Card>
    </div>
  );
}
