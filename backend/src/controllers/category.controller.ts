import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import * as categoryService from '../services/category.service';

export const list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const items = await categoryService.listCategories(req.auth.businessId, search);
  return sendSuccess(res, items);
});

export const getById = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await categoryService.getCategoryById(req.auth.businessId, req.params.id);
  return sendSuccess(res, item);
});

export const create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await categoryService.createCategory(req.auth.businessId, req.auth.userId, req.body);
  return sendSuccess(res, item, 'Category created successfully.', 201);
});

export const update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await categoryService.updateCategory(
    req.auth.businessId,
    req.auth.userId,
    req.params.id,
    req.body
  );
  return sendSuccess(res, item, 'Category updated successfully.');
});

export const remove = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  await categoryService.deleteCategory(req.auth.businessId, req.auth.userId, req.params.id);
  return sendSuccess(res, null, 'Category deleted successfully.');
});
