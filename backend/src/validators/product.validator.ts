import { z } from 'zod';

export const createProductSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Product name is required').max(150),
    sku: z.string().trim().min(2, 'SKU is required').max(60).toUpperCase(),
    barcode: z.string().trim().max(80).optional().or(z.literal('')),
    description: z.string().trim().max(1000).optional().or(z.literal('')),
    categoryId: z.string().min(1, 'Category is required'),
    supplierId: z.string().optional().nullable().or(z.literal('')),
    purchasePrice: z.coerce.number().min(0, 'Purchase price must be 0 or greater'),
    sellingPrice: z.coerce.number().min(0, 'Selling price must be 0 or greater'),
    initialStock: z.coerce.number().int().min(0, 'Initial stock cannot be negative').default(0),
    minStockThreshold: z.coerce.number().int().min(0).default(5),
    safetyStock: z.coerce.number().int().min(0).default(0),
    unit: z.string().trim().min(1).max(30).default('pcs'),
    imageUrl: z.string().url('Invalid image URL').max(500).optional().or(z.literal('')),
  }),
});

export const updateProductSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    name: z.string().trim().min(2).max(150).optional(),
    sku: z.string().trim().min(2).max(60).toUpperCase().optional(),
    barcode: z.string().trim().max(80).optional().or(z.literal('')),
    description: z.string().trim().max(1000).optional().or(z.literal('')),
    categoryId: z.string().min(1).optional(),
    supplierId: z.string().optional().nullable().or(z.literal('')),
    purchasePrice: z.coerce.number().min(0).optional(),
    sellingPrice: z.coerce.number().min(0).optional(),
    minStockThreshold: z.coerce.number().int().min(0).optional(),
    safetyStock: z.coerce.number().int().min(0).optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    imageUrl: z.string().url('Invalid image URL').max(500).optional().or(z.literal('')),
    isActive: z.boolean().optional(),
  }),
});

export const listProductsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(15),
    search: z.string().trim().max(120).optional(),
    categoryId: z.string().optional(),
    supplierId: z.string().optional(),
    stockStatus: z.enum(['all', 'in_stock', 'low_stock', 'out_of_stock']).default('all'),
    sortBy: z.enum(['name', 'sku', 'sellingPrice', 'purchasePrice', 'quantity', 'createdAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});
