import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/requestId.ts';
import { adminService } from '../services/admin.service.ts';

export const adminController = {
  async listStores(_req: AuthedRequest, res: Response): Promise<void> {
    const stores = await adminService.listStores();
    res.json({ stores });
  },

  async verifyStore(req: AuthedRequest, res: Response): Promise<void> {
    const store = await adminService.verifyStore(req.params.id, req.authUser!, req.requestId);
    res.json({ store });
  },

  async suspendStore(req: AuthedRequest, res: Response): Promise<void> {
    const { reason } = req.body as { reason?: string };
    const store = await adminService.suspendStore(
      req.params.id,
      req.authUser!,
      reason,
      req.requestId
    );
    res.json({ store });
  },

  async reactivateStore(req: AuthedRequest, res: Response): Promise<void> {
    const store = await adminService.reactivateStore(req.params.id, req.authUser!, req.requestId);
    res.json({ store });
  },

  async requestCorrection(req: AuthedRequest, res: Response): Promise<void> {
    const { note } = req.body as { note: string };
    const store = await adminService.requestCorrection(
      req.params.id,
      req.authUser!,
      note,
      req.requestId
    );
    res.json({ store });
  },

  async listAuditLogs(req: AuthedRequest, res: Response): Promise<void> {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const logs = await adminService.listAuditLogs(q);
    res.json({ logs });
  },

  async listBackups(_req: AuthedRequest, res: Response): Promise<void> {
    const backups = await adminService.listBackups();
    res.json({ backups });
  },

  async createSnapshot(req: AuthedRequest, res: Response): Promise<void> {
    const snapshot = await adminService.createBackupSnapshot(req.authUser!, req.requestId);
    res.status(201).json({ snapshot });
  },

  async restoreTest(req: AuthedRequest, res: Response): Promise<void> {
    const snapshot = await adminService.testBackupRestore(
      req.params.id,
      req.authUser!,
      req.requestId
    );
    res.json({ snapshot });
  },
};
