import { api } from './api';
import type {
  ApiEnvelope,
  AuditLogItem,
  Business,
  BusinessMember,
  Category,
  DashboardOverview,
  NotificationItem,
  Product,
  RestockResponse,
  Sale,
  SessionData,
  StockTransaction,
  Supplier,
} from '@/types';

export const authApi = {
  register: (payload: { name: string; email: string; password: string; businessName: string; currency: string }) =>
    api.post<ApiEnvelope<SessionData>>('/auth/register', payload).then((r) => r.data.data),
  login: (payload: { email: string; password: string }) =>
    api.post<ApiEnvelope<SessionData>>('/auth/login', payload).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get<ApiEnvelope<SessionData>>('/auth/me').then((r) => r.data.data),
  switchBusiness: (businessId: string) =>
    api.post<ApiEnvelope<SessionData>>('/auth/switch-business', { businessId }).then((r) => r.data.data),
  forgotPassword: (email: string) =>
    api.post<ApiEnvelope<{ message: string; devResetToken?: string }>>('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (payload: { token: string; password: string }) =>
    api.post<ApiEnvelope<{ message: string }>>('/auth/reset-password', payload).then((r) => r.data),
  updateProfile: (payload: { name?: string; avatarUrl?: string; currentPassword?: string; newPassword?: string }) =>
    api.patch('/auth/profile', payload).then((r) => r.data.data),
};

export const businessApi = {
  get: () => api.get<ApiEnvelope<Business>>('/business').then((r) => r.data.data),
  update: (payload: Partial<Business>) =>
    api.patch<ApiEnvelope<Business>>('/business', payload).then((r) => r.data.data),
};

export const dashboardApi = {
  overview: () => api.get<ApiEnvelope<DashboardOverview>>('/dashboard/overview').then((r) => r.data.data),
  restock: (windowDays = 30) =>
    api.get<ApiEnvelope<RestockResponse>>('/restock/recommendations', { params: { windowDays } }).then((r) => r.data.data),
};

export const categoryApi = {
  list: (search?: string) =>
    api.get<ApiEnvelope<Category[]>>('/categories', { params: { search } }).then((r) => r.data.data),
  get: (id: string) => api.get<ApiEnvelope<Category>>(`/categories/${id}`).then((r) => r.data.data),
  create: (payload: { name: string; description?: string; color: string }) =>
    api.post<ApiEnvelope<Category>>('/categories', payload).then((r) => r.data.data),
  update: (id: string, payload: { name?: string; description?: string; color?: string }) =>
    api.patch<ApiEnvelope<Category>>(`/categories/${id}`, payload).then((r) => r.data.data),
  remove: (id: string) => api.delete(`/categories/${id}`).then((r) => r.data),
};

export const supplierApi = {
  list: (search?: string) =>
    api.get<ApiEnvelope<Supplier[]>>('/suppliers', { params: { search } }).then((r) => r.data.data),
  get: (id: string) => api.get<ApiEnvelope<Supplier>>(`/suppliers/${id}`).then((r) => r.data.data),
  create: (payload: Partial<Supplier>) =>
    api.post<ApiEnvelope<Supplier>>('/suppliers', payload).then((r) => r.data.data),
  update: (id: string, payload: Partial<Supplier>) =>
    api.patch<ApiEnvelope<Supplier>>(`/suppliers/${id}`, payload).then((r) => r.data.data),
  remove: (id: string) => api.delete(`/suppliers/${id}`).then((r) => r.data),
};

export const productApi = {
  list: (params: Record<string, string | number | undefined>) =>
    api.get<ApiEnvelope<Product[]>>('/products', { params }).then((r) => r.data),
  get: (id: string) => api.get<ApiEnvelope<Product>>(`/products/${id}`).then((r) => r.data.data),
  create: (payload: Record<string, unknown>) =>
    api.post<ApiEnvelope<Product>>('/products', payload).then((r) => r.data.data),
  update: (id: string, payload: Record<string, unknown>) =>
    api.patch<ApiEnvelope<Product>>(`/products/${id}`, payload).then((r) => r.data.data),
  remove: (id: string) => api.delete<ApiEnvelope<{ archived: boolean }>>(`/products/${id}`).then((r) => r.data),
};

export const inventoryApi = {
  transactions: (params: Record<string, string | number | undefined>) =>
    api.get<ApiEnvelope<StockTransaction[]>>('/inventory/transactions', { params }).then((r) => r.data),
  stockIn: (payload: Record<string, unknown>) =>
    api.post<ApiEnvelope<StockTransaction>>('/inventory/stock-in', payload).then((r) => r.data.data),
  stockOut: (payload: Record<string, unknown>) =>
    api.post<ApiEnvelope<StockTransaction>>('/inventory/stock-out', payload).then((r) => r.data.data),
  adjust: (payload: Record<string, unknown>) =>
    api.post<ApiEnvelope<StockTransaction>>('/inventory/adjust', payload).then((r) => r.data.data),
};

export const saleApi = {
  list: (params: Record<string, string | number | undefined>) =>
    api.get<ApiEnvelope<Sale[]>>('/sales', { params }).then((r) => r.data),
  get: (id: string) => api.get<ApiEnvelope<Sale>>(`/sales/${id}`).then((r) => r.data.data),
  create: (payload: Record<string, unknown>) =>
    api.post<ApiEnvelope<Sale>>('/sales', payload).then((r) => r.data.data),
  cancel: (id: string, payload: { action: 'CANCELLED' | 'REFUNDED'; reason: string }) =>
    api.post<ApiEnvelope<Sale>>(`/sales/${id}/cancel`, payload).then((r) => r.data.data),
};

export const notificationApi = {
  list: (params?: { page?: number; limit?: number; unreadOnly?: boolean }) =>
    api.get<ApiEnvelope<NotificationItem[]>>('/notifications', { params }).then((r) => r.data),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
};

export const reportApi = {
  sales: (params: { range?: string; startDate?: string; endDate?: string }) =>
    api.get<ApiEnvelope<any>>('/reports/sales', { params }).then((r) => r.data.data),
  inventory: () => api.get<ApiEnvelope<any>>('/reports/inventory').then((r) => r.data.data),
  downloadCsv: async (params: { type: string; range?: string; startDate?: string; endDate?: string }) => {
    const res = await api.get('/reports/export', { params, responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `stockpilot-${params.type}-report.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const memberApi = {
  list: () => api.get<ApiEnvelope<BusinessMember[]>>('/members').then((r) => r.data.data),
  add: (payload: { name: string; email: string; password?: string; role: 'ADMIN' | 'STAFF' }) =>
    api.post<ApiEnvelope<BusinessMember>>('/members', payload).then((r) => r.data.data),
  update: (id: string, payload: { role?: 'ADMIN' | 'STAFF'; isActive?: boolean }) =>
    api.patch<ApiEnvelope<BusinessMember>>(`/members/${id}`, payload).then((r) => r.data.data),
  remove: (id: string) => api.delete(`/members/${id}`).then((r) => r.data),
};

export const auditApi = {
  list: (params?: { page?: number; limit?: number; entityType?: string }) =>
    api.get<ApiEnvelope<AuditLogItem[]>>('/audit-logs', { params }).then((r) => r.data),
};
