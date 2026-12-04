import type { ClientSession } from 'mongoose';
import type { Store } from '../../src/shared/types.ts';
import { BackupSnapshotModel, type BackupSnapshotDocument } from '../models/BackupSnapshot.model.ts';
import { BatchModel } from '../models/Batch.model.ts';
import { LicenceModel } from '../models/Licence.model.ts';
import { SaleInvoiceModel } from '../models/SaleInvoice.model.ts';
import { StoreModel } from '../models/Store.model.ts';
import { UserModel } from '../models/User.model.ts';

export const adminRepository = {
  async findAllStores(): Promise<Store[]> {
    return StoreModel.find({}).select({ _id: 0 }).sort({ id: 1 }).lean();
  },

  async findStoreById(storeId: string, session?: ClientSession): Promise<Store | null> {
    return StoreModel.findOne({ id: storeId }, null, session ? { session } : undefined)
      .select({ _id: 0 })
      .lean();
  },

  async updateStore(
    storeId: string,
    update: Partial<Store> & { $unset?: Record<string, 1> },
    session: ClientSession
  ): Promise<Store | null> {
    const { $unset, ...setFields } = update;
    const ops: Record<string, unknown> = {};
    if (Object.keys(setFields).length > 0) ops.$set = setFields;
    if ($unset) ops.$unset = $unset;
    return StoreModel.findOneAndUpdate({ id: storeId }, ops, {
      returnDocument: 'after',
      session,
    })
      .select({ _id: 0 })
      .lean();
  },

  async activateStoreLicence(
    storeId: string,
    actorName: string,
    session: ClientSession
  ): Promise<void> {
    await LicenceModel.updateOne(
      { storeId },
      {
        $set: {
          status: 'active',
          activatedAt: new Date().toISOString(),
          activatedBy: actorName,
        },
      },
      { session }
    );
  },

  async findStoreUserIds(storeId: string, session?: ClientSession): Promise<string[]> {
    const users = await UserModel.find({ storeId }, { id: 1, _id: 0 }, session ? { session } : undefined).lean();
    return users.map((u) => u.id);
  },

  async listBackups(): Promise<BackupSnapshotDocument[]> {
    return BackupSnapshotModel.find({}).select({ _id: 0 }).sort({ createdAt: -1 }).lean();
  },

  async findBackupById(
    id: string,
    session?: ClientSession
  ): Promise<BackupSnapshotDocument | null> {
    return BackupSnapshotModel.findOne({ id }, null, session ? { session } : undefined)
      .select({ _id: 0 })
      .lean();
  },

  async createBackup(
    snapshot: BackupSnapshotDocument,
    session?: ClientSession
  ): Promise<BackupSnapshotDocument> {
    await BackupSnapshotModel.create([snapshot], session ? { session } : undefined);
    return snapshot;
  },

  async updateBackup(
    id: string,
    update: Partial<BackupSnapshotDocument>,
    session: ClientSession
  ): Promise<BackupSnapshotDocument | null> {
    return BackupSnapshotModel.findOneAndUpdate(
      { id },
      { $set: update },
      { returnDocument: 'after', session }
    )
      .select({ _id: 0 })
      .lean();
  },

  async getReconciliationMetrics(session?: ClientSession): Promise<{
    storeCount: number;
    batchCount: number;
    invoiceCount: number;
    batchUnitsSum: number;
    invoiceTotalSum: number;
  }> {
    const opts = session ? { session } : undefined;
    // Sequential when sharing a ClientSession inside a MongoDB transaction
    const storeCount = await StoreModel.countDocuments({}, opts);
    const batches = await BatchModel.find({}, { quantity: 1, _id: 0 }, opts).lean();
    const invoices = await SaleInvoiceModel.find(
      { status: { $ne: 'draft' } },
      { totalAmount: 1, _id: 0 },
      opts
    ).lean();

    return {
      storeCount,
      batchCount: batches.length,
      invoiceCount: invoices.length,
      batchUnitsSum: batches.reduce((s, b) => s + b.quantity, 0),
      invoiceTotalSum: Number(invoices.reduce((s, i) => s + i.totalAmount, 0).toFixed(2)),
    };
  },
};
