import { Router } from 'express';
import { restaurantController } from './restaurant.controller';
import { auth } from '../../middleware/auth';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { createRestaurantSchema, updateRestaurantSchema } from './restaurant.schema';

const router = Router();

// Public routes
router.get('/', asyncHandler(restaurantController.list));
router.get('/:id', asyncHandler(restaurantController.getById));

// Protected routes (OWNER or ADMIN)
router.post(
  '/',
  asyncHandler(auth),
  authorize('OWNER', 'ADMIN'),
  validate(createRestaurantSchema),
  asyncHandler(restaurantController.create),
);

router.put(
  '/:id',
  asyncHandler(auth),
  authorize('OWNER', 'ADMIN'),
  validate(updateRestaurantSchema),
  asyncHandler(restaurantController.update),
);

router.delete(
  '/:id',
  asyncHandler(auth),
  authorize('OWNER', 'ADMIN'),
  asyncHandler(restaurantController.delete),
);

export default router;
