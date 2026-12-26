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
  OUT_OF_STOCK: <XCircle className="h-4 w-4 text-terracotta-600" />,
  LOW_STOCK: <AlertTriangle className="h-4 w-4 text-amber-700" />,
  STOCK_IN: <ArrowDownLeft className="h-4 w-4 text-forest-800" />,
  SALE_COMPLETED: <ShoppingCart className="h-4 w-4 text-sage-700" />,
  INVENTORY_CHANGE: <Info className="h-4 w-4 text-charcoal-600" />,
  SYSTEM: <Bell className="h-4 w-4 text-charcoal-600" />,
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
    onSuccess: () => { toast.success('All alerts marked as read.'); queryClient.invalidateQueries({ queryKey: ['notifications'] }); },
  });

  const items = res?.data ?? [];
  const meta = res?.meta;
  const unreadCount = meta?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Alerts"
        title="Notifications"
        description="Real-time low-stock warnings, stockout alerts, deliveries, and completed sales."
        actions={
          <>
            <Button variant={unreadOnly ? 'default' : 'outline'} size="sm" onClick={() => { setUnreadOnly((v) => !v); setPage(1); }}>
              {unreadOnly ? 'Showing Unread' : `Unread (${unreadCount})`}
            </Button>
            <Button variant="outline" size="sm" disabled={unreadCount === 0} onClick={() => markAll.mutate()}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={Bell} title="All caught up" description={unreadOnly ? 'No unread alerts right now.' : 'Real-time store notifications will appear here.'} />
          </div>
        ) : (
          <>
            <div className="divide-y divide-ivory-300">
              {items.map((n) => (
                <div key={n.id} className={`flex items-start justify-between gap-4 p-5 transition ${n.isRead ? 'bg-ivory-50' : 'bg-forest-50/70'}`}>
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ivory-300 bg-ivory-50">
                      {iconMap[n.type]}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-charcoal-900">{n.title}</p>
                        {!n.isRead && <span className="h-2 w-2 rounded-full bg-terracotta-600" />}
                      </div>
                      <p className="mt-0.5 text-xs text-charcoal-600 leading-relaxed">{n.message}</p>
                      <p className="mt-1 font-mono text-[10px] text-charcoal-400">{formatDateTime(n.createdAt)}</p>
                    </div>
                  </div>
                  {!n.isRead && (
                    <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)}>Mark read</Button>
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
