import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'blue' | 'emerald' | 'amber' | 'red' | 'slate' | 'forest' | 'terracotta' | 'sage';
  trend?: { value: string; positive?: boolean };
  onClick?: () => void;
}

const accentBar = {
  blue: 'bg-forest-900',
  forest: 'bg-forest-900',
  emerald: 'bg-sage-600',
  sage: 'bg-sage-600',
  amber: 'bg-terracotta-500',
  red: 'bg-terracotta-600',
  terracotta: 'bg-terracotta-600',
  slate: 'bg-charcoal-600',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'forest',
  trend,
  onClick,
}: StatCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'group relative overflow-hidden rounded-lg border border-ivory-300 bg-ivory-50 p-5 transition-all',
        onClick && 'cursor-pointer hover:border-forest-900/35 hover:shadow-editorial-md'
      )}
    >
      <div className={cn('h-0.5 w-8 rounded-full mb-3.5 transition-all group-hover:w-12', accentBar[tone])} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-charcoal-500">
            {title}
          </p>
          <p className="mt-1.5 font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-charcoal-900 tabular-nums truncate">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 text-xs text-charcoal-500 truncate">{subtitle}</p>
          )}
          {trend && (
            <div
              className={cn(
                'mt-2 inline-flex items-center gap-1 text-xs font-semibold',
                trend.positive ? 'text-forest-700' : 'text-terracotta-600'
              )}
            >
              {trend.positive ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              <span>{trend.value}</span>
            </div>
          )}
        </div>
        <Icon className="h-4 w-4 shrink-0 text-charcoal-400 transition group-hover:text-forest-900" />
      </div>
    </div>
  );
}
