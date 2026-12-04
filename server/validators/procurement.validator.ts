import { z } from 'zod';

const ymdDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

export const purchaseOrderQuerySchema = z.object({
  supplierId: z.string().trim().max(60).optional(),
  from: ymdDate.optional(),
  to: ymdDate.optional(),
});

export const createSupplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required.').max(150),
  gstin: z.string().trim().min(5, 'Supplier GSTIN is required.').max(30),
  leadDays: z.coerce.number().int().positive('Positive lead days are required.'),
  phone: z.string().trim().max(25).optional(),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().trim().min(1, 'Supplier is required.'),
  status: z.enum(['draft', 'sent']).optional(),
  items: z
    .array(
      z.object({
        medicineId: z.string().trim().min(1),
        orderedQty: z.coerce.number().int().positive('Positive ordered quantity is required.'),
        unitCost: z.coerce.number().finite().positive('Positive unit cost is required.'),
      })
    )
    .min(1, 'At least one positive line item is required.'),
});

export const receivePurchaseOrderSchema = z.object({
  medicineId: z.string().trim().min(1, 'Medicine ID is required.'),
  batchCode: z.string().trim().min(1, 'Batch code is required.').max(60),
  expiryDate: ymdDate,
  receiveQty: z.coerce.number().int().positive('Positive receive quantity is required.'),
  unitCost: z.coerce.number().finite().positive().optional(),
  allowExcessCorrection: z.boolean().optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
});
