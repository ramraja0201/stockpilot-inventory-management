import { NotificationType, Prisma, StockAlertState, TransactionType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { emitToBusiness } from '../sockets';
import { computeAlertState, createNotification, maybeEmitStockAlert } from './notification.service';
import { logAudit } from './audit.service';

interface LockedInventoryRow {
  id: string;
  productId: string;
  quantity: number;
  lastAlertState: StockAlertState;
}

/**
 * Locks and retrieves an Inventory row using PostgreSQL FOR UPDATE to eliminate race conditions.
 */
export async function lockInventoryRow(
  tx: Prisma.TransactionClient,
  businessId: string,
  productId: string
): Promise<LockedInventoryRow> {
  const rows = await tx.$queryRaw<LockedInventoryRow[]>`
    SELECT id, "productId", quantity, "lastAlertState"
    FROM "Inventory"
    WHERE "businessId" = ${businessId} AND "productId" = ${productId}
    FOR UPDATE
  `;

  if (!rows || rows.length === 0) {
    throw ApiError.notFound('Inventory record not found for this product.');
  }
  return rows[0];
}

export async function recordStockIn(
  businessId: string,
  userId: string,
  input: {
    productId: string;
    quantity: number;
    unitCost?: number;
    supplierId?: string | null;
    referenceNumber?: string;
    notes?: string;
  }
) {
  const supplierId = input.supplierId || null;
  if (supplierId) {
    const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, businessId } });
    if (!supplier) throw ApiError.badRequest('Selected supplier does not exist.');
  }

  const product = await prisma.product.findFirst({
    where: { id: input.productId, businessId, isActive: true },
  });
  if (!product) throw ApiError.notFound('Product not found.');

  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockInventoryRow(tx, businessId, product.id);
    const before = locked.quantity;
    const after = before + input.quantity;
    const newState = computeAlertState(after, product.minStockThreshold);

    await tx.inventory.update({
      where: { id: locked.id },
      data: { quantity: after, lastAlertState: newState },
    });

    if (input.unitCost !== undefined) {
      await tx.product.update({
        where: { id: product.id },
        data: { purchasePrice: input.unitCost },
      });
    }

    const transaction = await tx.stockTransaction.create({
      data: {
        businessId,
        productId: product.id,
        supplierId: supplierId ?? product.supplierId,
        userId,
        type: TransactionType.STOCK_IN,
        quantityChange: input.quantity,
        quantityBefore: before,
        quantityAfter: after,
        unitCost: input.unitCost ?? product.purchasePrice,
        referenceNumber: input.referenceNumber || null,
        reason: 'Stock received',
        notes: input.notes || null,
      },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        supplier: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
      },
    });

    await logAudit(
      {
        businessId,
        userId,
        action: 'STOCK_IN',
        entityType: 'Inventory',
        entityId: product.id,
        details: { sku: product.sku, quantity: input.quantity, before, after, referenceNumber: input.referenceNumber },
      },
      tx
    );

    return { transaction, before, after, previousState: locked.lastAlertState, newState };
  });

  await createNotification({
    businessId,
    productId: product.id,
    type: NotificationType.STOCK_IN,
    title: `Stock Received: ${product.name}`,
    message: `Added ${input.quantity} ${product.unit} to ${product.name} (${product.sku}). New balance: ${result.after}.`,
    metadata: { quantityChange: input.quantity, after: result.after },
  });

  emitToBusiness(businessId, 'inventory:updated', {
    productId: product.id,
    quantity: result.after,
  });

  return result.transaction;
}

export async function recordStockOut(
  businessId: string,
  userId: string,
  input: {
    productId: string;
    quantity: number;
    reason: string;
    referenceNumber?: string;
    notes?: string;
  }
) {
  const product = await prisma.product.findFirst({
    where: { id: input.productId, businessId, isActive: true },
  });
  if (!product) throw ApiError.notFound('Product not found.');

  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockInventoryRow(tx, businessId, product.id);
    const before = locked.quantity;

    if (before < input.quantity) {
      throw ApiError.badRequest(
        `Insufficient stock for ${product.name}. Available: ${before} ${product.unit}, requested: ${input.quantity}.`,
        undefined,
        'INSUFFICIENT_STOCK'
      );
    }

    const after = before - input.quantity;
    const newState = computeAlertState(after, product.minStockThreshold);

    await tx.inventory.update({
      where: { id: locked.id },
      data: { quantity: after, lastAlertState: newState },
    });

    const transaction = await tx.stockTransaction.create({
      data: {
        businessId,
        productId: product.id,
        userId,
        type: TransactionType.STOCK_OUT,
        quantityChange: -input.quantity,
        quantityBefore: before,
        quantityAfter: after,
        referenceNumber: input.referenceNumber || null,
        reason: input.reason,
        notes: input.notes || null,
      },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        user: { select: { id: true, name: true } },
      },
    });

    await logAudit(
      {
        businessId,
        userId,
        action: 'STOCK_OUT',
        entityType: 'Inventory',
        entityId: product.id,
        details: { sku: product.sku, quantity: input.quantity, before, after, reason: input.reason },
      },
      tx
    );

    return { transaction, before, after, previousState: locked.lastAlertState, newState };
  });

  await maybeEmitStockAlert({
    businessId,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    unit: product.unit,
    quantity: result.after,
    minStockThreshold: product.minStockThreshold,
    previousState: result.previousState,
    newState: result.newState,
  });

  emitToBusiness(businessId, 'inventory:updated', {
    productId: product.id,
    quantity: result.after,
  });

  return result.transaction;
}

