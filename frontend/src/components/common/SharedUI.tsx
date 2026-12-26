import React from 'react';
import { LucideIcon, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn, getInitials } from '@/lib/utils';
import type { SaleStatus, StockStatus, TransactionType } from '@/types';

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-ivory-300 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-terracotta-600">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-charcoal-900 sm:text-[28px] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-charcoal-500">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-ivory-400 bg-ivory-100/70 px-6 py-12 text-center">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-full border border-ivory-300 bg-ivory-50 text-forest-900">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-display text-sm font-bold text-charcoal-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-charcoal-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative w-full sm:max-w-xs', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-400" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-9 pr-8"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-charcoal-400 hover:text-charcoal-900"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1 && total === 0) return null;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t border-ivory-300 bg-ivory-100/50 px-5 py-3 text-xs">
      <span className="text-charcoal-500">
        Showing page <strong className="font-semibold text-charcoal-900">{page}</strong> of{' '}
        <strong className="font-semibold text-charcoal-900">{Math.max(1, totalPages)}</strong> —{' '}
        <span className="tabular-nums">{total}</span> record{total === 1 ? '' : 's'}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function StockStatusBadge({ status }: { status: StockStatus }) {
  if (status === 'OUT_OF_STOCK') {
    return (
      <Badge variant="danger">
        <span className="h-1.5 w-1.5 rounded-full bg-terracotta-600" />
        Out of stock
      </Badge>
    );
  }
  if (status === 'LOW_STOCK') {
    return (
      <Badge variant="warning">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
        Low stock
      </Badge>
    );
  }
  return (
    <Badge variant="success">
      <span className="h-1.5 w-1.5 rounded-full bg-forest-900" />
      In stock
    </Badge>
  );
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  if (status === 'CANCELLED') return <Badge variant="danger">Cancelled</Badge>;
  if (status === 'REFUNDED') return <Badge variant="warning">Refunded</Badge>;
  return <Badge variant="success">Completed</Badge>;
}

export function TransactionTypeBadge({ type }: { type: TransactionType }) {
  const map: Record<
    TransactionType,
    { label: string; variant: 'success' | 'danger' | 'warning' | 'default' | 'neutral' | 'sage' }
  > = {
    INITIAL: { label: 'Opening', variant: 'neutral' },
    STOCK_IN: { label: 'Stock In', variant: 'success' },
    STOCK_OUT: { label: 'Stock Out', variant: 'danger' },
    ADJUSTMENT_IN: { label: 'Adjust (+)', variant: 'sage' },
    ADJUSTMENT_OUT: { label: 'Adjust (−)', variant: 'warning' },
    SALE: { label: 'Sale', variant: 'default' },
    SALE_REFUND: { label: 'Refund', variant: 'warning' },
  };
  const cfg = map[type] ?? { label: type, variant: 'neutral' };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' }) {
  const map = {
    CRITICAL: 'danger',
    HIGH: 'warning',
    MEDIUM: 'sage',
    LOW: 'neutral',
  } as const;
  return <Badge variant={map[priority]}>{priority}</Badge>;
}

export function StockMeter({
  current,
  min,
  className,
}: {
  current: number;
  min: number;
  className?: string;
}) {
  const ceiling = Math.max(min * 3, current, 10);
  const pct = Math.min(100, Math.round((current / ceiling) * 100));
  const color =
    current <= 0
      ? 'bg-terracotta-600'
      : current <= min
      ? 'bg-amber-600'
      : 'bg-forest-800';

  return (
    <div className={cn('h-1.5 w-20 overflow-hidden rounded-full bg-ivory-200', className)}>
      <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ProductThumbnail({
  name,
  imageUrl,
  accentColor,
  size = 'md',
}: {
  name: string;
  imageUrl?: string | null;
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm'
      ? 'h-9 w-9 text-[11px] rounded-md'
      : size === 'lg'
      ? 'h-36 w-full text-2xl rounded-t-lg'
      : 'h-11 w-11 text-xs rounded-md';

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={cn(dims, 'shrink-0 border border-ivory-300 object-cover bg-ivory-200')}
      />
    );
  }

  return (
    <div
      className={cn(
        dims,
        'relative flex shrink-0 items-center justify-center border border-ivory-300 bg-ivory-200/80 font-display font-bold tracking-tight text-forest-900 overflow-hidden'
      )}
    >
      <span
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ backgroundColor: accentColor || '#163A2E' }}
      />
      <span>{getInitials(name)}</span>
    </div>
  );
}

export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full animate-pulse rounded-md bg-ivory-200" />
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="pt-1">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
