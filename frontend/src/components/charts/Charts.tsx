import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import { formatCurrency } from '@/lib/utils';

const tooltipStyle = {
  backgroundColor: '#FDFCFA',
  border: '1px solid #D8CEBC',
  borderRadius: '8px',
  boxShadow: '0 6px 20px -6px rgba(22, 58, 46, 0.12)',
  fontSize: '12px',
  color: '#1E211D',
};

export function SalesTrendChart({
  data,
  currency = 'USD',
}: {
  data: Array<{ date: string; revenue: number; orders: number }>;
  currency?: string;
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  }));

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="forestWash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#163A2E" stopOpacity={0.14} />
              <stop offset="95%" stopColor="#163A2E" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="2 4" stroke="#E2DACB" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#72766F' }}
            axisLine={{ stroke: '#E2DACB' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#72766F' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}`}
            width={48}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string) =>
              name === 'revenue' ? [formatCurrency(value, currency), 'Revenue'] : [value, 'Orders']
            }
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#163A2E"
            strokeWidth={2}
            fill="url(#forestWash)"
            activeDot={{ r: 4, fill: '#C95B2B', stroke: '#FDFCFA', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function InventoryDistributionList({
  data,
  currency = 'USD',
}: {
  data: Array<{ name: string; color: string; value: number; quantity: number; products?: number }>;
  currency?: string;
}) {
  if (!data.length) {
    return (
      <p className="py-6 text-center text-xs text-charcoal-500">
        Add products to inspect category allocation.
      </p>
    );
  }
  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
  const palette = ['#163A2E', '#5D7B6B', '#C95B2B', '#8FA496', '#72766F'];

  return (
    <div className="space-y-3.5">
      {data.map((cat, idx) => {
        const pct = Math.round((cat.value / total) * 100);
        const barColor = palette[idx % palette.length];
        return (
          <div key={cat.name} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-charcoal-900 truncate">{cat.name}</span>
              <span className="shrink-0 font-mono text-[11px] text-charcoal-600 tabular-nums">
                {formatCurrency(cat.value, currency)} · {pct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-ivory-200">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${Math.max(2, pct)}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function RevenueBarChart({
  data,
  currency = 'USD',
}: {
  data: Array<{ date: string; revenue: number; profit: number }>;
  currency?: string;
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  }));

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={3}>
          <CartesianGrid strokeDasharray="2 4" stroke="#E2DACB" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#72766F' }} axisLine={{ stroke: '#E2DACB' }} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#72766F' }} axisLine={false} tickLine={false} width={52} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(val: number, name: string) => [
              formatCurrency(val, currency),
              name === 'revenue' ? 'Revenue' : 'Est. Gross Profit',
            ]}
          />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
          <Bar dataKey="revenue" name="Revenue" fill="#163A2E" radius={[3, 3, 0, 0]} maxBarSize={24} />
          <Bar dataKey="profit" name="Est. Gross Profit" fill="#769283" radius={[3, 3, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
