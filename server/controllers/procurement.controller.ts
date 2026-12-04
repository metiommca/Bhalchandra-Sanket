import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/requestId.ts';
import { procurementService } from '../services/procurement.service.ts';

export const procurementController = {
  async list(req: AuthedRequest, res: Response): Promise<void> {
    const supplierId =
      typeof req.query.supplierId === 'string' ? req.query.supplierId : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;

    const data = await procurementService.listPurchaseOrdersAndSuppliers(req.authStore!.id, {
      supplierId,
      from,
      to,
    });
    res.json(data);
  },

  async createSupplier(req: AuthedRequest, res: Response): Promise<void> {
    const supplier = await procurementService.createSupplier(
      req.authStore!.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.status(201).json({ supplier });
  },

  async createPurchaseOrder(req: AuthedRequest, res: Response): Promise<void> {
    const purchaseOrder = await procurementService.createPurchaseOrder(
      req.authStore!.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.status(201).json({ purchaseOrder });
  },

  async receiveItem(req: AuthedRequest, res: Response): Promise<void> {
    const result = await procurementService.receivePurchaseOrderItem(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.json(result);
  },

  async cancelPurchaseOrder(req: AuthedRequest, res: Response): Promise<void> {
    const purchaseOrder = await procurementService.cancelPurchaseOrder(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      req.requestId
    );
    res.json({ purchaseOrder });
  },
};
