import { Router } from 'express';
import { procurementController } from '../controllers/procurement.controller.ts';
import { requireOwner } from '../middlewares/authorize.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import {
  createPurchaseOrderSchema,
  createSupplierSchema,
  purchaseOrderQuerySchema,
  receivePurchaseOrderSchema,
} from '../validators/procurement.validator.ts';

export const procurementRouter = Router();

procurementRouter.get(
  '/purchase-orders',
  validateRequest({ query: purchaseOrderQuerySchema }),
  asyncHandler(procurementController.list)
);
procurementRouter.post(
  '/suppliers',
  requireOwner('Only store owners can add managed suppliers.'),
  validateRequest({ body: createSupplierSchema }),
  asyncHandler(procurementController.createSupplier)
);
procurementRouter.post(
  '/purchase-orders',
  requireOwner('Only store owners can create purchase orders.'),
  validateRequest({ body: createPurchaseOrderSchema }),
  asyncHandler(procurementController.createPurchaseOrder)
);
procurementRouter.post(
  '/purchase-orders/:id/receive',
  validateRequest({ body: receivePurchaseOrderSchema }),
  asyncHandler(procurementController.receiveItem)
);
procurementRouter.post(
  '/purchase-orders/:id/cancel',
  requireOwner('Only store owners can cancel purchase orders.'),
  asyncHandler(procurementController.cancelPurchaseOrder)
);
