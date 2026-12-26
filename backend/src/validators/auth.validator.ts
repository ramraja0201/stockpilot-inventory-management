import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must include at least one letter')
  .regex(/[0-9]/, 'Password must include at least one number');

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Full name is required').max(100),
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
    password: passwordSchema,
    businessName: z.string().trim().min(2, 'Business name is required').max(120),
    currency: z.string().trim().length(3).toUpperCase().default('USD'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
    businessId: z.string().optional(),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(16, 'Invalid reset token'),
    password: passwordSchema,
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    avatarUrl: z.string().url('Invalid URL').max(500).optional().or(z.literal('')),
    currentPassword: z.string().optional(),
    newPassword: passwordSchema.optional(),
  }),
});

export const switchBusinessSchema = z.object({
  body: z.object({
    businessId: z.string().min(1),
  }),
});
