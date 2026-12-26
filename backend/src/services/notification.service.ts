import { NotificationType, Prisma, StockAlertState } from '@prisma/client';
import { prisma } from '../config/prisma';
import { emitToBusiness } from '../sockets';

interface CreateNotificationInput {
  businessId: string;
  userId?: string | null;
  productId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export async function createNotification(
  input: CreateNotificationInput,
  options?: { emit?: boolean }
) {
  const notification = await prisma.notification.create({
    data: {
      businessId: input.businessId,
      userId: input.userId ?? null,
      productId: input.productId ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
      metadata: input.metadata as Prisma.InputJsonValue | undefined,
    },
    include: {
      product: { select: { id: true, name: true, sku: true } },
    },
  });

  if (options?.emit !== false) {
    emitToBusiness(input.businessId, 'notification:new', notification);
  }

  return notification;
}

/**
 * Computes alert state from quantity & minimum threshold.
 */
export function computeAlertState(quantity: number, minStockThreshold: number): StockAlertState {
  if (quantity <= 0) return StockAlertState.OUT;
  if (quantity <= minStockThreshold) return StockAlertState.LOW;
  return StockAlertState.OK;
}

/**
 * Emits low-stock / out-of-stock notifications ONLY when state transitions
 * (prevents duplicate alerts for an unchanged stock alert condition).
 */
export async function maybeEmitStockAlert(params: {
  businessId: string;
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  quantity: number;
  minStockThreshold: number;
  previousState: StockAlertState;
  newState: StockAlertState;
}) {
  if (params.previousState === params.newState) {
    return null;
  }

  if (params.newState === StockAlertState.OUT) {
    return createNotification({
      businessId: params.businessId,
      productId: params.productId,
      type: NotificationType.OUT_OF_STOCK,
      title: `Out of Stock: ${params.productName}`,
      message: `${params.productName} (${params.sku}) is now out of stock (0 ${params.unit} remaining).`,
      metadata: { quantity: params.quantity, minStockThreshold: params.minStockThreshold },
    });
  }

  if (params.newState === StockAlertState.LOW) {
    return createNotification({
      businessId: params.businessId,
      productId: params.productId,
      type: NotificationType.LOW_STOCK,
      title: `Low Stock: ${params.productName}`,
      message: `${params.productName} (${params.sku}) dropped to ${params.quantity} ${params.unit} (threshold: ${params.minStockThreshold}).`,
      metadata: { quantity: params.quantity, minStockThreshold: params.minStockThreshold },
    });
  }

  return null;
}

export async function listNotifications(
  businessId: string,
  userId: string,
  page: number,
  limit: number,
  unreadOnly?: boolean
) {
  const where: Prisma.NotificationWhereInput = {
    businessId,
    OR: [{ userId: null }, { userId }],
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({
      where: {
        businessId,
        OR: [{ userId: null }, { userId }],
        isRead: false,
      },
    }),
  ]);

  return { items, total, unreadCount };
}

export async function markNotificationRead(businessId: string, userId: string, id: string) {
  const updated = await prisma.notification.updateMany({
    where: {
      id,
      businessId,
      OR: [{ userId: null }, { userId }],
    },
    data: { isRead: true, readAt: new Date() },
  });
  return updated.count;
}

export async function markAllNotificationsRead(businessId: string, userId: string) {
  const updated = await prisma.notification.updateMany({
    where: {
      businessId,
      OR: [{ userId: null }, { userId }],
      isRead: false,
    },
    data: { isRead: true, readAt: new Date() },
  });
  return updated.count;
}
