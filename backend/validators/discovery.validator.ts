import { z } from 'zod';

export const searchMedicinesQuerySchema = z.object({
  q: z.string().max(150).optional(),
  city: z.string().max(80).optional(),
});

export const medicineAvailabilityQuerySchema = z.object({
  city: z.string().max(80).optional(),
});

export const subscribeAlertSchema = z.object({
  medicineId: z.string().trim().min(1, 'Valid medicine ID is required.').max(60),
  email: z.string().trim().email('Valid medicine ID and email address are required.').max(254),
  city: z.string().trim().max(80).optional(),
});

export const unsubscribeAlertSchema = z.object({
  medicineId: z.string().trim().min(1, 'Medicine ID and email are required.').max(60),
  email: z.string().trim().email('Medicine ID and email are required.').max(254),
});
