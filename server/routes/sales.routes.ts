import { Router } from 'express';
import { salesController } from '../controllers/sales.controller.ts';
import { requirePermission } from '../middlewares/authorize.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import {
  createSaleSchema,
  returnInvoiceSchema,
  saveDraftSchema,
} from '../validators/sales.validator.ts';

export const salesRouter = Router();

salesRouter.post(
  '/sales',
  validateRequest({ body: createSaleSchema }),
  asyncHandler(salesController.createSale)
);
salesRouter.post(
  '/sales/draft',
  validateRequest({ body: saveDraftSchema }),
  asyncHandler(salesController.saveDraft)
);
salesRouter.get('/sales/drafts', asyncHandler(salesController.listDrafts));

salesRouter.get('/invoices', asyncHandler(salesController.listInvoices));
salesRouter.post(
  '/invoices/:id/return',
  requirePermission(
    'canApproveReturns',
    'Only store owners can approve sales returns and issue refunds.'
  ),
  validateRequest({ body: returnInvoiceSchema }),
  asyncHandler(salesController.returnInvoiceItem)
);
