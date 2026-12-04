import mongoose, { Schema } from 'mongoose';
import type { DailyClose } from '../../src/shared/types.ts';

const DailyCloseSchema = new Schema<DailyClose>(
  {
    id: { type: String, required: true },
    storeId: { type: String, required: true },
    date: { type: String, required: true },
    shiftLabel: { type: String, required: true },
    expectedCash: { type: Number, required: true },
    countedCash: { type: Number, required: true, min: 0 },
    confirmedUpi: { type: Number, required: true },
    paidExpenses: { type: Number, required: true },
    variance: { type: Number, required: true },
    closedBy: { type: String, required: true },
    closedAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

DailyCloseSchema.index({ storeId: 1, date: 1 }, { unique: true });

export const DailyCloseModel =
  (mongoose.models.DailyClose as mongoose.Model<DailyClose>) ||
  mongoose.model<DailyClose>('DailyClose', DailyCloseSchema);
