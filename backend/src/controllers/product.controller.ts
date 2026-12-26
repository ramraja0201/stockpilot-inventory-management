import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPaginationMeta, sendSuccess } from '../utils/ApiResponse';
import * as productService from '../services/product.service';

export const list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const q = req.query as unknown as productService.ProductQueryOptions;
  const { items, total } = await productService.listProducts(req.auth.businessId, q);
  return sendSuccess(res, items, 'Products retrieved.', 200, buildPaginationMeta(q.page, q.limit, total));
});

export const getById = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await productService.getProductById(req.auth.businessId, req.params.id);
  return sendSuccess(res, item);
});

export const create = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await productService.createProduct(req.auth.businessId, req.auth.userId, req.body);
  return sendSuccess(res, item, 'Product created successfully.', 201);
});

export const update = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const item = await productService.updateProduct(
    req.auth.businessId,
    req.auth.userId,
    req.params.id,
    req.body
  );
  return sendSuccess(res, item, 'Product updated successfully.');
});

export const remove = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const result = await productService.deleteProduct(req.auth.businessId, req.auth.userId, req.params.id);
  return sendSuccess(
    res,
    result,
    result.archived
      ? 'Product archived to preserve historical sales records.'
      : 'Product deleted successfully.'
  );
});
