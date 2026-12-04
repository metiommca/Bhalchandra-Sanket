import mongoose, { Schema } from 'mongoose';
import type { Batch } from '../../src/shared/types.ts';

const BatchSchema = new Schema<Batch>(
  {
    id: { type: String, required: true, unique: true, index: true },
    storeId: { type: String, required: true },
    medicineId: { type: String, required: true },
    medicineName: { type: String, required: true },
    form: { type: String, required: true },
    batchCode: { type: String, required: true, trim: true },
    expiryDate: { type: String, required: true },
    costPrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0 },
    initialQuantity: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['available', 'depleted', 'expired', 'quarantined', 'disposed'],
      required: true,
      default: 'available',
    },
    quarantineReason: { type: String },
    receivedAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

BatchSchema.index({ storeId: 1, medicineId: 1, status: 1, expiryDate: 1 });
BatchSchema.index({ storeId: 1, status: 1 });

export const BatchModel =
  (mongoose.models.Batch as mongoose.Model<Batch>) || mongoose.model<Batch>('Batch', BatchSchema);
