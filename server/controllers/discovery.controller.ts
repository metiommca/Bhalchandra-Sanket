import type { Request, Response } from 'express';
import { discoveryService } from '../services/discovery.service.ts';

export const discoveryController = {
  async searchMedicines(req: Request, res: Response): Promise<void> {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const city = typeof req.query.city === 'string' ? req.query.city : undefined;
    const data = await discoveryService.searchMedicines({ q, city });
    res.json(data);
  },

  async getAvailability(req: Request, res: Response): Promise<void> {
    const city = typeof req.query.city === 'string' ? req.query.city : undefined;
    const data = await discoveryService.getMedicineAvailability({
      medicineId: req.params.id,
      city,
    });
    res.json(data);
  },

  async subscribeAlert(req: Request, res: Response): Promise<void> {
    const { medicineId, email, city } = req.body as {
      medicineId: string;
      email: string;
      city?: string;
    };
    const subscription = await discoveryService.subscribeAlert({ medicineId, email, city });
    res.json({ subscription });
  },

  async unsubscribeAlert(req: Request, res: Response): Promise<void> {
    const { medicineId, email } = req.body as { medicineId: string; email: string };
    await discoveryService.unsubscribeAlert({ medicineId, email });
    res.json({ unsubscribed: true });
  },
};
