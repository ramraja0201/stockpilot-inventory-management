import { TransactionType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { logAudit } from './audit.service';

export async function listSuppliers(businessId: string, search?: string) {
  return prisma.supplier.findMany({
    where: {
      businessId,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { contactPerson: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      _count: { select: { products: true, stockTransactions: true } },
    },
    orderBy: { name: 'asc' },
  });
}

export async function getSupplierById(businessId: string, id: string) {
  const supplier = await prisma.supplier.findFirst({
    where: { id, businessId },
    include: {
      products: {
        include: {
          category: { select: { id: true, name: true, color: true } },
          inventory: { select: { quantity: true } },
        },
        orderBy: { name: 'asc' },
      },
      stockTransactions: {
        where: { type: { in: [TransactionType.STOCK_IN, TransactionType.INITIAL] } },
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true } },
          user: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      },
      _count: { select: { products: true, stockTransactions: true } },
    },
  });

  if (!supplier) throw ApiError.notFound('Supplier not found.');
  return supplier;
}

export async function createSupplier(
  businessId: string,
  userId: string,
  input: {
    name: string;
    contactPerson?: string;
    email?: string;
    phone?: string;
    address?: string;
    notes?: string;
    leadTimeDays: number;
  }
) {
  const supplier = await prisma.supplier.create({
    data: {
      businessId,
      name: input.name,
      contactPerson: input.contactPerson || null,
      email: input.email || null,
      phone: input.phone || null,
      address: input.address || null,
      notes: input.notes || null,
      leadTimeDays: input.leadTimeDays,
    },
    include: { _count: { select: { products: true, stockTransactions: true } } },
  });

  await logAudit({
    businessId,
    userId,
    action: 'SUPPLIER_CREATED',
    entityType: 'Supplier',
    entityId: supplier.id,
    details: { name: supplier.name },
  });

  return supplier;
}

export async function updateSupplier(
  businessId: string,
  userId: string,
  id: string,
  input: {
    name?: string;
    contactPerson?: string;
    email?: string;
    phone?: string;
    address?: string;
    notes?: string;
    leadTimeDays?: number;
  }
) {
  const existing = await prisma.supplier.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Supplier not found.');

  const updated = await prisma.supplier.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.contactPerson !== undefined ? { contactPerson: input.contactPerson || null } : {}),
      ...(input.email !== undefined ? { email: input.email || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
      ...(input.address !== undefined ? { address: input.address || null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      ...(input.leadTimeDays !== undefined ? { leadTimeDays: input.leadTimeDays } : {}),
    },
    include: { _count: { select: { products: true, stockTransactions: true } } },
  });

  await logAudit({
    businessId,
    userId,
    action: 'SUPPLIER_UPDATED',
    entityType: 'Supplier',
    entityId: id,
    details: input,
  });

  return updated;
}

export async function deleteSupplier(businessId: string, userId: string, id: string) {
  const existing = await prisma.supplier.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Supplier not found.');

  await prisma.supplier.delete({ where: { id } });

  await logAudit({
    businessId,
    userId,
    action: 'SUPPLIER_DELETED',
    entityType: 'Supplier',
    entityId: id,
    details: { name: existing.name },
  });
}
