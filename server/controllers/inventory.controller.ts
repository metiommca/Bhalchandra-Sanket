import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/requestId.ts';
import { inventoryService } from '../services/inventory.service.ts';

export const inventoryController = {
  async listMedicines(req: AuthedRequest, res: Response): Promise<void> {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const barcode = typeof req.query.barcode === 'string' ? req.query.barcode : undefined;
    const medicines = await inventoryService.getCatalogWithFefo(req.authStore!.id, q, barcode);
    res.json({ medicines });
  },

  async createMedicine(req: AuthedRequest, res: Response): Promise<void> {
    const result = await inventoryService.createMedicineWithOptionalBatch(
      req.authStore!.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.status(201).json(result);
  },

  async listBatches(req: AuthedRequest, res: Response): Promise<void> {
    const data = await inventoryService.getStoreBatchesOverview(req.authStore!.id);
    res.json(data);
  },

  async receiveBatch(req: AuthedRequest, res: Response): Promise<void> {
    const batch = await inventoryService.receiveDirectBatch(
      req.authStore!.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.status(201).json({ batch });
  },

  async adjustBatch(req: AuthedRequest, res: Response): Promise<void> {
    const batch = await inventoryService.adjustBatchStock(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.json({ batch });
  },

  async quarantineBatch(req: AuthedRequest, res: Response): Promise<void> {
    const { reason } = req.body as { reason?: string };
    const batch = await inventoryService.quarantineBatch(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      reason,
      req.requestId
    );
    res.json({ batch });
  },

  async disposeBatch(req: AuthedRequest, res: Response): Promise<void> {
    const { reason } = req.body as { reason?: string };
    const batch = await inventoryService.disposeBatch(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      reason,
      req.requestId
    );
    res.json({ batch });
  },
};
