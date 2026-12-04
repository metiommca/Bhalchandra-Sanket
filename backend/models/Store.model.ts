import mongoose, { Schema } from 'mongoose';
import type { Store } from '../../src/shared/types.ts';

const StoreSchema = new Schema<Store>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    distanceKm: { type: Number, required: true, default: 2.5 },
    phone: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    licenceNo: { type: String, required: true, trim: true },
    gstin: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'active', 'suspended'],
      required: true,
      default: 'pending',
    },
    correctionNote: { type: String },
    verifiedAt: { type: String },
    verifiedBy: { type: String },
    lastStockUpdatedAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

StoreSchema.index({ status: 1, city: 1 });

export const StoreModel =
  (mongoose.models.Store as mongoose.Model<Store>) || mongoose.model<Store>('Store', StoreSchema);
