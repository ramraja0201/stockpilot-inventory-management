import { Response } from 'express';
import { TransactionType } from '@prisma/client';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPaginationMeta, sendSuccess } from '../utils/ApiResponse';
import * as inventoryService from '../services/inventory.service';

export const stockIn = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const tx = await inventoryService.recordStockIn(req.auth.businessId, req.auth.userId, req.body);
  return sendSuccess(res, tx, 'Stock-in recorded successfully.', 201);
});

export const stockOut = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const tx = await inventoryService.recordStockOut(req.auth.businessId, req.auth.userId, req.body);
  return sendSuccess(res, tx, 'Stock-out recorded successfully.', 201);
});

export const adjust = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const tx = await inventoryService.recordStockAdjustment(
    req.auth.businessId,
    req.auth.userId,
    req.body
  );
  return sendSuccess(res, tx, 'Stock adjustment recorded successfully.', 201);
});

export const transactions = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const type = typeof req.query.type === 'string' && req.query.type in TransactionType
    ? (req.query.type as TransactionType)
    : undefined;

  const { items, total } = await inventoryService.listStockTransactions(req.auth.businessId, {
    page,
    limit,
    productId: typeof req.query.productId === 'string' ? req.query.productId : undefined,
    type,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
  });

  return sendSuccess(res, items, 'Transactions retrieved.', 200, buildPaginationMeta(page, limit, total));
});