export async function recordStockAdjustment(
  businessId: string,
  userId: string,
  input: {
    productId: string;
    direction: 'INCREASE' | 'DECREASE';
    quantity: number;
    reason: string;
    referenceNumber?: string;
    notes?: string;
  }
) {
  const product = await prisma.product.findFirst({
    where: { id: input.productId, businessId, isActive: true },
  });
  if (!product) throw ApiError.notFound('Product not found.');

  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockInventoryRow(tx, businessId, product.id);
    const before = locked.quantity;
    const delta = input.direction === 'INCREASE' ? input.quantity : -input.quantity;
    const after = before + delta;

    if (after < 0) {
      throw ApiError.badRequest(
        `Adjustment would result in negative inventory for ${product.name}. Current balance: ${before}.`,
        undefined,
        'NEGATIVE_STOCK'
      );
    }

    const newState = computeAlertState(after, product.minStockThreshold);
    const type =
      input.direction === 'INCREASE'
        ? TransactionType.ADJUSTMENT_IN
        : TransactionType.ADJUSTMENT_OUT;

    await tx.inventory.update({
      where: { id: locked.id },
      data: { quantity: after, lastAlertState: newState },
    });

    const transaction = await tx.stockTransaction.create({
      data: {
        businessId,
        productId: product.id,
        userId,
        type,
        quantityChange: delta,
        quantityBefore: before,
        quantityAfter: after,
        referenceNumber: input.referenceNumber || null,
        reason: input.reason,
        notes: input.notes || null,
      },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        user: { select: { id: true, name: true } },
      },
    });

    await logAudit(
      {
        businessId,
        userId,
        action: 'STOCK_ADJUSTMENT',
        entityType: 'Inventory',
        entityId: product.id,
        details: { sku: product.sku, direction: input.direction, quantity: input.quantity, before, after, reason: input.reason },
      },
      tx
    );

    return { transaction, before, after, previousState: locked.lastAlertState, newState };
  });

  await createNotification({
    businessId,
    productId: product.id,
    type: NotificationType.INVENTORY_CHANGE,
    title: `Stock Adjusted: ${product.name}`,
    message: `${product.name} (${product.sku}) adjusted by ${input.direction === 'INCREASE' ? '+' : '-'}${input.quantity} (${input.reason}). Balance: ${result.after}.`,
  });

  await maybeEmitStockAlert({
    businessId,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    unit: product.unit,
    quantity: result.after,
    minStockThreshold: product.minStockThreshold,
    previousState: result.previousState,
    newState: result.newState,
  });

  emitToBusiness(businessId, 'inventory:updated', {
    productId: product.id,
    quantity: result.after,
  });

  return result.transaction;
}

export async function listStockTransactions(
  businessId: string,
  opts: {
    page: number;
    limit: number;
    productId?: string;
    type?: TransactionType;
    search?: string;
    startDate?: string;
    endDate?: string;
  }
) {
  const where: Prisma.StockTransactionWhereInput = {
    businessId,
    ...(opts.productId ? { productId: opts.productId } : {}),
    ...(opts.type ? { type: opts.type } : {}),
    ...(opts.startDate || opts.endDate
      ? {
          createdAt: {
            ...(opts.startDate ? { gte: new Date(opts.startDate) } : {}),
            ...(opts.endDate ? { lte: new Date(opts.endDate) } : {}),
          },
        }
      : {}),
    ...(opts.search
      ? {
          OR: [
            { referenceNumber: { contains: opts.search, mode: 'insensitive' } },
            { reason: { contains: opts.search, mode: 'insensitive' } },
            { product: { name: { contains: opts.search, mode: 'insensitive' } } },
            { product: { sku: { contains: opts.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.stockTransaction.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        supplier: { select: { id: true, name: true } },
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (opts.page - 1) * opts.limit,
      take: opts.limit,
    }),
    prisma.stockTransaction.count({ where }),
  ]);

  return {
    items: items.map((t) => ({
      ...t,
      unitCost: t.unitCost ? Number(t.unitCost) : null,
    })),
    total,
  };
}
