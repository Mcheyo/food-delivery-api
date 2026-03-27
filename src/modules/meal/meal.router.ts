import { Router } from 'express';
import { mealController } from './meal.controller';
import { auth } from '../../middleware/auth';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { createMealSchema, updateMealSchema } from './meal.schema';

const router = Router();

// Nested under /api/restaurants/:restaurantId/meals
export const restaurantMealsRouter = Router({ mergeParams: true });

restaurantMealsRouter.get('/', asyncHandler(mealController.listByRestaurant));

restaurantMealsRouter.post(
  '/',
  asyncHandler(auth),
  authorize('OWNER', 'ADMIN'),
  validate(createMealSchema),
  asyncHandler(mealController.create),
);

// Standalone /api/meals/:id routes
router.get('/:id', asyncHandler(mealController.getById));

router.put(
  '/:id',
  asyncHandler(auth),
  authorize('OWNER', 'ADMIN'),
  validate(updateMealSchema),
  asyncHandler(mealController.update),
);

router.delete(
  '/:id',
  asyncHandler(auth),
  authorize('OWNER', 'ADMIN'),
  asyncHandler(mealController.delete),
);

export default router;
