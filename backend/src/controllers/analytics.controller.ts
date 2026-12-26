import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { getDashboardOverview } from '../services/dashboard.service';
import { getRestockRecommendations } from '../services/restock.service';
import * as reportService from '../services/report.service';
import * as memberService from '../services/member.service';
import { listAuditLogs } from '../services/audit.service';
import { buildPaginationMeta } from '../utils/ApiResponse';

export const dashboard = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const data = await getDashboardOverview(req.auth.businessId);
  return sendSuccess(res, data);
});

export const restock = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const windowDays = Math.min(90, Math.max(7, Number(req.query.windowDays) || 30));
  const data = await getRestockRecommendations(req.auth.businessId, windowDays);
  return sendSuccess(res, data);
});

export const salesReport = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const data = await reportService.getSalesReport(req.auth.businessId, {
    range: typeof req.query.range === 'string' ? req.query.range : undefined,
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
  });
  return sendSuccess(res, data);
});

export const inventoryReport = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const data = await reportService.getInventoryValuationReport(req.auth.businessId);
  return sendSuccess(res, data);
});

export const exportCsv = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const typeParam = typeof req.query.type === 'string' ? req.query.type : 'sales';
  const validType = ['sales', 'inventory', 'low_stock', 'transactions'].includes(typeParam)
    ? (typeParam as 'sales' | 'inventory' | 'low_stock' | 'transactions')
    : 'sales';

  const { filename, csv } = await reportService.exportReportCsv(req.auth.businessId, validType, {
    range: typeof req.query.range === 'string' ? req.query.range : undefined,
    startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
    endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
});

export const listMembers = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const items = await memberService.listMembers(req.auth.businessId);
  return sendSuccess(res, items);
});

export const addMember = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const member = await memberService.addMember(req.auth.businessId, req.auth.userId, req.body);
  return sendSuccess(res, member, 'Team member added successfully.', 201);
});

export const updateMember = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const member = await memberService.updateMember(
    req.auth.businessId,
    req.auth.userId,
    req.params.id,
    req.body
  );
  return sendSuccess(res, member, 'Team member updated successfully.');
});

export const removeMember = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  await memberService.removeMember(req.auth.businessId, req.auth.userId, req.params.id);
  return sendSuccess(res, null, 'Team member removed successfully.');
});

export const auditLogs = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const entityType = typeof req.query.entityType === 'string' ? req.query.entityType : undefined;
  const { items, total } = await listAuditLogs(req.auth.businessId, page, limit, entityType);
  return sendSuccess(res, items, 'Audit logs retrieved.', 200, buildPaginationMeta(page, limit, total));
});
