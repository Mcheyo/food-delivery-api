import { Router } from 'express';
import { couponController } from './coupon.controller';
import { auth } from '../../middleware/auth';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { createCouponSchema, updateCouponSchema } from './coupon.schema';

const router = Router();

// Customer-accessible: validate a coupon code before ordering
router.get('/validate/:code', asyncHandler(auth), asyncHandler(couponController.validateCode));

// All remaining coupon routes require admin
router.use(asyncHandler(auth), authorize('ADMIN'));

router.get('/', asyncHandler(couponController.list));
router.get('/:id', asyncHandler(couponController.getById));
router.post('/', validate(createCouponSchema), asyncHandler(couponController.create));
router.patch('/:id', validate(updateCouponSchema), asyncHandler(couponController.update));
router.delete('/:id', asyncHandler(couponController.delete));

export default router;
