import { z } from 'zod';

export const createCouponSchema = z.object({
  code: z.string().min(1, 'Code is required'),
  discount: z.number().min(0.01, 'Discount must be greater than 0').max(100, 'Discount cannot exceed 100%'),
});

export const updateCouponSchema = z.object({
  code: z.string().min(1, 'Code is required').optional(),
  discount: z.number().min(0.01, 'Discount must be greater than 0').max(100, 'Discount cannot exceed 100%').optional(),
  active: z.boolean().optional(),
});

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
