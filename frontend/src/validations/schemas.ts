import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerFormSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Must contain a letter')
    .regex(/[0-9]/, 'Must contain a number'),
  businessName: z.string().trim().min(2, 'Business name is required'),
  currency: z.string().trim().length(3).default('USD'),
});

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(150),
  sku: z.string().trim().min(2, 'SKU is required').max(60),
  barcode: z.string().trim().max(80).optional().or(z.literal('')),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  categoryId: z.string().min(1, 'Category is required'),
  supplierId: z.string().optional().or(z.literal('')),
  purchasePrice: z.coerce.number().min(0, 'Must be 0 or greater'),
  sellingPrice: z.coerce.number().min(0, 'Must be 0 or greater'),
  initialStock: z.coerce.number().int().min(0, 'Cannot be negative').default(0),
  minStockThreshold: z.coerce.number().int().min(0, 'Cannot be negative').default(5),
  safetyStock: z.coerce.number().int().min(0, 'Cannot be negative').default(0),
  unit: z.string().trim().min(1, 'Unit is required').default('pcs'),
  imageUrl: z.string().url('Enter a valid URL').optional().or(z.literal('')),
});

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  description: z.string().trim().max(300).optional().or(z.literal('')),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Use hex color e.g. #2563EB').default('#2563EB'),
});

export const supplierFormSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(120),
  contactPerson: z.string().trim().max(100).optional().or(z.literal('')),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  leadTimeDays: z.coerce.number().int().min(1).max(365).default(7),
});
