import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/requestId.ts';
import { salesService } from '../services/sales.service.ts';

export const salesController = {
  async createSale(req: AuthedRequest, res: Response): Promise<void> {
    const { invoice, replayed } = await salesService.completeSale(
      req.authStore!.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.status(replayed ? 200 : 201).json({ invoice });
  },

  async saveDraft(req: AuthedRequest, res: Response): Promise<void> {
    const draft = await salesService.saveDraft(req.authStore!.id, req.authUser!, req.body);
    res.json({ draft });
  },

  async listDrafts(req: AuthedRequest, res: Response): Promise<void> {
    const drafts = await salesService.listDrafts(req.authStore!.id);
    res.json({ drafts });
  },

  async listInvoices(req: AuthedRequest, res: Response): Promise<void> {
    const invoices = await salesService.listInvoices(req.authStore!.id);
    res.json({ invoices });
  },

  async returnInvoiceItem(req: AuthedRequest, res: Response): Promise<void> {
    const invoice = await salesService.processReturn(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.json({ invoice });
  },
};
