import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPaginationMeta, sendSuccess } from '../utils/ApiResponse';
import * as notificationService from '../services/notification.service';

export const list = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const unreadOnly = req.query.unreadOnly === 'true';

  const { items, total, unreadCount } = await notificationService.listNotifications(
    req.auth.businessId,
    req.auth.userId,
    page,
    limit,
    unreadOnly
  );

  return sendSuccess(res, items, 'Notifications retrieved.', 200, {
    ...buildPaginationMeta(page, limit, total),
    unreadCount,
  });
});

export const markRead = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  await notificationService.markNotificationRead(req.auth.businessId, req.auth.userId, req.params.id);
  return sendSuccess(res, null, 'Notification marked as read.');
});

export const markAllRead = asyncHandler<AuthenticatedRequest>(async (req, res: Response) => {
  const count = await notificationService.markAllNotificationsRead(
    req.auth.businessId,
    req.auth.userId
  );
  return sendSuccess(res, { updated: count }, 'All notifications marked as read.');
});
