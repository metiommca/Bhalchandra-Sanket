import { z } from 'zod';

export const suspendStoreSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const requestCorrectionSchema = z.object({
  note: z.string().trim().min(1, 'Correction note is required.').max(500),
});

export const auditLogsQuerySchema = z.object({
  q: z.string().max(150).optional(),
});
