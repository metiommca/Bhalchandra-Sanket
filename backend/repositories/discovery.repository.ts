import type { Batch, Medicine, Store } from '../../src/shared/types.ts';
import { BatchModel } from '../models/Batch.model.ts';
import { MedicineModel } from '../models/Medicine.model.ts';
import {
  PatientAlertSubscriptionModel,
  type PatientAlertSubscriptionDoc,
} from '../models/PatientAlertSubscription.model.ts';
import { StoreModel } from '../models/Store.model.ts';
import { shortId } from '../utils/crypto.ts';

export const discoveryRepository = {
  async findVerifiedActiveStores(city?: string): Promise<Store[]> {
    const filter: Record<string, unknown> = { status: 'active' };
    if (city?.trim()) {
      filter.city = { $regex: `^${escapeRegex(city.trim())}$`, $options: 'i' };
    }
    return StoreModel.find(filter).select({ _id: 0 }).lean();
  },

  async findActiveMedicines(): Promise<Medicine[]> {
    return MedicineModel.find({ status: 'active' }).select({ _id: 0 }).sort({ name: 1 }).lean();
  },

  async findActiveMedicineById(id: string): Promise<Medicine | null> {
    return MedicineModel.findOne({ id, status: 'active' }).select({ _id: 0 }).lean();
  },

  async findEligibleBatchesForStores(
    storeIds: string[],
    referenceDate: string,
    medicineId?: string
  ): Promise<Batch[]> {
    if (storeIds.length === 0) return [];
    const filter: Record<string, unknown> = {
      storeId: { $in: storeIds },
      status: 'available',
      quantity: { $gt: 0 },
      expiryDate: { $gt: referenceDate },
    };
    if (medicineId) {
      filter.medicineId = medicineId;
    }
    return BatchModel.find(filter).select({ _id: 0 }).lean();
  },

  async upsertSubscription(input: {
    medicineId: string;
    medicineName: string;
    city: string;
    email: string;
  }): Promise<PatientAlertSubscriptionDoc> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await PatientAlertSubscriptionModel.findOneAndUpdate(
      { medicineId: input.medicineId, email: normalizedEmail },
      { $set: { active: true, city: input.city.trim() || 'Bengaluru' } },
      { returnDocument: 'after' }
    )
      .select({ _id: 0 })
      .lean();

    if (existing) return existing;

    const created: PatientAlertSubscriptionDoc = {
      id: shortId('PSUB', 3),
      medicineId: input.medicineId,
      medicineName: input.medicineName,
      city: input.city.trim() || 'Bengaluru',
      email: normalizedEmail,
      active: true,
      createdAt: new Date().toISOString(),
    };
    await PatientAlertSubscriptionModel.create(created);
    return created;
  },

  async deactivateSubscription(medicineId: string, email: string): Promise<void> {
    await PatientAlertSubscriptionModel.updateMany(
      { medicineId, email: email.trim().toLowerCase() },
      { $set: { active: false } }
    );
  },
};

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
