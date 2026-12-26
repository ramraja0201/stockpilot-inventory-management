import { MemberRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { hashPassword } from '../utils/password';
import { logAudit } from './audit.service';

export async function listMembers(businessId: string) {
  return prisma.businessMember.findMany({
    where: { businessId },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true, isActive: true, createdAt: true } },
    },
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function addMember(
  businessId: string,
  actorUserId: string,
  input: { name: string; email: string; password?: string; role: MemberRole }
) {
  let user = await prisma.user.findUnique({ where: { email: input.email } });

  if (!user) {
    if (!input.password) {
      throw ApiError.badRequest(
        'A temporary password (min 8 chars) is required when creating a new user account.'
      );
    }
    const passwordHash = await hashPassword(input.password);
    user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
    });
  }

  const existingMembership = await prisma.businessMember.findUnique({
    where: { userId_businessId: { userId: user.id, businessId } },
  });

  if (existingMembership) {
    throw ApiError.conflict('This user is already a member of your business.');
  }

  const member = await prisma.businessMember.create({
    data: {
      userId: user.id,
      businessId,
      role: input.role,
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true, isActive: true, createdAt: true } },
    },
  });

  await logAudit({
    businessId,
    userId: actorUserId,
    action: 'MEMBER_ADDED',
    entityType: 'BusinessMember',
    entityId: member.id,
    details: { email: input.email, role: input.role },
  });

  return member;
}

export async function updateMember(
  businessId: string,
  actorUserId: string,
  memberId: string,
  input: { role?: MemberRole; isActive?: boolean }
) {
  const member = await prisma.businessMember.findFirst({
    where: { id: memberId, businessId },
    include: { user: { select: { email: true } } },
  });
  if (!member) throw ApiError.notFound('Team member not found.');

  // Prevent locking out the last active admin
  if (member.role === MemberRole.ADMIN && (input.role === MemberRole.STAFF || input.isActive === false)) {
    const adminCount = await prisma.businessMember.count({
      where: { businessId, role: MemberRole.ADMIN, isActive: true },
    });
    if (adminCount <= 1) {
      throw ApiError.badRequest('Cannot demote or deactivate the last active business admin.');
    }
  }

  const updated = await prisma.businessMember.update({
    where: { id: memberId },
    data: {
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true, isActive: true, createdAt: true } },
    },
  });

  await logAudit({
    businessId,
    userId: actorUserId,
    action: 'MEMBER_UPDATED',
    entityType: 'BusinessMember',
    entityId: memberId,
    details: { email: member.user.email, ...input },
  });

  return updated;
}

export async function removeMember(businessId: string, actorUserId: string, memberId: string) {
  const member = await prisma.businessMember.findFirst({
    where: { id: memberId, businessId },
    include: { user: { select: { email: true } } },
  });
  if (!member) throw ApiError.notFound('Team member not found.');

  if (member.userId === actorUserId) {
    throw ApiError.badRequest('You cannot remove your own membership.');
  }

  if (member.role === MemberRole.ADMIN) {
    const adminCount = await prisma.businessMember.count({
      where: { businessId, role: MemberRole.ADMIN, isActive: true },
    });
    if (adminCount <= 1) {
      throw ApiError.badRequest('Cannot remove the last active business admin.');
    }
  }

  await prisma.businessMember.delete({ where: { id: memberId } });

  await logAudit({
    businessId,
    userId: actorUserId,
    action: 'MEMBER_REMOVED',
    entityType: 'BusinessMember',
    entityId: memberId,
    details: { email: member.user.email },
  });
}
