import { Response } from 'express';
import { PaymentMethod, SaleStatus } from '@prisma/client';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPaginationMeta, sendSuccess } from '../utils/ApiResponse';
import * as saleService from '../services/sale.service';

export const create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const sale = await saleService.createSale(req.auth.businessId, req.auth.userId, req.body);
  return sendSuccess(res, sale, 'Sale completed successfully.', 201);
});

export const list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 15));
  const status = typeof req.query.status === 'string' && req.query.status in SaleStatus
    ? (req.query.status as SaleStatus)
    : undefined;
  const paymentMethod =
    typeof req.query.paymentMethod === 'string' && req.query.paymentMethod in PaymentMethod
      ? (req.query.paymentMethod as PaymentMethod)
      : undefined;

  const { items, total } = await saleService.listSales(req.auth.businessId, {
    page,
    limit,
    status,
    paymentMethod,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
  });

  return sendSuccess(res, items, 'Sales retrieved.', 200, buildPaginationMeta(page, limit, total));
});

export const getById = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const sale = await saleService.getSaleById(req.auth.businessId, req.params.id);
  return sendSuccess(res, sale);
});

export const cancel = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const sale = await saleService.cancelOrRefundSale(
    req.auth.businessId,
    req.auth.userId,
    req.params.id,
    req.body.action,
    req.body.reason
  );
  return sendSuccess(res, sale, `Sale ${req.body.action.toLowerCase()} and inventory restored.`);
});
