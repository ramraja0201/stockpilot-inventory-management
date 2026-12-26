import { z } from 'zod';

export const createSaleSchema = z.object({
  body: z.object({
    customerName: z.string().trim().max(120).optional().or(z.literal('')),
    customerEmail: z.string().trim().email('Invalid email').optional().or(z.literal('')),
    customerPhone: z.string().trim().max(40).optional().or(z.literal('')),
    items: z
      .array(
        z.object({
          productId: z.string().min(1, 'Product is required'),
          quantity: z.coerce.number().int().positive('Quantity must be at least 1'),
          unitPrice: z.coerce.number().min(0).optional(),
        })
      )
      .min(1, 'At least one item is required'),
    discountType: z.enum(['AMOUNT', 'PERCENT']).default('AMOUNT'),
    discountValue: z.coerce.number().min(0, 'Discount cannot be negative').default(0),
    paymentMethod: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'OTHER']).default('CASH'),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
  }),
});

export const cancelSaleSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    action: z.enum(['CANCELLED', 'REFUNDED']).default('REFUNDED'),
    reason: z.string().trim().min(2, 'Cancellation/refund reason is required').max(250),
  }),
});
