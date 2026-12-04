import mongoose, { Schema } from 'mongoose';
import type { Supplier } from '../../src/shared/types.ts';

const SupplierSchema = new Schema<Supplier>(
  {
    id: { type: String, required: true, unique: true, index: true },
    storeId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    gstin: { type: String, required: true, trim: true },
    leadDays: { type: Number, required: true, min: 1 },
    phone: { type: String, required: true, trim: true },
    status: { type: String, enum: ['active', 'archived'], required: true, default: 'active' },
  },
  { timestamps: false, versionKey: false }
);

SupplierSchema.index({ storeId: 1, status: 1 });

export const SupplierModel =
  (mongoose.models.Supplier as mongoose.Model<Supplier>) ||
  mongoose.model<Supplier>('Supplier', SupplierSchema);
