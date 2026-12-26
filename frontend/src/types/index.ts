export type MemberRole = 'ADMIN' | 'STAFF';
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
export type TransactionType =
  | 'INITIAL'
  | 'STOCK_IN'
  | 'STOCK_OUT'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT'
  | 'SALE'
  | 'SALE_REFUND';
export type PaymentMethod = 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'OTHER';
export type SaleStatus = 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
export type DiscountType = 'AMOUNT' | 'PERCENT';
export type NotificationType =
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'STOCK_IN'
  | 'SALE_COMPLETED'
  | 'INVENTORY_CHANGE'
  | 'SYSTEM';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta & { unreadCount?: number };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  createdAt?: string;
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  currency: string;
  taxRate: number;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  logoUrl?: string | null;
  invoicePrefix: string;
  defaultSafetyStock: number;
  defaultLeadTimeDays: number;
}

export interface BusinessSummary {
  id: string;
  name: string;
  currency: string;
  role: MemberRole;
}

export interface SessionData {
  user: User;
  business: Business;
  role: MemberRole;
  businesses: BusinessSummary[];
}

export interface Category {
  id: string;
  name: string;
  description?: string | null;
  color: string;
  createdAt: string;
  _count?: { products: number };
  products?: Product[];
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  leadTimeDays: number;
  createdAt: string;
  _count?: { products: number; stockTransactions: number };
  products?: Product[];
  stockTransactions?: StockTransaction[];
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode?: string | null;
  description?: string | null;
  categoryId: string;
  supplierId?: string | null;
  purchasePrice: number;
  sellingPrice: number;
  minStockThreshold: number;
  safetyStock: number;
  unit: string;
  imageUrl?: string | null;
  isActive: boolean;
  currentStock: number;
  stockStatus: StockStatus;
  inventoryValue: number;
  createdAt: string;
  updatedAt: string;
  category?: { id: string; name: string; color: string };
  supplier?: { id: string; name: string; email?: string | null; phone?: string | null; leadTimeDays?: number } | null;
  inventory?: { quantity: number; lastAlertState: string; lastUpdatedAt: string } | null;
  stockTransactions?: StockTransaction[];
}

export interface StockTransaction {
  id: string;
  productId: string;
  supplierId?: string | null;
  userId: string;
  saleId?: string | null;
  type: TransactionType;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  unitCost?: number | null;
  referenceNumber?: string | null;
  reason?: string | null;
  notes?: string | null;
  createdAt: string;
  product?: { id: string; name: string; sku: string; unit: string };
  supplier?: { id: string; name: string } | null;
  user?: { id: string; name: string; email?: string };
}

export interface SaleItem {
  id: string;
  productId: string;
  productNameSnapshot: string;
  skuSnapshot: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
  product?: { id: string; name: string; sku: string; unit: string };
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  notes?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  createdAt: string;
  items: SaleItem[];
  user?: { id: string; name: string; email?: string };
  cancelledBy?: { id: string; name: string; email?: string } | null;
  business?: Partial<Business>;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  product?: { id: string; name: string; sku: string } | null;
}

export interface RestockRecommendation {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  category: { id: string; name: string; color: string };
  supplier: { id: string; name: string; leadTimeDays: number } | null;
  currentStock: number;
  minStockThreshold: number;
  safetyStock: number;
  leadTimeDays: number;
  unitsSoldInWindow: number;
  purchasePrice: number;
  estimatedOrderCost: number;
  needsRestock: boolean;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  avgDailySales: number;
  daysOfCover: number | null;
  reorderPoint: number;
  targetStock: number;
  suggestedReorderQty: number;
  reason: string;
}

export interface RestockResponse {
  windowDays: number;
  summary: {
    totalFlagged: number;
    criticalCount: number;
    highCount: number;
    mediumCount: number;
    estimatedTotalReorderCost: number;
  };
  items: RestockRecommendation[];
}

export interface DashboardOverview {
  metrics: {
    totalProducts: number;
    totalInventoryQuantity: number;
    totalInventoryValuation: number;
    todaysSales: number;
    todaysOrders: number;
    monthlyRevenue: number;
    monthlyOrders: number;
    lowStockProducts: number;
    outOfStockProducts: number;
  };
  salesTrend: Array<{ date: string; revenue: number; orders: number }>;
  inventoryDistribution: Array<{ name: string; color: string; quantity: number; value: number; products: number }>;
  bestSellingProducts: Array<{ productId: string; name: string; sku: string; unitsSold: number; revenue: number }>;
  recentTransactions: StockTransaction[];
  recentSales: Array<{
    id: string;
    invoiceNumber: string;
    customerName: string | null;
    totalAmount: number;
    status: SaleStatus;
    paymentMethod: PaymentMethod;
    itemCount: number;
    createdBy: string;
    createdAt: string;
  }>;
  restockHighlights: {
    summary: RestockResponse['summary'];
    items: RestockRecommendation[];
  };
}

export interface BusinessMember {
  id: string;
  userId: string;
  businessId: string;
  role: MemberRole;
  isActive: boolean;
  createdAt: string;
  user: User & { isActive: boolean };
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  createdAt: string;
  user: { id: string; name: string; email: string };
}
