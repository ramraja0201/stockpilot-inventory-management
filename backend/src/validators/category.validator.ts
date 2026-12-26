import { z } from 'zod';

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Category name is required').max(80),
    description: z.string().trim().max(300).optional().or(z.literal('')),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code')
      .default('#2563EB'),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(300).optional().or(z.literal('')),
    color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  }),
});
