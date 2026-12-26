import {
  DiscountType,
  NotificationType,
  PaymentMethod,
  Prisma,
  SaleStatus,
  StockAlertState,
  TransactionType,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { emitToBusiness } from '../sockets';
import { lockInventoryRow } from './inventory.service';
import { computeAlertState, createNotification, maybeEmitStockAlert } from './notification.service';
import { logAudit } from './audit.service';

function generateInvoiceNumber(prefix: string): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

function serializeSale(sale: any) {
  return {
    ...sale,
    subtotal: Number(sale.subtotal),
    discountValue: Number(sale.discountValue),
    discountAmount: Number(sale.discountAmount),
    taxAmount: Number(sale.taxAmount),
    totalAmount: Number(sale.totalAmount),
    items: sale.items?.map((item: any) => ({
      ...item,
      unitPrice: Number(item.unitPrice),
      unitCost: Number(item.unitCost),
      lineTotal: Number(item.lineTotal),
    })),
  };
}

export async function createSale(
  businessId: string,
  userId: string,
  input: {
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    items: Array<{ productId: string; quantity: number; unitPrice?: number }>;
    discountType: DiscountType;
    discountValue: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  }
) {
  // Consolidate duplicate product IDs in the same cart cleanly
  const aggregated = new Map<string, { quantity: number; unitPrice?: number }>();
  for (const item of input.items) {
    const existing = aggregated.get(item.productId);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      aggregated.set(item.productId, { quantity: item.quantity, unitPrice: item.unitPrice });
    }
  }

  // Sort IDs to avoid deadlocks when locking multiple inventory rows concurrently
  const sortedProductIds = Array.from(aggregated.keys()).sort();

  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) throw ApiError.notFound('Business not found.');

  const alertsToEmit: Array<{
    productId: string;
    productName: string;
    sku: string;
    unit: string;
    quantity: number;
    minStockThreshold: number;
    previousState: StockAlertState;
    newState: StockAlertState;
  }> = [];

  const createdSale = await prisma.$transaction(async (tx) => {
    const lineItems: Array<{
      productId: string;
      productNameSnapshot: string;
      skuSnapshot: string;
      quantity: number;
      unitPrice: number;
      unitCost: number;
      lineTotal: number;
      before: number;
      after: number;
    }> = [];

    let subtotal = 0;

    for (const productId of sortedProductIds) {
      const reqItem = aggregated.get(productId)!;
      const product = await tx.product.findFirst({
        where: { id: productId, businessId, isActive: true },
      });
      if (!product) {
        throw ApiError.notFound(`Product not found or inactive: ${productId}`);
      }

      const locked = await lockInventoryRow(tx, businessId, product.id);
      if (locked.quantity < reqItem.quantity) {
        throw ApiError.badRequest(
          `Insufficient stock for ${product.name}. Available: ${locked.quantity} ${product.unit}, requested: ${reqItem.quantity}.`,
          undefined,
          'INSUFFICIENT_STOCK'
        );
      }

      const unitPrice = reqItem.unitPrice ?? Number(product.sellingPrice);
      const unitCost = Number(product.purchasePrice);
      const lineTotal = Number((unitPrice * reqItem.quantity).toFixed(2));
      const before = locked.quantity;
      const after = before - reqItem.quantity;
      const newState = computeAlertState(after, product.minStockThreshold);

      await tx.inventory.update({
        where: { id: locked.id },
        data: { quantity: after, lastAlertState: newState },
      });

      subtotal += lineTotal;
      lineItems.push({
        productId: product.id,
        productNameSnapshot: product.name,
        skuSnapshot: product.sku,
        quantity: reqItem.quantity,
        unitPrice,
        unitCost,
        lineTotal,
        before,
        after,
      });

      alertsToEmit.push({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        unit: product.unit,
        quantity: after,
        minStockThreshold: product.minStockThreshold,
        previousState: locked.lastAlertState,
        newState,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    let discountAmount = 0;
    if (input.discountType === DiscountType.PERCENT) {
      const pct = Math.min(100, Math.max(0, input.discountValue));
      discountAmount = Number(((subtotal * pct) / 100).toFixed(2));
    } else {
      discountAmount = Math.min(subtotal, Number(input.discountValue.toFixed(2)));
    }

    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxRate = Number(business.taxRate);
    const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
    const totalAmount = Number((taxableAmount + taxAmount).toFixed(2));

    const invoiceNumber = generateInvoiceNumber(business.invoicePrefix || 'INV');

    const sale = await tx.sale.create({
      data: {
        businessId,
        invoiceNumber,
        userId,
        customerName: input.customerName || 'Walk-in Customer',
        customerEmail: input.customerEmail || null,
        customerPhone: input.customerPhone || null,
        subtotal,
        discountType: input.discountType,
        discountValue: input.discountValue,
        discountAmount,
        taxAmount,
        totalAmount,
        paymentMethod: input.paymentMethod,
        status: SaleStatus.COMPLETED,
        notes: input.notes || null,
        items: {
          create: lineItems.map((li) => ({
            productId: li.productId,
            productNameSnapshot: li.productNameSnapshot,
            skuSnapshot: li.skuSnapshot,
            quantity: li.quantity,
            unitPrice: li.unitPrice,
            unitCost: li.unitCost,
            lineTotal: li.lineTotal,
          })),
        },
      },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true } },
        business: {
          select: { name: true, address: true, phone: true, email: true, currency: true, taxRate: true },
        },
      },
    });

    for (const li of lineItems) {
      await tx.stockTransaction.create({
        data: {
          businessId,
          productId: li.productId,
          userId,
          saleId: sale.id,
          type: TransactionType.SALE,
          quantityChange: -li.quantity,
          quantityBefore: li.before,
          quantityAfter: li.after,
          referenceNumber: invoiceNumber,
          reason: `Sale ${invoiceNumber}`,
        },
      });
    }

    await logAudit(
      {
        businessId,
        userId,
        action: 'SALE_COMPLETED',
        entityType: 'Sale',
        entityId: sale.id,
        details: { invoiceNumber, totalAmount, itemCount: lineItems.length },
      },
      tx
    );

    return sale;
  });

  await createNotification({
    businessId,
    type: NotificationType.SALE_COMPLETED,
    title: `Sale Completed: ${createdSale.invoiceNumber}`,
    message: `Invoice ${createdSale.invoiceNumber} for ${business.currency} ${Number(createdSale.totalAmount).toFixed(2)} completed.`,
    metadata: { saleId: createdSale.id, invoiceNumber: createdSale.invoiceNumber },
  });

  for (const alert of alertsToEmit) {
    await maybeEmitStockAlert({ businessId, ...alert });
  }

  emitToBusiness(businessId, 'sale:completed', {
    saleId: createdSale.id,
    invoiceNumber: createdSale.invoiceNumber,
    totalAmount: Number(createdSale.totalAmount),
  });

  return serializeSale({
    ...createdSale,
    business: { ...createdSale.business, taxRate: Number(createdSale.business.taxRate) },
  });
}

