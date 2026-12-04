import { Router } from 'express';
import { discoveryController } from '../controllers/discovery.controller.ts';
import { publicDiscoveryRateLimiter } from '../middlewares/rateLimiter.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import {
  medicineAvailabilityQuerySchema,
  searchMedicinesQuerySchema,
  subscribeAlertSchema,
  unsubscribeAlertSchema,
} from '../validators/discovery.validator.ts';

export const discoveryRouter = Router();

discoveryRouter.use(publicDiscoveryRateLimiter);

discoveryRouter.get(
  '/medicines',
  validateRequest({ query: searchMedicinesQuerySchema }),
  asyncHandler(discoveryController.searchMedicines)
);
discoveryRouter.get(
  '/medicines/:id/availability',
  validateRequest({ query: medicineAvailabilityQuerySchema }),
  asyncHandler(discoveryController.getAvailability)
);
discoveryRouter.post(
  '/alerts/subscribe',
  validateRequest({ body: subscribeAlertSchema }),
  asyncHandler(discoveryController.subscribeAlert)
);
discoveryRouter.post(
  '/alerts/unsubscribe',
  validateRequest({ body: unsubscribeAlertSchema }),
  asyncHandler(discoveryController.unsubscribeAlert)
);
