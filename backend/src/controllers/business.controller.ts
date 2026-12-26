import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { logAudit } from '../services/audit.service';

export const getBusiness = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const business = await prisma.business.findUnique({ where: { id: req.auth.businessId } });
  if (!business) throw ApiError.notFound('Business not found.');
  return sendSuccess(res, { ...business, taxRate: Number(business.taxRate) });
});

export const updateBusiness = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const updated = await prisma.business.update({
    where: { id: req.auth.businessId },
    data: {
      ...(req.body.name !== undefined ? { name: req.body.name } : {}),
      ...(req.body.currency !== undefined ? { currency: req.body.currency } : {}),
      ...(req.body.taxRate !== undefined ? { taxRate: req.body.taxRate } : {}),
      ...(req.body.address !== undefined ? { address: req.body.address || null } : {}),
      ...(req.body.phone !== undefined ? { phone: req.body.phone || null } : {}),
      ...(req.body.email !== undefined ? { email: req.body.email || null } : {}),
      ...(req.body.logoUrl !== undefined ? { logoUrl: req.body.logoUrl || null } : {}),
      ...(req.body.defaultSafetyStock !== undefined ? { defaultSafetyStock: req.body.defaultSafetyStock } : {}),
      ...(req.body.defaultLeadTimeDays !== undefined ? { defaultLeadTimeDays: req.body.defaultLeadTimeDays } : {}),
      ...(req.body.invoicePrefix !== undefined ? { invoicePrefix: req.body.invoicePrefix.toUpperCase() } : {}),
    },
  });

  await logAudit({
    businessId: req.auth.businessId,
    userId: req.auth.userId,
    action: 'BUSINESS_SETTINGS_UPDATED',
    entityType: 'Business',
    entityId: updated.id,
    details: req.body,
  });

  return sendSuccess(res, { ...updated, taxRate: Number(updated.taxRate) }, 'Business settings updated.');
});
