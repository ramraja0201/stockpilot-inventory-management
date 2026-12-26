import { MemberRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { hashPassword, verifyPassword, generateResetToken, hashResetToken } from '../utils/password';
import { signAuthToken } from '../utils/jwt';
import { slugify } from '../utils/csv';
import { env } from '../config/env';
import { sendPasswordResetEmail } from './email.service';
import { logAudit } from './audit.service';

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  businessName: string;
  currency: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists.', 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(input.password);
  const baseSlug = slugify(input.businessName) || 'business';
  const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
      select: { id: true, name: true, email: true, avatarUrl: true, createdAt: true },
    });

    const business = await tx.business.create({
      data: {
        name: input.businessName,
        slug: uniqueSlug,
        currency: input.currency,
      },
    });

    await tx.businessMember.create({
      data: {
        userId: user.id,
        businessId: business.id,
        role: MemberRole.ADMIN,
      },
    });

    await logAudit(
      {
        businessId: business.id,
        userId: user.id,
        action: 'BUSINESS_CREATED',
        entityType: 'Business',
        entityId: business.id,
        details: { businessName: business.name },
      },
      tx
    );

    return { user, business };
  });

  const token = signAuthToken({
    sub: result.user.id,
    email: result.user.email,
    businessId: result.business.id,
    role: MemberRole.ADMIN,
  });

  return {
    token,
    user: result.user,
    business: {
      id: result.business.id,
      name: result.business.name,
      slug: result.business.slug,
      currency: result.business.currency,
      taxRate: Number(result.business.taxRate),
      invoicePrefix: result.business.invoicePrefix,
      defaultSafetyStock: result.business.defaultSafetyStock,
      defaultLeadTimeDays: result.business.defaultLeadTimeDays,
    },
    role: MemberRole.ADMIN,
    businesses: [
      {
        id: result.business.id,
        name: result.business.name,
        currency: result.business.currency,
        role: MemberRole.ADMIN,
      },
    ],
  };
}

export async function loginUser(input: { email: string; password: string; businessId?: string }) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: {
      memberships: {
        where: { isActive: true },
        include: {
          business: true,
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (user.memberships.length === 0) {
    throw ApiError.forbidden('No active business membership found for this account.');
  }

  const activeMembership =
    (input.businessId
      ? user.memberships.find((m) => m.businessId === input.businessId)
      : user.memberships[0]) ?? user.memberships[0];

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    businessId: activeMembership.businessId,
    role: activeMembership.role,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    business: {
      id: activeMembership.business.id,
      name: activeMembership.business.name,
      slug: activeMembership.business.slug,
      currency: activeMembership.business.currency,
      taxRate: Number(activeMembership.business.taxRate),
      address: activeMembership.business.address,
      phone: activeMembership.business.phone,
      email: activeMembership.business.email,
      logoUrl: activeMembership.business.logoUrl,
      invoicePrefix: activeMembership.business.invoicePrefix,
      defaultSafetyStock: activeMembership.business.defaultSafetyStock,
      defaultLeadTimeDays: activeMembership.business.defaultLeadTimeDays,
    },
    role: activeMembership.role,
    businesses: user.memberships.map((m) => ({
      id: m.business.id,
      name: m.business.name,
      currency: m.business.currency,
      role: m.role,
    })),
  };
}

export async function getSessionData(userId: string, businessId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      createdAt: true,
      memberships: {
        where: { isActive: true },
        include: { business: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!user) throw ApiError.unauthorized();

  const active = user.memberships.find((m) => m.businessId === businessId);
  if (!active) throw ApiError.unauthorized('Business membership is not active.');

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    business: {
      id: active.business.id,
      name: active.business.name,
      slug: active.business.slug,
      currency: active.business.currency,
      taxRate: Number(active.business.taxRate),
      address: active.business.address,
      phone: active.business.phone,
      email: active.business.email,
      logoUrl: active.business.logoUrl,
      invoicePrefix: active.business.invoicePrefix,
      defaultSafetyStock: active.business.defaultSafetyStock,
      defaultLeadTimeDays: active.business.defaultLeadTimeDays,
    },
    role: active.role,
    businesses: user.memberships.map((m) => ({
      id: m.business.id,
      name: m.business.name,
      currency: m.business.currency,
      role: m.role,
    })),
  };
}

export async function switchBusiness(userId: string, targetBusinessId: string) {
  const membership = await prisma.businessMember.findFirst({
    where: { userId, businessId: targetBusinessId, isActive: true },
    include: { user: true, business: true },
  });

  if (!membership) {
    throw ApiError.forbidden('You do not have access to this business.');
  }

  const token = signAuthToken({
    sub: membership.user.id,
    email: membership.user.email,
    businessId: membership.business.id,
    role: membership.role,
  });

  const session = await getSessionData(userId, targetBusinessId);
  return { token, ...session };
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Always return neutral response to prevent email enumeration
  if (!user || !user.isActive) {
    return { message: 'If an account exists for that email, a password reset link has been sent.' };
  }

  const { rawToken, tokenHash } = generateResetToken();
  const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: expiresAt,
    },
  });

  const origin = env.allowedOrigins[0] ?? 'http://localhost:5173';
  const resetUrl = `${origin}/reset-password?token=${rawToken}`;
  await sendPasswordResetEmail(user.email, resetUrl);

  return {
    message: 'If an account exists for that email, a password reset link has been sent.',
    // Returned only outside production for local testing and verification workflows
    ...(env.isProd ? {} : { devResetToken: rawToken }),
  };
}

export async function resetPassword(rawToken: string, newPassword: string) {
  const tokenHash = hashResetToken(rawToken);
  const user = await prisma.user.findFirst({
    where: {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { gt: new Date() },
    },
  });

  if (!user) {
    throw ApiError.badRequest('Password reset link is invalid or has expired.', undefined, 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    },
  });

  return { message: 'Password has been reset successfully. You can now sign in.' };
}

export async function updateProfile(
  userId: string,
  input: { name?: string; avatarUrl?: string; currentPassword?: string; newPassword?: string }
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.notFound('User not found.');

  const data: { name?: string; avatarUrl?: string | null; passwordHash?: string } = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl || null;

  if (input.newPassword) {
    if (!input.currentPassword) {
      throw ApiError.badRequest('Current password is required to set a new password.');
    }
    const valid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw ApiError.badRequest('Current password is incorrect.');
    }
    data.passwordHash = await hashPassword(input.newPassword);
  }

  return prisma.user.update({
    where: { id: userId },
    data,
    select: { id: true, name: true, email: true, avatarUrl: true, createdAt: true },
  });
}
