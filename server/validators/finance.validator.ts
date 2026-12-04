import { z } from 'zod';

const ymdDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const periodQuerySchema = z.object({
  period: z.enum(['today', '7d', 'month', 'dec1_3']).optional(),
});

export const createExpenseSchema = z.object({
  date: ymdDate,
  category: z.string().trim().min(1, 'Category is required.').max(80),
  description: z.string().trim().min(1, 'Description is required.').max(300),
  amount: z.coerce.number().finite().positive('Positive expense amount is required.'),
});

export const correctExpenseSchema = z.object({
  newAmount: z.coerce.number().finite().positive('Positive corrected amount is required.'),
  reason: z.string().trim().min(1, 'Correction reason is required.').max(300),
});

export const dailyCloseSchema = z.object({
  countedCash: z.coerce.number().finite().min(0, 'Valid non-negative counted cash amount required.'),
});
