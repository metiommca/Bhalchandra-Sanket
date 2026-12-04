import { Router } from 'express';
import { adminController } from '../controllers/admin.controller.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { requireAdmin } from '../middlewares/authorize.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import {
  auditLogsQuerySchema,
  requestCorrectionSchema,
  suspendStoreSchema,
} from '../validators/admin.validator.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/stores', asyncHandler(adminController.listStores));
adminRouter.post('/stores/:id/verify', asyncHandler(adminController.verifyStore));
adminRouter.post(
  '/stores/:id/suspend',
  validateRequest({ body: suspendStoreSchema }),
  asyncHandler(adminController.suspendStore)
);
adminRouter.post('/stores/:id/reactivate', asyncHandler(adminController.reactivateStore));
adminRouter.post(
  '/stores/:id/request-correction',
  validateRequest({ body: requestCorrectionSchema }),
  asyncHandler(adminController.requestCorrection)
);

adminRouter.get(
  '/audit-logs',
  validateRequest({ query: auditLogsQuerySchema }),
  asyncHandler(adminController.listAuditLogs)
);

adminRouter.get('/backups', asyncHandler(adminController.listBackups));
adminRouter.post('/backups/snapshot', asyncHandler(adminController.createSnapshot));
adminRouter.post('/backups/:id/restore-test', asyncHandler(adminController.restoreTest));
