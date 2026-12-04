import { Router } from 'express';
import { authController } from '../controllers/auth.controller.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import { loginSchema, registerStoreSchema } from '../validators/auth.validator.ts';

export const authRouter = Router();

authRouter.post('/login', validateRequest({ body: loginSchema }), asyncHandler(authController.login));
authRouter.post('/refresh', asyncHandler(authController.refresh));
authRouter.post('/logout', asyncHandler(authController.logout));
authRouter.get('/session', requireAuth, asyncHandler(authController.session));
authRouter.post(
  '/register-store',
  validateRequest({ body: registerStoreSchema }),
  asyncHandler(authController.registerStore)
);
