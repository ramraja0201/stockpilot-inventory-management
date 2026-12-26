import { SaleStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { getRestockRecommendations } from './restock.service';

export async function getDashboardOverview(businessId: string) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const fourteenDaysAgo = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [products, completedSalesMonth, recentTransactions, recentSales, topSellingRaw, restock] =
    await Promise.all([
      prisma.product.findMany({
        where: { businessId, isActive: true },
        include: {
          category: { select: { id: true, name: true, color: true } },
          inventory: { select: { quantity: true } },
        },
      }),
      prisma.sale.findMany({
        where: {
          businessId,
          status: SaleStatus.COMPLETED,
          createdAt: { gte: fourteenDaysAgo < startOfMonth ? fourteenDaysAgo : startOfMonth },
        },
        select: { id: true, totalAmount: true, createdAt: true },
      }),
      prisma.stockTransaction.findMany({
        where: { businessId },
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
          user: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      prisma.sale.findMany({
        where: { businessId },
        include: { user: { select: { name: true } }, _count: { select: { items: true } } },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.saleItem.groupBy({
        by: ['productId', 'productNameSnapshot', 'skuSnapshot'],
        where: {
          sale: { businessId, status: SaleStatus.COMPLETED },
        },
        _sum: { quantity: true, lineTotal: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
      getRestockRecommendations(businessId, 30),
    ]);

  let totalInventoryQty = 0;
  let totalInventoryValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  const categoryMap = new Map<string, { name: string; color: string; quantity: number; value: number; products: number }>();

  for (const p of products) {
    const qty = p.inventory?.quantity ?? 0;
    const val = qty * Number(p.purchasePrice);
    totalInventoryQty += qty;
    totalInventoryValue += val;

    if (qty === 0) outOfStockCount++;
    else if (qty <= p.minStockThreshold) lowStockCount++;

    const catKey = p.category.id;
    const existing = categoryMap.get(catKey) ?? {
      name: p.category.name,
      color: p.category.color,
      quantity: 0,
      value: 0,
      products: 0,
    };
    existing.quantity += qty;
    existing.value = Number((existing.value + val).toFixed(2));
    existing.products += 1;
    categoryMap.set(catKey, existing);
  }

  let todaysSalesRevenue = 0;
  let todaysSalesCount = 0;
  let monthlyRevenue = 0;
  let monthlySalesCount = 0;

  const dailyBuckets = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dailyBuckets.set(key, { date: key, revenue: 0, orders: 0 });
  }

  for (const sale of completedSalesMonth) {
    const amt = Number(sale.totalAmount);
    if (sale.createdAt >= startOfToday) {
      todaysSalesRevenue += amt;
      todaysSalesCount++;
    }
    if (sale.createdAt >= startOfMonth) {
      monthlyRevenue += amt;
      monthlySalesCount++;
    }
    const dayKey = sale.createdAt.toISOString().slice(0, 10);
    const bucket = dailyBuckets.get(dayKey);
    if (bucket) {
      bucket.revenue = Number((bucket.revenue + amt).toFixed(2));
      bucket.orders += 1;
    }
  }

  return {
    metrics: {
      totalProducts: products.length,
      totalInventoryQuantity: totalInventoryQty,
      totalInventoryValuation: Number(totalInventoryValue.toFixed(2)),
      todaysSales: Number(todaysSalesRevenue.toFixed(2)),
      todaysOrders: todaysSalesCount,
      monthlyRevenue: Number(monthlyRevenue.toFixed(2)),
      monthlyOrders: monthlySalesCount,
      lowStockProducts: lowStockCount,
      outOfStockProducts: outOfStockCount,
    },
    salesTrend: Array.from(dailyBuckets.values()),
    inventoryDistribution: Array.from(categoryMap.values()).sort((a, b) => b.value - a.value),
    bestSellingProducts: topSellingRaw.map((item) => ({
      productId: item.productId,
      name: item.productNameSnapshot,
      sku: item.skuSnapshot,
      unitsSold: item._sum.quantity ?? 0,
      revenue: Number((item._sum.lineTotal ?? 0).toFixed(2)),
    })),
    recentTransactions: recentTransactions.map((t) => ({
      ...t,
      unitCost: t.unitCost ? Number(t.unitCost) : null,
    })),
    recentSales: recentSales.map((s) => ({
      id: s.id,
      invoiceNumber: s.invoiceNumber,
      customerName: s.customerName,
      totalAmount: Number(s.totalAmount),
      status: s.status,
      paymentMethod: s.paymentMethod,
      itemCount: s._count.items,
      createdBy: s.user.name,
      createdAt: s.createdAt,
    })),
    restockHighlights: {
      summary: restock.summary,
      items: restock.items.slice(0, 5),
    },
  };
}
