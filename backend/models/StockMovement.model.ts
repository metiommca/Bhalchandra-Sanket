import mongoose, { Schema } from 'mongoose';
import type { StockMovement } from '../../src/shared/types.ts';

const StockMovementSchema = new Schema<StockMovement>(
  {
    id: { type: String, required: true, unique: true, index: true },
    storeId: { type: String, required: true },
    batchId: { type: String, required: true },
    batchCode: { type: String, required: true },
    medicineId: { type: String, required: true },
    medicineName: { type: String, required: true },
    type: {
      type: String,
      enum: ['RECEIPT', 'SALE', 'ADJUSTMENT', 'QUARANTINE', 'DISPOSAL', 'RETURN_QUARANTINE'],
      required: true,
    },
    delta: { type: Number, required: true },
    beforeQty: { type: Number, required: true, min: 0 },
    afterQty: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true },
    referenceId: { type: String, required: true },
    actorName: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

StockMovementSchema.index({ storeId: 1, createdAt: -1 });
StockMovementSchema.index({ storeId: 1, batchId: 1 });

export const StockMovementModel =
  (mongoose.models.StockMovement as mongoose.Model<StockMovement>) ||
  mongoose.model<StockMovement>('StockMovement', StockMovementSchema);
