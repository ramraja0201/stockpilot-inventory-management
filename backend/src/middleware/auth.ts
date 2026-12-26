import { Request, Response, NextFunction } from 'express';
import { MemberRole } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { verifyAuthToken } from '../utils/jwt';

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  businessId: string;
  businessName: string;
  currency: string;
  taxRate: number;
  role: MemberRole;
}

export interface AuthenticatedRequest extends Request {
  auth: AuthContext;
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(ApiError.unauthorized('Authentication required. Please sign in.'));
    }

    const payload = verifyAuthToken(token);

    // Always verify live user + business membership in PostgreSQL for strict tenant isolation
    const membership = await prisma.businessMember.findFirst({
      where: {
        userId: payload.sub,
        businessId: payload.businessId,
        isActive: true,
        user: { isActive: true },
      },
      include: {
        user: { select: { id: true, email: true, name: true } },
        business: { select: { id: true, name: true, currency: true, taxRate: true } },
      },
    });

    if (!membership) {
      return next(ApiError.unauthorized('Session is no longer valid or business access was revoked.'));
    }

    (req as AuthenticatedRequest).auth = {
      userId: membership.user.id,
      email: membership.user.email,
      name: membership.user.name,
      businessId: membership.business.id,
      businessName: membership.business.name,
      currency: membership.business.currency,
      taxRate: Number(membership.business.taxRate),
      role: membership.role,
    };

    return next();
  } catch {
    return next(ApiError.unauthorized('Invalid or expired authentication token.'));
  }
}

export function authorize(...allowedRoles: MemberRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const auth = (req as Partial<AuthenticatedRequest>).auth;
    if (!auth) {
      return next(ApiError.unauthorized());
    }
    if (!allowedRoles.includes(auth.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action.'));
    }
    return next();
  };
}
