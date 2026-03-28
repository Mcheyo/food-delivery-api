import { Router } from 'express';
import { orderController } from './order.controller';
import { auth } from '../../middleware/auth';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { createOrderSchema, updateStatusSchema } from './order.schema';

const router = Router();

// All order routes require authentication
router.use(asyncHandler(auth));

router.post(
  '/',
  authorize('CUSTOMER'),
  validate(createOrderSchema),
  asyncHandler(orderController.create),
);

router.get(
  '/',
  authorize('CUSTOMER', 'OWNER', 'ADMIN'),
  asyncHandler(orderController.list),
);

router.get(
  '/:id',
  authorize('CUSTOMER', 'OWNER', 'ADMIN'),
  asyncHandler(orderController.getById),
);

router.get(
  '/:id/history',
  authorize('CUSTOMER', 'OWNER', 'ADMIN'),
  asyncHandler(orderController.getHistory),
);

router.patch(
  '/:id/status',
  authorize('CUSTOMER', 'OWNER', 'ADMIN'),
  validate(updateStatusSchema),
  asyncHandler(orderController.updateStatus),
);

export default router;
