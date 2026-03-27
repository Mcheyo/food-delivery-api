import { z } from 'zod';

export const createOrderSchema = z.object({
  restaurantId: z.string().uuid('Invalid restaurant ID'),
  items: z.array(z.object({
    mealId: z.string().uuid('Invalid meal ID'),
    quantity: z.number().int().positive('Quantity must be a positive integer'),
  })).min(1, 'Order must contain at least one item'),
  tip: z.number().min(0, 'Tip cannot be negative').optional(),
  couponCode: z.string().optional(),
});

export const updateStatusSchema = z.object({
  status: z.enum(['CANCELED', 'PROCESSING', 'IN_ROUTE', 'DELIVERED', 'RECEIVED']),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
