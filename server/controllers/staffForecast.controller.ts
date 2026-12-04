import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/requestId.ts';
import { staffForecastService } from '../services/staffForecast.service.ts';

export const staffForecastController = {
  async listStaff(req: AuthedRequest, res: Response): Promise<void> {
    const staff = await staffForecastService.listStoreStaff(req.authStore!.id);
    res.json({ staff });
  },

  async inviteStaff(req: AuthedRequest, res: Response): Promise<void> {
    const staff = await staffForecastService.inviteStaff(
      req.authStore!.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.status(201).json({ staff });
  },

  async toggleStaff(req: AuthedRequest, res: Response): Promise<void> {
    const staff = await staffForecastService.toggleStaffStatus(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      req.requestId
    );
    res.json({ staff });
  },

  async getForecast(req: AuthedRequest, res: Response): Promise<void> {
    const data = await staffForecastService.getDemandForecast(req.authStore!.id);
    res.json(data);
  },
};
