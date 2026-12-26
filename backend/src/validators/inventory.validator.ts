import { z } from 'zod';

export const stockInSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product is required'),
    quantity: z.coerce.number().int().positive('Quantity must be a positive integer'),
    unitCost: z.coerce.number().min(0, 'Purchase cost cannot be negative').optional(),
    supplierId: z.string().optional().nullable().or(z.literal('')),
    referenceNumber: z.string().trim().max(80).optional().or(z.literal('')),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
  }),
});

export const stockOutSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product is required'),
    quantity: z.coerce.number().int().positive('Quantity must be a positive integer'),
    reason: z.string().trim().min(2, 'Reason is required').max(150),
    referenceNumber: z.string().trim().max(80).optional().or(z.literal('')),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
  }),
});

export const stockAdjustmentSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product is required'),
    direction: z.enum(['INCREASE', 'DECREASE']),
    quantity: z.coerce.number().int().positive('Quantity must be a positive integer'),
    reason: z.string().trim().min(2, 'Adjustment reason is required').max(150),
    referenceNumber: z.string().trim().max(80).optional().or(z.literal('')),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
  }),
});
