import { z } from 'zod';

export const addMemberSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name is required').max(100),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(8, 'Temporary password must be at least 8 characters').optional(),
    role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
  }),
});

export const updateMemberSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    role: z.enum(['ADMIN', 'STAFF']).optional(),
    isActive: z.boolean().optional(),
  }),
});
