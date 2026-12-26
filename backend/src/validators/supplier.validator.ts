import { z } from 'zod';

export const createSupplierSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Supplier name is required').max(120),
    contactPerson: z.string().trim().max(100).optional().or(z.literal('')),
    email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
    phone: z.string().trim().max(40).optional().or(z.literal('')),
    address: z.string().trim().max(300).optional().or(z.literal('')),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
    leadTimeDays: z.coerce.number().int().min(1).max(365).default(7),
  }),
});

export const updateSupplierSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    contactPerson: z.string().trim().max(100).optional().or(z.literal('')),
    email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
    phone: z.string().trim().max(40).optional().or(z.literal('')),
    address: z.string().trim().max(300).optional().or(z.literal('')),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
    leadTimeDays: z.coerce.number().int().min(1).max(365).optional(),
  }),
});
