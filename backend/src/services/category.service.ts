import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { logAudit } from './audit.service';

export async function listCategories(businessId: string, search?: string) {
  return prisma.category.findMany({
    where: {
      businessId,
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
    },
    include: {
      _count: { select: { products: true } },
    },
    orderBy: { name: 'asc' },
  });
}

export async function getCategoryById(businessId: string, id: string) {
  const category = await prisma.category.findFirst({
    where: { id, businessId },
    include: {
      products: {
        where: { isActive: true },
        include: { inventory: true },
        orderBy: { name: 'asc' },
      },
      _count: { select: { products: true } },
    },
  });
  if (!category) throw ApiError.notFound('Category not found.');
  return category;
}

export async function createCategory(
  businessId: string,
  userId: string,
  input: { name: string; description?: string; color: string }
) {
  const category = await prisma.category.create({
    data: {
      businessId,
      name: input.name,
      description: input.description || null,
      color: input.color,
    },
    include: { _count: { select: { products: true } } },
  });

  await logAudit({
    businessId,
    userId,
    action: 'CATEGORY_CREATED',
    entityType: 'Category',
    entityId: category.id,
    details: { name: category.name },
  });

  return category;
}

export async function updateCategory(
  businessId: string,
  userId: string,
  id: string,
  input: { name?: string; description?: string; color?: string }
) {
  const existing = await prisma.category.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Category not found.');

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
    },
    include: { _count: { select: { products: true } } },
  });

  await logAudit({
    businessId,
    userId,
    action: 'CATEGORY_UPDATED',
    entityType: 'Category',
    entityId: id,
    details: input,
  });

  return updated;
}

export async function deleteCategory(businessId: string, userId: string, id: string) {
  const existing = await prisma.category.findFirst({
    where: { id, businessId },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) throw ApiError.notFound('Category not found.');

  if (existing._count.products > 0) {
    throw ApiError.conflict(
      `Cannot delete "${existing.name}" because ${existing._count.products} product(s) are assigned to it. Reassign or remove those products first.`,
      'CATEGORY_IN_USE'
    );
  }

  await prisma.category.delete({ where: { id } });

  await logAudit({
    businessId,
    userId,
    action: 'CATEGORY_DELETED',
    entityType: 'Category',
    entityId: id,
    details: { name: existing.name },
  });
}
