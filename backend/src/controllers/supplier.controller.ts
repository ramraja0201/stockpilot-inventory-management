import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import * as supplierService from '../services/supplier.service';

export const list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const items = await supplierService.listSuppliers(req.auth.businessId, search);
  return sendSuccess(res, items);
});

export const getById = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await supplierService.getSupplierById(req.auth.businessId, req.params.id);
  return sendSuccess(res, item);
});

export const create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await supplierService.createSupplier(req.auth.businessId, req.auth.userId, req.body);
  return sendSuccess(res, item, 'Supplier created successfully.', 201);
});

export const update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await supplierService.updateSupplier(
    req.auth.businessId,
    req.auth.userId,
    req.params.id,
    req.body
  );
  return sendSuccess(res, item, 'Supplier updated successfully.');
});

export const remove = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  await supplierService.deleteSupplier(req.auth.businessId, req.auth.userId, req.params.id);
  return sendSuccess(res, null, 'Supplier deleted successfully.');
});
