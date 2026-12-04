import { z } from 'zod';

export const inviteStaffSchema = z.object({
  name: z.string().trim().min(1, 'Staff name is required.').max(120),
  email: z.string().trim().email('Valid email address is required.').max(254),
  canViewExpenses: z.boolean().optional(),
  canApproveReturns: z.boolean().optional(),
  canAdjustStock: z.boolean().optional(),
});
