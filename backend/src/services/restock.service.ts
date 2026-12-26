import { SaleStatus } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface RestockCalculationInput {
  currentStock: number;
  minStockThreshold: number;
  safetyStock: number;
  leadTimeDays: number;
  unitsSoldInWindow: number;
  windowDays: number;
}

export interface RestockRecommendationResult {
  needsRestock: boolean;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  avgDailySales: number;
  daysOfCover: number | null;
  reorderPoint: number;
  targetStock: number;
  suggestedReorderQty: number;
  reason: string;
}

/**
 * Pure, explainable Smart Restock Intelligence formula:
 * - Average Daily Sales (ADS) = unitsSoldInWindow / windowDays
 * - Reorder Point (ROP) = max(minStockThreshold, ceil(ADS * leadTimeDays) + safetyStock)
 * - Target Stock Level = ceil(ADS * (leadTimeDays + 14)) + safetyStock  (covers lead time + 2-week cycle)
 * - Suggested Reorder Qty = max(0, targetStock - currentStock)
 */
export function calculateRestockRecommendation(
  input: RestockCalculationInput
): RestockRecommendationResult {
  const avgDailySales = input.windowDays > 0 ? input.unitsSoldInWindow / input.windowDays : 0;
  const leadTimeDemand = Math.ceil(avgDailySales * input.leadTimeDays);
  const reorderPoint = Math.max(input.minStockThreshold, leadTimeDemand + input.safetyStock);
  const cycleBuffer = Math.ceil(avgDailySales * 14);
  const targetStock = Math.max(
    input.minStockThreshold + input.safetyStock + Math.ceil(input.minStockThreshold * 0.5),
    leadTimeDemand + cycleBuffer + input.safetyStock
  );

  const daysOfCover =
    avgDailySales > 0 ? Number((input.currentStock / avgDailySales).toFixed(1)) : null;

  const isOut = input.currentStock <= 0;
  const belowMin = input.currentStock <= input.minStockThreshold;
  const belowRop = input.currentStock <= reorderPoint;
  const coversLessThanLead = daysOfCover !== null && daysOfCover <= input.leadTimeDays;

  const needsRestock = isOut || belowMin || belowRop || coversLessThanLead;
  const suggestedReorderQty = needsRestock ? Math.max(1, targetStock - input.currentStock) : 0;

  let priority: RestockRecommendationResult['priority'] = 'LOW';
  const reasons: string[] = [];

  if (isOut) {
    priority = 'CRITICAL';
    reasons.push('Out of stock (0 units available)');
  } else if (coversLessThanLead && daysOfCover !== null) {
    priority = 'CRITICAL';
    reasons.push(`Only ~${daysOfCover} days of cover vs ${input.leadTimeDays}-day supplier lead time`);
  } else if (belowMin) {
    priority = 'HIGH';
    reasons.push(`Stock (${input.currentStock}) is at or below minimum threshold (${input.minStockThreshold})`);
  } else if (belowRop) {
    priority = 'MEDIUM';
    reasons.push(
      `Stock (${input.currentStock}) is below calculated reorder point (${reorderPoint})`
    );
  }

  if (avgDailySales > 0) {
    reasons.push(
      `Recent velocity: ${avgDailySales.toFixed(2)} units/day (${input.unitsSoldInWindow} sold in ${input.windowDays}d)`
    );
  } else if (needsRestock) {
    reasons.push('No recent sales velocity; sized from minimum threshold and safety stock');
  }

  return {
    needsRestock,
    priority,
    avgDailySales: Number(avgDailySales.toFixed(2)),
    daysOfCover,
    reorderPoint,
    targetStock,
    suggestedReorderQty,
    reason: reasons.join('. ') + (reasons.length ? '.' : ''),
  };
}

export async function getRestockRecommendations(businessId: string, windowDays = 30) {
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const [business, products, salesAgg] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId } }),
    prisma.product.findMany({
      where: { businessId, isActive: true },
      include: {
        category: { select: { id: true, name: true, color: true } },
        supplier: { select: { id: true, name: true, leadTimeDays: true } },
        inventory: { select: { quantity: true } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          businessId,
          status: SaleStatus.COMPLETED,
          createdAt: { gte: since },
        },
      },
      _sum: { quantity: true },
    }),
  ]);

  const defaultSafety = business?.defaultSafetyStock ?? 5;
  const defaultLeadTime = business?.defaultLeadTimeDays ?? 7;
  const soldMap = new Map(salesAgg.map((row) => [row.productId, row._sum.quantity ?? 0]));

  const priorityRank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

  const recommendations = products
    .map((p) => {
      const currentStock = p.inventory?.quantity ?? 0;
      const safetyStock = p.safetyStock > 0 ? p.safetyStock : defaultSafety;
      const leadTimeDays = p.supplier?.leadTimeDays ?? defaultLeadTime;
      const unitsSoldInWindow = soldMap.get(p.id) ?? 0;

      const calc = calculateRestockRecommendation({
        currentStock,
        minStockThreshold: p.minStockThreshold,
        safetyStock,
        leadTimeDays,
        unitsSoldInWindow,
        windowDays,
      });

      const estimatedCost = Number((calc.suggestedReorderQty * Number(p.purchasePrice)).toFixed(2));

      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unit: p.unit,
        category: p.category,
        supplier: p.supplier,
        currentStock,
        minStockThreshold: p.minStockThreshold,
        safetyStock,
        leadTimeDays,
        unitsSoldInWindow,
        purchasePrice: Number(p.purchasePrice),
        estimatedOrderCost: estimatedCost,
        ...calc,
      };
    })
    .filter((r) => r.needsRestock)
    .sort((a, b) => {
      const diff = priorityRank[a.priority] - priorityRank[b.priority];
      if (diff !== 0) return diff;
      return b.avgDailySales - a.avgDailySales;
    });

  return {
    windowDays,
    summary: {
      totalFlagged: recommendations.length,
      criticalCount: recommendations.filter((r) => r.priority === 'CRITICAL').length,
      highCount: recommendations.filter((r) => r.priority === 'HIGH').length,
      mediumCount: recommendations.filter((r) => r.priority === 'MEDIUM').length,
      estimatedTotalReorderCost: Number(
        recommendations.reduce((sum, r) => sum + r.estimatedOrderCost, 0).toFixed(2)
      ),
    },
    items: recommendations,
  };
}
