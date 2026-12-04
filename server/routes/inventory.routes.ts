import { Router } from 'express';
import { inventoryController } from '../controllers/inventory.controller.ts';
import { requireOwner, requirePermission } from '../middlewares/authorize.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import {
  adjustBatchSchema,
  batchReasonSchema,
  createMedicineSchema,
  medicineSearchQuerySchema,
  receiveBatchSchema,
} from '../validators/inventory.validator.ts';

export const inventoryRouter = Router();

inventoryRouter.get(
  '/medicines',
  validateRequest({ query: medicineSearchQuerySchema }),
  asyncHandler(inventoryController.listMedicines)
);
inventoryRouter.post(
  '/medicines',
  requireOwner('Only store owners can create catalogue entries.'),
  validateRequest({ body: createMedicineSchema }),
  asyncHandler(inventoryController.createMedicine)
);

inventoryRouter.get('/batches', asyncHandler(inventoryController.listBatches));
inventoryRouter.post(
  '/batches/receive',
  validateRequest({ body: receiveBatchSchema }),
  asyncHandler(inventoryController.receiveBatch)
);
inventoryRouter.post(
  '/batches/:id/adjust',
  requirePermission(
    'canAdjustStock',
    'Only store owners or authorized staff can post physical stock adjustments.'
  ),
  validateRequest({ body: adjustBatchSchema }),
  asyncHandler(inventoryController.adjustBatch)
);
inventoryRouter.post(
  '/batches/:id/quarantine',
  validateRequest({ body: batchReasonSchema }),
  asyncHandler(inventoryController.quarantineBatch)
);
inventoryRouter.post(
  '/batches/:id/dispose',
  validateRequest({ body: batchReasonSchema }),
  asyncHandler(inventoryController.disposeBatch)
);
