import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { auditApi } from '@/services/endpoints';
import { formatDateTime } from '@/lib/utils';
import { EmptyState, LoadingSkeleton, PageHeader, Pagination } from '@/components/common/SharedUI';
import { Badge, Card } from '@/components/ui/card';
import { SelectNative } from '@/components/ui/input';

export function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState('');

  const { data: res, isLoading } = useQuery({
    queryKey: ['audit-logs', { page, entityType }],
    queryFn: () => auditApi.list({ page, limit: 25, entityType: entityType || undefined }),
  });

  const logs = res?.data ?? [];
  const meta = res?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit Logs"
        description="Immutable security and operational event trail for your workspace."
        actions={
          <SelectNative value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} className="w-44">
            <option value="">All Entities</option>
            <option value="Product">Product</option>
            <option value="Inventory">Inventory</option>
            <option value="Sale">Sale</option>
            <option value="Category">Category</option>
            <option value="Supplier">Supplier</option>
            <option value="BusinessMember">Team Member</option>
            <option value="Business">Business</option>
          </SelectNative>
        }
      />

      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : logs.length === 0 ? (
          <div className="p-6"><EmptyState icon={ClipboardList} title="No audit events" description="Workspace activity logs will appear here." /></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ivory-300 bg-ivory-100/80 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal-500">
                    <th className="px-5 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-5 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-300">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-ivory-100/50">
                      <td className="px-5 py-3 font-mono text-[11px] text-charcoal-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                      <td className="px-4 py-3"><Badge variant="sage">{log.action}</Badge></td>
                      <td className="px-4 py-3 text-xs font-medium">{log.entityType}</td>
                      <td className="px-4 py-3 text-xs">{log.user?.name}</td>
                      <td className="px-5 py-3 font-mono text-[11px] text-charcoal-500 max-w-md truncate">{log.details ? JSON.stringify(log.details) : '—'}</td>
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
