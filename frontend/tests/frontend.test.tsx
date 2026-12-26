import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { formatCurrency, getErrorMessage, getInitials } from '../src/lib/utils';
import { PriorityBadge, SaleStatusBadge, StockStatusBadge } from '../src/components/common/SharedUI';
import { StatCard } from '../src/components/common/StatCard';
import { LoginPage } from '../src/pages/auth/LoginPage';
import { AuthProvider } from '../src/contexts/AuthContext';

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AuthProvider>{ui}</AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Frontend utilities', () => {
  it('formats currency safely', () => {
    expect(formatCurrency(1234.5, 'USD')).toBe('$1,234.50');
    expect(formatCurrency(null, 'USD')).toBe('$0.00');
  });

  it('extracts API error messages cleanly', () => {
    expect(getErrorMessage({ response: { data: { message: 'SKU already exists' } } })).toBe('SKU already exists');
    expect(getErrorMessage(new Error('Network error'))).toBe('Network error');
  });

  it('computes initials', () => {
    expect(getInitials('Alex Morgan')).toBe('AM');
    expect(getInitials('')).toBe('SP');
  });
});

describe('Reusable UI components', () => {
  it('renders status badges accurately', () => {
    render(
      <div>
        <StockStatusBadge status="IN_STOCK" />
        <StockStatusBadge status="LOW_STOCK" />
        <StockStatusBadge status="OUT_OF_STOCK" />
        <SaleStatusBadge status="REFUNDED" />
        <PriorityBadge priority="CRITICAL" />
      </div>
    );
    expect(screen.getByText('In stock')).toBeInTheDocument();
    expect(screen.getByText('Low stock')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByText('Refunded')).toBeInTheDocument();
    expect(screen.getByText('CRITICAL')).toBeInTheDocument();
  });

  it('renders StatCard with values and subtitle', () => {
    render(
      <StatCard
        title="Total Products"
        value="42"
        subtitle="Across 5 categories"
        icon={Package}
      />
    );
    expect(screen.getByText('Total Products')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('Across 5 categories')).toBeInTheDocument();
  });

  it('renders LoginPage form inputs and submit button', () => {
    renderWithProviders(<LoginPage />);
    expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create a business account/i })).toBeInTheDocument();
  });
});
