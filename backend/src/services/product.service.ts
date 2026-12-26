import { Prisma, TransactionType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { computeAlertState, maybeEmitStockAlert } from './notification.service';
import { logAudit } from './audit.service';

export interface ProductQueryOptions {
  page: number;
  limit: number;
  search?: string;
  categoryId?: string;
  supplierId?: string;
  stockStatus: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
  sortBy: 'name' | 'sku' | 'sellingPrice' | 'purchasePrice' | 'quantity' | 'createdAt';
  sortOrder: 'asc' | 'desc';
}

function serializeProduct<
  T extends {
    purchasePrice: Prisma.Decimal;
    sellingPrice: Prisma.Decimal;
    minStockThreshold: number;
    inventory: { quantity: number; lastAlertState: string; lastUpdatedAt: Date } | null;
  }
>(product: T) {
  const quantity = product.inventory?.quantity ?? 0;
  const stockStatus =
    quantity === 0
      ? 'OUT_OF_STOCK'
      : quantity <= product.minStockThreshold
      ? 'LOW_STOCK'
      : 'IN_STOCK';

  return {
    ...product,
    purchasePrice: Number(product.purchasePrice),
    sellingPrice: Number(product.sellingPrice),
    currentStock: quantity,
    stockStatus,
    inventoryValue: Number((quantity * Number(product.purchasePrice)).toFixed(2)),
  };
}

export async function listProducts(businessId: string, opts: ProductQueryOptions) {
  const where: Prisma.ProductWhereInput = {
    businessId,
    isActive: true,
    ...(opts.categoryId ? { categoryId: opts.categoryId } : {}),
    ...(opts.supplierId ? { supplierId: opts.supplierId } : {}),
    ...(opts.search
      ? {
          OR: [
            { name: { contains: opts.search, mode: 'insensitive' } },
            { sku: { contains: opts.search, mode: 'insensitive' } },
            { barcode: { contains: opts.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    opts.sortBy === 'quantity'
      ? { inventory: { quantity: opts.sortOrder } }
      : { [opts.sortBy]: opts.sortOrder };

  // When filtering by stockStatus comparing quantity <= minStockThreshold, fetch matching rows cleanly
  if (opts.stockStatus === 'low_stock' || opts.stockStatus === 'in_stock') {
    const allProducts = await prisma.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, color: true } },
        supplier: { select: { id: true, name: true, leadTimeDays: true } },
        inventory: { select: { quantity: true, lastAlertState: true, lastUpdatedAt: true } },
      },
      orderBy,
    });

    const filtered = allProducts.filter((p) => {
      const qty = p.inventory?.quantity ?? 0;
      if (opts.stockStatus === 'low_stock') return qty > 0 && qty <= p.minStockThreshold;
      return qty > p.minStockThreshold;
    });

    const total = filtered.length;
    const paged = filtered.slice((opts.page - 1) * opts.limit, opts.page * opts.limit);
    return { items: paged.map(serializeProduct), total };
  }

  if (opts.stockStatus === 'out_of_stock') {
    where.inventory = { quantity: 0 };
  }

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, color: true } },
        supplier: { select: { id: true, name: true, leadTimeDays: true } },
        inventory: { select: { quantity: true, lastAlertState: true, lastUpdatedAt: true } },
      },
      orderBy,
      skip: (opts.page - 1) * opts.limit,
      take: opts.limit,
    }),
    prisma.product.count({ where }),
  ]);

  return { items: items.map(serializeProduct), total };
}

export async function getProductById(businessId: string, id: string) {
  const product = await prisma.product.findFirst({
    where: { id, businessId },
    include: {
      category: { select: { id: true, name: true, color: true } },
      supplier: { select: { id: true, name: true, email: true, phone: true, leadTimeDays: true } },
      inventory: { select: { quantity: true, lastAlertState: true, lastUpdatedAt: true } },
      stockTransactions: {
        include: {
          user: { select: { id: true, name: true } },
          supplier: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      },
    },
  });

  if (!product) throw ApiError.notFound('Product not found.');
  return serializeProduct(product);
}

export async function createProduct(
  businessId: string,
  userId: string,
  input: {
    name: string;
    sku: string;
    barcode?: string;
    description?: string;
    categoryId: string;
    supplierId?: string | null;
    purchasePrice: number;
    sellingPrice: number;
    initialStock: number;
    minStockThreshold: number;
    safetyStock: number;
    unit: string;
    imageUrl?: string;
  }
) {
  // Verify category belongs to same business
  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, businessId },
  });
  if (!category) throw ApiError.badRequest('Selected category does not exist.');

  // Verify supplier belongs to same business if provided
  const supplierId = input.supplierId || null;
  if (supplierId) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, businessId },
    });
    if (!supplier) throw ApiError.badRequest('Selected supplier does not exist.');
  }

  const initialAlertState = computeAlertState(input.initialStock, input.minStockThreshold);

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        businessId,
        categoryId: input.categoryId,
        supplierId,
        name: input.name,
        sku: input.sku.toUpperCase(),
        barcode: input.barcode || null,
        description: input.description || null,
        purchasePrice: input.purchasePrice,
        sellingPrice: input.sellingPrice,
        minStockThreshold: input.minStockThreshold,
        safetyStock: input.safetyStock,
        unit: input.unit,
        imageUrl: input.imageUrl || null,
        inventory: {
          create: {
            businessId,
            quantity: input.initialStock,
            lastAlertState: initialAlertState,
          },
        },
        ...(input.initialStock > 0
          ? {
              stockTransactions: {
                create: {
                  businessId,
                  supplierId,
                  userId,
                  type: TransactionType.INITIAL,
                  quantityChange: input.initialStock,
                  quantityBefore: 0,
                  quantityAfter: input.initialStock,
                  unitCost: input.purchasePrice,
                  referenceNumber: `INIT-${input.sku.toUpperCase()}`,
                  reason: 'Initial stock on product creation',
                },
              },
            }
          : {}),
      },
      include: {
        category: { select: { id: true, name: true, color: true } },
        supplier: { select: { id: true, name: true, leadTimeDays: true } },
        inventory: { select: { quantity: true, lastAlertState: true, lastUpdatedAt: true } },
      },
    });

    await logAudit(
      {
        businessId,
        userId,
        action: 'PRODUCT_CREATED',
        entityType: 'Product',
        entityId: created.id,
        details: { name: created.name, sku: created.sku, initialStock: input.initialStock },
      },
      tx
    );

    return created;
  });

  if (initialAlertState !== 'OK') {
    await maybeEmitStockAlert({
      businessId,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      unit: product.unit,
      quantity: input.initialStock,
      minStockThreshold: product.minStockThreshold,
      previousState: 'OK',
      newState: initialAlertState,
    });
  }

  return serializeProduct(product);
}

