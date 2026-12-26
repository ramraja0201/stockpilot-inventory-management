import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';

interface AuditParams {
  businessId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}

export async function logAudit(
  params: AuditParams,
  tx?: Prisma.TransactionClient
): Promise<void> {
  try {
    const client = tx ?? prisma;
    await client.auditLog.create({
      data: {
        businessId: params.businessId,
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        details: params.details as Prisma.InputJsonValue | undefined,
        ipAddress: params.ipAddress,
      },
    });
  } catch (err) {
    logger.warn('Failed to write audit log', {
      action: params.action,
      entityType: params.entityType,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function listAuditLogs(
  businessId: string,
  page: number,
  limit: number,
  entityType?: string
) {
  const where: Prisma.AuditLogWhereInput = {
    businessId,
    ...(entityType ? { entityType } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { items, total };
}
