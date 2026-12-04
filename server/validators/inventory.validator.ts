import { z } from 'zod';

const ymdDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const medicineSearchQuerySchema = z.object({
  q: z.string().max(150).optional(),
  barcode: z.string().max(80).optional(),
});

export const createMedicineSchema = z.object({
  name: z.string().trim().min(1, 'Medicine name is required.').max(150),
  strength: z.string().trim().min(1, 'Strength is required.').max(80),
  form: z.string().trim().min(1, 'Dosage form is required.').max(80),
  packSize: z.string().trim().max(40).optional(),
  barcode: z.string().trim().max(80).optional(),
  mrp: z.coerce.number().finite().positive('Positive MRP is required.'),
  gstRate: z.coerce.number().finite().min(0).max(28).optional(),
  reorderThreshold: z.coerce.number().int().min(0).optional(),
  requiresPrescription: z.boolean().optional(),
  initialBatch: z
    .object({
      batchCode: z.string().trim().min(1, 'Batch code is required.').max(60),
      expiryDate: ymdDate,
      costPrice: z.coerce.number().finite().positive('Positive cost price is required.'),
      quantity: z.coerce.number().int().min(0, 'Quantity cannot be negative.'),
    })
    .optional(),
});

export const receiveBatchSchema = z.object({
  medicineId: z.string().trim().min(1, 'Medicine ID is required.').max(60),
  batchCode: z.string().trim().min(1, 'Batch code is required.').max(60),
  expiryDate: ymdDate,
  costPrice: z.coerce.number().finite().positive('Positive cost price is required.'),
  sellingPrice: z.coerce.number().finite().positive().optional(),
  quantity: z.coerce.number().int().positive('Positive quantity is required.'),
});

export const adjustBatchSchema = z.object({
  delta: z
    .number()
    .int('Adjustment delta must be an integer.')
    .refine((n) => n !== 0, 'Non-zero numeric delta is required.'),
  reason: z.string().trim().min(1, 'Explicit adjustment reason is required.').max(300),
});

export const batchReasonSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