export async function updateProduct(
  businessId: string,
  userId: string,
  id: string,
  input: {
    name?: string;
    sku?: string;
    barcode?: string;
    description?: string;
    categoryId?: string;
    supplierId?: string | null;
    purchasePrice?: number;
    sellingPrice?: number;
    minStockThreshold?: number;
    safetyStock?: number;
    unit?: string;
    imageUrl?: string;
    isActive?: boolean;
  }
) {
  const existing = await prisma.product.findFirst({
    where: { id, businessId },
    include: { inventory: true },
  });
  if (!existing) throw ApiError.notFound('Product not found.');

  if (input.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, businessId },
    });
    if (!category) throw ApiError.badRequest('Selected category does not exist.');
  }

  if (input.supplierId) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: input.supplierId, businessId },
    });
    if (!supplier) throw ApiError.badRequest('Selected supplier does not exist.');
  }

  const updated = await prisma.product.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.sku !== undefined ? { sku: input.sku.toUpperCase() } : {}),
      ...(input.barcode !== undefined ? { barcode: input.barcode || null } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.supplierId !== undefined ? { supplierId: input.supplierId || null } : {}),
      ...(input.purchasePrice !== undefined ? { purchasePrice: input.purchasePrice } : {}),
      ...(input.sellingPrice !== undefined ? { sellingPrice: input.sellingPrice } : {}),
      ...(input.minStockThreshold !== undefined ? { minStockThreshold: input.minStockThreshold } : {}),
      ...(input.safetyStock !== undefined ? { safetyStock: input.safetyStock } : {}),
      ...(input.unit !== undefined ? { unit: input.unit } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      category: { select: { id: true, name: true, color: true } },
      supplier: { select: { id: true, name: true, leadTimeDays: true } },
      inventory: { select: { quantity: true, lastAlertState: true, lastUpdatedAt: true } },
    },
  });

  if (input.minStockThreshold !== undefined && existing.inventory) {
    const newState = computeAlertState(existing.inventory.quantity, updated.minStockThreshold);
    if (newState !== existing.inventory.lastAlertState) {
      await prisma.inventory.update({
        where: { productId: id },
        data: { lastAlertState: newState },
      });
      await maybeEmitStockAlert({
        businessId,
        productId: id,
        productName: updated.name,
        sku: updated.sku,
        unit: updated.unit,
        quantity: existing.inventory.quantity,
        minStockThreshold: updated.minStockThreshold,
        previousState: existing.inventory.lastAlertState,
        newState,
      });
    }
  }

  await logAudit({
    businessId,
    userId,
    action: 'PRODUCT_UPDATED',
    entityType: 'Product',
    entityId: id,
    details: { name: updated.name, sku: updated.sku },
  });

  return serializeProduct(updated);
}

export async function deleteProduct(businessId: string, userId: string, id: string) {
  const existing = await prisma.product.findFirst({
    where: { id, businessId },
    include: { _count: { select: { saleItems: true } } },
  });
  if (!existing) throw ApiError.notFound('Product not found.');

  if (existing._count.saleItems > 0) {
    // Soft delete to preserve historical invoice integrity
    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    await logAudit({
      businessId,
      userId,
      action: 'PRODUCT_ARCHIVED',
      entityType: 'Product',
      entityId: id,
      details: { name: existing.name, sku: existing.sku, reason: 'Referenced by historical sales' },
    });
    return { archived: true };
  }

  await prisma.product.delete({ where: { id } });
  await logAudit({
    businessId,
    userId,
    action: 'PRODUCT_DELETED',
    entityType: 'Product',
    entityId: id,
    details: { name: existing.name, sku: existing.sku },
  });
  return { archived: false };
}
