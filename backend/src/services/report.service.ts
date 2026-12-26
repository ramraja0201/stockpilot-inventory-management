import { SaleStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { toCsv } from '../utils/csv';

function resolveDateRange(range?: string, startDate?: string, endDate?: string) {
  const now = new Date();
  let start: Date;
  let end: Date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (startDate && endDate) {
    start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  switch (range) {
    case 'daily':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      break;
    case 'weekly':
      start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      start.setHours(0, 0, 0, 0);
      break;
    case 'monthly':
    default:
      start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
      start.setHours(0, 0, 0, 0);
      break;
  }

  return { start, end };
}

export async function getSalesReport(
  businessId: string,
  opts: { range?: string; startDate?: string; endDate?: string }
) {
  const { start, end } = resolveDateRange(opts.range, opts.startDate, opts.endDate);

  const sales = await prisma.sale.findMany({
    where: {
      businessId,
      createdAt: { gte: start, lte: end },
    },
    include: { items: true, user: { select: { name: true } } },
    orderBy: { createdAt: 'asc' },
  });

  const completed = sales.filter((s) => s.status === SaleStatus.COMPLETED);
  const totalRevenue = completed.reduce((acc, s) => acc + Number(s.totalAmount), 0);
  const totalDiscounts = completed.reduce((acc, s) => acc + Number(s.discountAmount), 0);
  const totalTax = completed.reduce((acc, s) => acc + Number(s.taxAmount), 0);
  const totalCost = completed.reduce(
    (acc, s) => acc + s.items.reduce((itemAcc, it) => itemAcc + Number(it.unitCost) * it.quantity, 0),
    0
  );
  const estimatedGrossProfit = totalRevenue - totalTax - totalCost;

  const byDay = new Map<string, { date: string; revenue: number; profit: number; orders: number }>();
  const byPayment = new Map<string, { method: string; amount: number; count: number }>();
  const productPerf = new Map<
    string,
    { productId: string; name: string; sku: string; unitsSold: number; revenue: number; profit: number }
  >();

  for (const sale of completed) {
    const dayKey = sale.createdAt.toISOString().slice(0, 10);
    const saleCost = sale.items.reduce((a, it) => a + Number(it.unitCost) * it.quantity, 0);
    const saleProfit = Number(sale.totalAmount) - Number(sale.taxAmount) - saleCost;

    const dayRow = byDay.get(dayKey) ?? { date: dayKey, revenue: 0, profit: 0, orders: 0 };
    dayRow.revenue = Number((dayRow.revenue + Number(sale.totalAmount)).toFixed(2));
    dayRow.profit = Number((dayRow.profit + saleProfit).toFixed(2));
    dayRow.orders += 1;
    byDay.set(dayKey, dayRow);

    const payRow = byPayment.get(sale.paymentMethod) ?? {
      method: sale.paymentMethod,
      amount: 0,
      count: 0,
    };
    payRow.amount = Number((payRow.amount + Number(sale.totalAmount)).toFixed(2));
    payRow.count += 1;
    byPayment.set(sale.paymentMethod, payRow);

    for (const item of sale.items) {
      const pRow = productPerf.get(item.productId) ?? {
        productId: item.productId,
        name: item.productNameSnapshot,
        sku: item.skuSnapshot,
        unitsSold: 0,
        revenue: 0,
        profit: 0,
      };
      pRow.unitsSold += item.quantity;
      pRow.revenue = Number((pRow.revenue + Number(item.lineTotal)).toFixed(2));
      pRow.profit = Number(
        (pRow.profit + (Number(item.unitPrice) - Number(item.unitCost)) * item.quantity).toFixed(2)
      );
      productPerf.set(item.productId, pRow);
    }
  }

  return {
    period: { startDate: start.toISOString(), endDate: end.toISOString() },
    summary: {
      totalOrders: completed.length,
      cancelledOrRefunded: sales.length - completed.length,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      averageOrderValue: completed.length ? Number((totalRevenue / completed.length).toFixed(2)) : 0,
      totalDiscounts: Number(totalDiscounts.toFixed(2)),
      totalTax: Number(totalTax.toFixed(2)),
      estimatedCost: Number(totalCost.toFixed(2)),
      estimatedGrossProfit: Number(estimatedGrossProfit.toFixed(2)),
    },
    timeline: Array.from(byDay.values()),
    byPaymentMethod: Array.from(byPayment.values()),
    productPerformance: Array.from(productPerf.values()).sort((a, b) => b.revenue - a.revenue),
    sales: sales.map((s) => ({
      id: s.id,
      invoiceNumber: s.invoiceNumber,
      customerName: s.customerName,
      totalAmount: Number(s.totalAmount),
      discountAmount: Number(s.discountAmount),
      taxAmount: Number(s.taxAmount),
      paymentMethod: s.paymentMethod,
      status: s.status,
      createdBy: s.user.name,
      createdAt: s.createdAt,
    })),
  };
}

export async function getInventoryValuationReport(businessId: string) {
  const products = await prisma.product.findMany({
    where: { businessId, isActive: true },
    include: {
      category: { select: { name: true, color: true } },
      supplier: { select: { name: true } },
      inventory: { select: { quantity: true } },
    },
    orderBy: { name: 'asc' },
  });

  let totalCostValue = 0;
  let totalRetailValue = 0;
  let totalUnits = 0;

  const items = products.map((p) => {
    const qty = p.inventory?.quantity ?? 0;
    const costValue = Number((qty * Number(p.purchasePrice)).toFixed(2));
    const retailValue = Number((qty * Number(p.sellingPrice)).toFixed(2));
    totalCostValue += costValue;
    totalRetailValue += retailValue;
    totalUnits += qty;

    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category.name,
      supplier: p.supplier?.name ?? '—',
      quantity: qty,
      minStockThreshold: p.minStockThreshold,
      unit: p.unit,
      purchasePrice: Number(p.purchasePrice),
      sellingPrice: Number(p.sellingPrice),
      costValue,
      retailValue,
      potentialMargin: Number((retailValue - costValue).toFixed(2)),
      status: qty === 0 ? 'OUT_OF_STOCK' : qty <= p.minStockThreshold ? 'LOW_STOCK' : 'IN_STOCK',
    };
  });

  return {
    summary: {
      totalSkus: items.length,
      totalUnits,
      totalCostValue: Number(totalCostValue.toFixed(2)),
      totalRetailValue: Number(totalRetailValue.toFixed(2)),
      potentialGrossProfit: Number((totalRetailValue - totalCostValue).toFixed(2)),
      lowStockCount: items.filter((i) => i.status === 'LOW_STOCK').length,
      outOfStockCount: items.filter((i) => i.status === 'OUT_OF_STOCK').length,
    },
    items,
  };
}

export async function exportReportCsv(
  businessId: string,
  type: 'sales' | 'inventory' | 'low_stock' | 'transactions',
  opts: { range?: string; startDate?: string; endDate?: string }
) {
  if (type === 'sales') {
    const report = await getSalesReport(businessId, opts);
    return {
      filename: `stockpilot-sales-report.csv`,
      csv: toCsv(
        ['Invoice', 'Date', 'Customer', 'Payment Method', 'Status', 'Discount', 'Tax', 'Total', 'Staff'],
        report.sales.map((s) => [
          s.invoiceNumber,
          new Date(s.createdAt).toISOString().slice(0, 10),
          s.customerName ?? 'Walk-in Customer',
          s.paymentMethod,
          s.status,
          s.discountAmount.toFixed(2),
          s.taxAmount.toFixed(2),
          s.totalAmount.toFixed(2),
          s.createdBy,
        ])
      ),
    };
  }

  if (type === 'inventory' || type === 'low_stock') {
    const report = await getInventoryValuationReport(businessId);
    const rows =
      type === 'low_stock' ? report.items.filter((i) => i.status !== 'IN_STOCK') : report.items;
    return {
      filename: `stockpilot-${type}-report.csv`,
      csv: toCsv(
        ['SKU', 'Product', 'Category', 'Supplier', 'Quantity', 'Unit', 'Min Threshold', 'Purchase Price', 'Selling Price', 'Cost Value', 'Retail Value', 'Status'],
        rows.map((i) => [
          i.sku,
          i.name,
          i.category,
          i.supplier,
          i.quantity,
          i.unit,
          i.minStockThreshold,
          i.purchasePrice.toFixed(2),
          i.sellingPrice.toFixed(2),
          i.costValue.toFixed(2),
          i.retailValue.toFixed(2),
          i.status,
        ])
      ),
    };
  }

  const { start, end } = resolveDateRange(opts.range, opts.startDate, opts.endDate);
  const transactions = await prisma.stockTransaction.findMany({
    where: { businessId, createdAt: { gte: start, lte: end } },
    include: {
      product: { select: { name: true, sku: true } },
      user: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 2000,
  });

  return {
    filename: 'stockpilot-stock-movements.csv',
    csv: toCsv(
      ['Date', 'SKU', 'Product', 'Type', 'Change', 'Before', 'After', 'Reference', 'Reason', 'User'],
      transactions.map((t) => [
        t.createdAt.toISOString(),
        t.product.sku,
        t.product.name,
        t.type,
        t.quantityChange,
        t.quantityBefore,
        t.quantityAfter,
        t.referenceNumber ?? '',
        t.reason ?? '',
        t.user.name,
      ])
    ),
  };
}
