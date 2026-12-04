import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required.').max(254),
  password: z.string().min(1, 'Email and password are required.').max(200),
  portalRole: z.enum(['owner', 'pharmacist', 'admin']).optional(),
});

export const registerStoreSchema = z.object({
  storeName: z.string().trim().min(2, 'Store name is required.').max(150),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().min(3, 'Store address is required.').max(250),
  phone: z.string().trim().min(7, 'Valid phone number is required.').max(25),
  licenceNo: z.string().trim().min(3, 'Pharmacy licence number is required.').max(80),
  gstin: z.string().trim().min(5, 'GSTIN is required.').max(30),
  ownerName: z.string().trim().min(2, 'Owner name is required.').max(120),
  email: z.string().trim().email('Valid email address is required.').max(254),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(200),
});
