import { Router } from 'express';
import { MemberRole } from '@prisma/client';
import { authenticate, authorize } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import * as authCtrl from '../controllers/auth.controller';
import * as businessCtrl from '../controllers/business.controller';
import * as categoryCtrl from '../controllers/category.controller';
import * as supplierCtrl from '../controllers/supplier.controller';
import * as productCtrl from '../controllers/product.controller';
import * as inventoryCtrl from '../controllers/inventory.controller';
import * as saleCtrl from '../controllers/sale.controller';
import * as notificationCtrl from '../controllers/notification.controller';
import * as analyticsCtrl from '../controllers/analytics.controller';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  switchBusinessSchema,
  updateProfileSchema,
} from '../validators/auth.validator';
import { updateBusinessSchema } from '../validators/business.validator';
import { createCategorySchema, updateCategorySchema } from '../validators/category.validator';
import { createSupplierSchema, updateSupplierSchema } from '../validators/supplier.validator';
import {
  createProductSchema,
  listProductsSchema,
  updateProductSchema,
} from '../validators/product.validator';
import {
  stockAdjustmentSchema,
  stockInSchema,
  stockOutSchema,
} from '../validators/inventory.validator';
import { cancelSaleSchema, createSaleSchema } from '../validators/sale.validator';
import { addMemberSchema, updateMemberSchema } from '../validators/member.validator';
import { idParamSchema } from '../validators/common.validator';

const router = Router();

// --- Auth routes (public + protected) ---
const authRouter = Router();
authRouter.post('/register', authRateLimiter, validate(registerSchema), authCtrl.register);
authRouter.post('/login', authRateLimiter, validate(loginSchema), authCtrl.login);
authRouter.post('/logout', authCtrl.logout);
authRouter.post('/forgot-password', authRateLimiter, validate(forgotPasswordSchema), authCtrl.forgotPassword);
authRouter.post('/reset-password', authRateLimiter, validate(resetPasswordSchema), authCtrl.resetPassword);
authRouter.get('/me', authenticate, authCtrl.me);
authRouter.patch('/profile', authenticate, validate(updateProfileSchema), authCtrl.updateProfile);
authRouter.post('/switch-business', authenticate, validate(switchBusinessSchema), authCtrl.switchBusiness);
router.use('/auth', authRouter);

// All remaining API routes require valid session & active business membership
router.use(authenticate);

// --- Dashboard & Smart Restock ---
router.get('/dashboard/overview', analyticsCtrl.dashboard);
router.get('/restock/recommendations', analyticsCtrl.restock);

// --- Business Settings ---
router.get('/business', businessCtrl.getBusiness);
router.patch('/business', authorize(MemberRole.ADMIN), validate(updateBusinessSchema), businessCtrl.updateBusiness);

// --- Categories ---
router.get('/categories', categoryCtrl.list);
router.get('/categories/:id', validate(idParamSchema), categoryCtrl.getById);
router.post('/categories', authorize(MemberRole.ADMIN), validate(createCategorySchema), categoryCtrl.create);
router.patch('/categories/:id', authorize(MemberRole.ADMIN), validate(updateCategorySchema), categoryCtrl.update);
router.delete('/categories/:id', authorize(MemberRole.ADMIN), validate(idParamSchema), categoryCtrl.remove);

// --- Suppliers ---
router.get('/suppliers', supplierCtrl.list);
router.get('/suppliers/:id', validate(idParamSchema), supplierCtrl.getById);
router.post('/suppliers', authorize(MemberRole.ADMIN), validate(createSupplierSchema), supplierCtrl.create);
router.patch('/suppliers/:id', authorize(MemberRole.ADMIN), validate(updateSupplierSchema), supplierCtrl.update);
router.delete('/suppliers/:id', authorize(MemberRole.ADMIN), validate(idParamSchema), supplierCtrl.remove);

// --- Products ---
router.get('/products', validate(listProductsSchema), productCtrl.list);
router.get('/products/:id', validate(idParamSchema), productCtrl.getById);
router.post('/products', authorize(MemberRole.ADMIN), validate(createProductSchema), productCtrl.create);
router.patch('/products/:id', authorize(MemberRole.ADMIN), validate(updateProductSchema), productCtrl.update);
router.delete('/products/:id', authorize(MemberRole.ADMIN), validate(idParamSchema), productCtrl.remove);

// --- Inventory Operations (ADMIN + STAFF can perform stock-in/out; adjustment restricted to ADMIN) ---
router.get('/inventory/transactions', inventoryCtrl.transactions);
router.post('/inventory/stock-in', validate(stockInSchema), inventoryCtrl.stockIn);
router.post('/inventory/stock-out', validate(stockOutSchema), inventoryCtrl.stockOut);
router.post('/inventory/adjust', authorize(MemberRole.ADMIN), validate(stockAdjustmentSchema), inventoryCtrl.adjust);

// --- Sales ---
router.get('/sales', saleCtrl.list);
router.get('/sales/:id', validate(idParamSchema), saleCtrl.getById);
router.post('/sales', validate(createSaleSchema), saleCtrl.create);
router.post('/sales/:id/cancel', authorize(MemberRole.ADMIN), validate(cancelSaleSchema), saleCtrl.cancel);

// --- Notifications ---
router.get('/notifications', notificationCtrl.list);
router.patch('/notifications/read-all', notificationCtrl.markAllRead);
router.patch('/notifications/:id/read', validate(idParamSchema), notificationCtrl.markRead);

// --- Reports & Analytics ---
router.get('/reports/sales', analyticsCtrl.salesReport);
router.get('/reports/inventory', analyticsCtrl.inventoryReport);
router.get('/reports/export', analyticsCtrl.exportCsv);

// --- Team & Role Management (ADMIN only) ---
router.get('/members', authorize(MemberRole.ADMIN), analyticsCtrl.listMembers);
router.post('/members', authorize(MemberRole.ADMIN), validate(addMemberSchema), analyticsCtrl.addMember);
router.patch('/members/:id', authorize(MemberRole.ADMIN), validate(updateMemberSchema), analyticsCtrl.updateMember);
router.delete('/members/:id', authorize(MemberRole.ADMIN), validate(idParamSchema), analyticsCtrl.removeMember);

// --- Audit Logs (ADMIN only) ---
router.get('/audit-logs', authorize(MemberRole.ADMIN), analyticsCtrl.auditLogs);

export default router;
