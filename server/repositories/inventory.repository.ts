import type { ClientSession } from 'mongoose';
import type { Batch, Medicine, StockMovement } from '../../src/shared/types.ts';
import { BatchModel } from '../models/Batch.model.ts';
import { MedicineModel } from '../models/Medicine.model.ts';
import { StockMovementModel } from '../models/StockMovement.model.ts';
import { StoreModel } from '../models/Store.model.ts';

export const inventoryRepository = {
  async findActiveMedicines(q?: string, barcode?: string): Promise<Medicine[]> {
    const filter: Record<string, unknown> = { status: 'active' };
    if (barcode?.trim()) {
      filter.barcode = barcode.trim();
    } else if (q?.trim()) {
      const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { strength: { $regex: escaped, $options: 'i' } },
        { form: { $regex: escaped, $options: 'i' } },
        { barcode: { $regex: escaped, $options: 'i' } },
      ];
    }
    return MedicineModel.find(filter).select({ _id: 0 }).sort({ name: 1 }).lean();
  },

  async findActiveMedicineById(id: string, session?: ClientSession): Promise<Medicine | null> {
    return MedicineModel.findOne({ id, status: 'active' }, null, session ? { session } : undefined)
      .select({ _id: 0 })
      .lean();
  },

  async createMedicine(med: Medicine, session?: ClientSession): Promise<Medicine> {
    await MedicineModel.create([med], session ? { session } : undefined);
    return med;
  },

  async findStoreBatches(storeId: string, includeDisposed = false): Promise<Batch[]> {
    const filter: Record<string, unknown> = { storeId };
    if (!includeDisposed) {
      filter.status = { $ne: 'disposed' };
    }
    return BatchModel.find(filter).select({ _id: 0 }).sort({ expiryDate: 1 }).lean();
  },

  async findStoreBatchById(
    storeId: string,
    batchId: string,
    session?: ClientSession
  ): Promise<Batch | null> {
    return BatchModel.findOne({ id: batchId, storeId }, null, session ? { session } : undefined)
      .select({ _id: 0 })
      .lean();
  },

  async createBatch(batch: Batch, session?: ClientSession): Promise<Batch> {
    await BatchModel.create([batch], session ? { session } : undefined);
    return batch;
  },

  async updateBatchById(
    storeId: string,
    batchId: string,
    update: Partial<Batch>,
    session?: ClientSession
  ): Promise<Batch | null> {
    return BatchModel.findOneAndUpdate(
      { id: batchId, storeId },
      { $set: update },
      { returnDocument: 'after', ...(session ? { session } : {}) }
    )
      .select({ _id: 0 })
      .lean();
  },

  async atomicAdjustBatchQuantity(
    storeId: string,
    batchId: string,
    delta: number,
    session: ClientSession
  ): Promise<Batch | null> {
    const filter: Record<string, unknown> = { id: batchId, storeId };
    if (delta < 0) {
      filter.quantity = { $gte: Math.abs(delta) };
    }
    return BatchModel.findOneAndUpdate(
      filter,
      { $inc: { quantity: delta } },
      { returnDocument: 'after', session }
    )
      .select({ _id: 0 })
      .lean();
  },

  async atomicDecrementAvailableBatch(
    storeId: string,
    batchId: string,
    qty: number,
    referenceDate: string,
    session: ClientSession
  ): Promise<Batch | null> {
    return BatchModel.findOneAndUpdate(
      {
        id: batchId,
        storeId,
        status: 'available',
        expiryDate: { $gt: referenceDate },
        quantity: { $gte: qty },
      },
      { $inc: { quantity: -qty } },
      { returnDocument: 'after', session }
    )
      .select({ _id: 0 })
      .lean();
  },

  async appendMovement(movement: StockMovement, session?: ClientSession): Promise<StockMovement> {
    await StockMovementModel.create([movement], session ? { session } : undefined);
    return movement;
  },

  async findStoreMovements(storeId: string, limit = 60): Promise<StockMovement[]> {
    return StockMovementModel.find({ storeId })
      .select({ _id: 0 })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  },

  async touchStoreStockTimestamp(storeId: string, session?: ClientSession): Promise<void> {
    await StoreModel.updateOne(
      { id: storeId },
      { $set: { lastStockUpdatedAt: new Date().toISOString() } },
      session ? { session } : undefined
    );
  },
};
