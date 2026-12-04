import mongoose, { Schema } from 'mongoose';
import type { Medicine } from '../../src/shared/types.ts';

const MedicineSchema = new Schema<Medicine>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    strength: { type: String, required: true, trim: true },
    form: { type: String, required: true, trim: true },
    packSize: { type: String, required: true, trim: true },
    barcode: { type: String, required: true, trim: true },
    mrp: { type: Number, required: true, min: 0.01 },
    gstRate: { type: Number, required: true, default: 12 },
    reorderThreshold: { type: Number, required: true, min: 0, default: 25 },
    requiresPrescription: { type: Boolean, required: true, default: false },
    status: { type: String, enum: ['active', 'archived'], required: true, default: 'active' },
  },
  { timestamps: false, versionKey: false }
);

MedicineSchema.index({ status: 1, name: 1 });
MedicineSchema.index({ barcode: 1 });

export const MedicineModel =
  (mongoose.models.Medicine as mongoose.Model<Medicine>) ||
  mongoose.model<Medicine>('Medicine', MedicineSchema);
