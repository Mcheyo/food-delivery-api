import { Router } from 'express';
import { userController } from './user.controller';
import { auth } from '../../middleware/auth';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { createUserSchema, updateUserSchema } from './user.schema';

const router = Router();

// All user routes require admin
router.use(asyncHandler(auth), authorize('ADMIN'));

router.get('/', asyncHandler(userController.list));
router.get('/:id', asyncHandler(userController.getById));
router.post('/', validate(createUserSchema), asyncHandler(userController.create));
router.put('/:id', validate(updateUserSchema), asyncHandler(userController.update));
router.delete('/:id', asyncHandler(userController.delete));
router.patch('/:id/block', asyncHandler(userController.block));
router.patch('/:id/unblock', asyncHandler(userController.unblock));

export default router;