export async function listSales(
  businessId: string,
  opts: {
    page: number;
    limit: number;
    search?: string;
    status?: SaleStatus;
    paymentMethod?: PaymentMethod;
    startDate?: string;
    endDate?: string;
  }
) {
  const where: Prisma.SaleWhereInput = {
    businessId,
    ...(opts.status ? { status: opts.status } : {}),
    ...(opts.paymentMethod ? { paymentMethod: opts.paymentMethod } : {}),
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
            { invoiceNumber: { contains: opts.search, mode: 'insensitive' } },
            { customerName: { contains: opts.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.sale.findMany({
      where,
      include: {
        items: true,
        user: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (opts.page - 1) * opts.limit,
      take: opts.limit,
    }),
    prisma.sale.count({ where }),
  ]);

  return { items: items.map(serializeSale), total };
}

export async function getSaleById(businessId: string, id: string) {
  const sale = await prisma.sale.findFirst({
    where: { id, businessId },
    include: {
      items: {
        include: { product: { select: { id: true, name: true, sku: true, unit: true } } },
      },
      user: { select: { id: true, name: true, email: true } },
      cancelledBy: { select: { id: true, name: true, email: true } },
      business: {
        select: { name: true, address: true, phone: true, email: true, currency: true, taxRate: true },
      },
    },
  });

  if (!sale) throw ApiError.notFound('Sale not found.');
  return serializeSale({
    ...sale,
    business: { ...sale.business, taxRate: Number(sale.business.taxRate) },
  });
}

export async function cancelOrRefundSale(
  businessId: string,
  userId: string,
  saleId: string,
  action: 'CANCELLED' | 'REFUNDED',
  reason: string
) {
  const updatedSale = await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { id: saleId, businessId },
      include: { items: true },
    });
    if (!sale) throw ApiError.notFound('Sale not found.');

    if (sale.status !== SaleStatus.COMPLETED) {
      throw ApiError.conflict(`Sale ${sale.invoiceNumber} has already been ${sale.status.toLowerCase()}.`);
    }

    // Restore stock for each sold item in deterministic product order
    const sortedItems = [...sale.items].sort((a, b) => a.productId.localeCompare(b.productId));
    for (const item of sortedItems) {
      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product) continue;

      const locked = await lockInventoryRow(tx, businessId, item.productId);
      const before = locked.quantity;
      const after = before + item.quantity;
      const newState = computeAlertState(after, product.minStockThreshold);

      await tx.inventory.update({
        where: { id: locked.id },
        data: { quantity: after, lastAlertState: newState },
      });

      await tx.stockTransaction.create({
        data: {
          businessId,
          productId: item.productId,
          userId,
          saleId: sale.id,
          type: TransactionType.SALE_REFUND,
          quantityChange: item.quantity,
          quantityBefore: before,
          quantityAfter: after,
          referenceNumber: sale.invoiceNumber,
          reason: `${action === 'CANCELLED' ? 'Sale cancelled' : 'Sale refunded'}: ${reason}`,
        },
      });
    }

    const updated = await tx.sale.update({
      where: { id: sale.id },
      data: {
        status: action === 'CANCELLED' ? SaleStatus.CANCELLED : SaleStatus.REFUNDED,
        cancelledAt: new Date(),
        cancelledById: userId,
        cancellationReason: reason,
      },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true } },
        cancelledBy: { select: { id: true, name: true, email: true } },
      },
    });

    await logAudit(
      {
        businessId,
        userId,
        action: action === 'CANCELLED' ? 'SALE_CANCELLED' : 'SALE_REFUNDED',
        entityType: 'Sale',
        entityId: sale.id,
        details: { invoiceNumber: sale.invoiceNumber, reason, restoredItems: sortedItems.length },
      },
      tx
    );

    return updated;
  });

  await createNotification({
    businessId,
    type: NotificationType.INVENTORY_CHANGE,
    title: `Sale ${action === 'CANCELLED' ? 'Cancelled' : 'Refunded'}: ${updatedSale.invoiceNumber}`,
    message: `Invoice ${updatedSale.invoiceNumber} was ${action.toLowerCase()} and inventory quantities were restored.`,
    metadata: { saleId: updatedSale.id, reason },
  });

  emitToBusiness(businessId, 'inventory:updated', { saleId: updatedSale.id });

  return serializeSale(updatedSale);
}
