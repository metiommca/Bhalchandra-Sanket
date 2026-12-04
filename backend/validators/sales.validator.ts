import { z } from 'zod';

export const createSaleSchema = z.object({
  idempotencyKey: z.string().trim().min(1, 'Idempotency key is required for atomic sale posting.').max(128),
  customerName: z.string().trim().max(150).optional(),
  prescriptionVerified: z.boolean().optional(),
  paymentMethod: z.enum(['UPI', 'Cash']).default('UPI'),
  paymentConfirmed: z.boolean(),
  items: z
    .array(
      z.object({
        batchId: z.string().trim().min(1, 'Batch ID is required.'),
        qty: z.number().int().positive('Line quantity must be positive.'),
      })
    )
    .min(1, 'At least one medicine line item is required.'),
});

export const saveDraftSchema = z.object({
  idempotencyKey: z.string().trim().min(1, 'Draft key required.').max(128),
  customerName: z.string().trim().max(150).optional(),
  paymentMethod: z.enum(['UPI', 'Cash']).optional(),
  items: z
    .array(
      z.object({
        batchId: z.string().trim().min(1),
        qty: z.number().int().positive(),
      }).passthrough()
    )
    .default([]),
});

export const returnInvoiceSchema = z.object({
  batchId: z.string().trim().min(1, 'Batch ID is required.'),
  qty: z.coerce.number().int().positive('Positive return quantity is required.'),
  reason: z.string().trim().min(1, 'Return reason is required.').max(300),
});
