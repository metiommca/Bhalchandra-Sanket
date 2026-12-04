import { Router } from 'express';
import { financeController } from '../controllers/finance.controller.ts';
import { requireOwner, requirePermission } from '../middlewares/authorize.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import {
  correctExpenseSchema,
  createExpenseSchema,
  dailyCloseSchema,
  periodQuerySchema,
} from '../validators/finance.validator.ts';

export const financeRouter = Router();

financeRouter.get(
  '/dashboard',
  validateRequest({ query: periodQuerySchema }),
  asyncHandler(financeController.dashboard)
);

financeRouter.get(
  '/finance',
  requirePermission(
    'canViewExpenses',
    'Expenses & P&L are restricted to Store Owners unless explicitly granted.'
  ),
  validateRequest({ query: periodQuerySchema }),
  asyncHandler(financeController.summary)
);

financeRouter.post(
  '/expenses',
  requirePermission('canViewExpenses', 'Only store owners can record store expenses.'),
  validateRequest({ body: createExpenseSchema }),
  asyncHandler(financeController.recordExpense)
);

financeRouter.post(
  '/expenses/:id/correct',
  requireOwner('Only store owners can post expense corrections.'),
  validateRequest({ body: correctExpenseSchema }),
  asyncHandler(financeController.correctExpense)
);

financeRouter.post(
  '/finance/daily-close',
  requireOwner('Only store owners can close the daily ledger.'),
  validateRequest({ body: dailyCloseSchema }),
  asyncHandler(financeController.dailyClose)
);
