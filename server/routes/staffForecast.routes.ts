import { Router } from 'express';
import { staffForecastController } from '../controllers/staffForecast.controller.ts';
import { requireOwner } from '../middlewares/authorize.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { asyncHandler } from '../utils/asyncHandler.ts';
import { inviteStaffSchema } from '../validators/staff.validator.ts';

export const staffForecastRouter = Router();

staffForecastRouter.get(
  '/staff',
  requireOwner('Only store owners can manage staff accounts.'),
  asyncHandler(staffForecastController.listStaff)
);
staffForecastRouter.post(
  '/staff/invite',
  requireOwner('Only store owners can invite staff.'),
  validateRequest({ body: inviteStaffSchema }),
  asyncHandler(staffForecastController.inviteStaff)
);
staffForecastRouter.post(
  '/staff/:id/toggle',
  requireOwner('Only store owners can enable or disable staff.'),
  asyncHandler(staffForecastController.toggleStaff)
);

staffForecastRouter.get('/forecast', asyncHandler(staffForecastController.getForecast));
