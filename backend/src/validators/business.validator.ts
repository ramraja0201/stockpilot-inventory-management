import { z } from 'zod';

export const updateBusinessSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    taxRate: z.coerce.number().min(0).max(100).optional(),
    address: z.string().trim().max(300).optional().or(z.literal('')),
    phone: z.string().trim().max(40).optional().or(z.literal('')),
    email: z.string().trim().email().optional().or(z.literal('')),
    logoUrl: z.string().url().max(500).optional().or(z.literal('')),
    defaultSafetyStock: z.coerce.number().int().min(0).max(10000).optional(),
    defaultLeadTimeDays: z.coerce.number().int().min(1).max(365).optional(),
    invoicePrefix: z.string().trim().min(1).max(10).regex(/^[A-Za-z0-9-]+$/).optional(),
  }),
});
