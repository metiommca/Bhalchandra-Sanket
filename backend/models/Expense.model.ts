import mongoose, { Schema } from 'mongoose';
import type { Expense } from '../../src/shared/types.ts';

const ExpenseCorrectionSchema = new Schema(
  {
    oldAmount: { type: Number, required: true },
    newAmount: { type: Number, required: true },
    reason: { type: String, required: true },
    correctedBy: { type: String, required: true },
    correctedAt: { type: String, required: true },
  },
  { _id: false }
);

const ExpenseSchema = new Schema<Expense>(
  {
    id: { type: String, required: true, unique: true, index: true },
    storeId: { type: String, required: true },
    date: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    status: { type: String, enum: ['recorded', 'corrected'], required: true, default: 'recorded' },
    corrections: { type: [ExpenseCorrectionSchema], default: [] },
    createdBy: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

ExpenseSchema.index({ storeId: 1, date: -1 });

export const ExpenseModel =
  (mongoose.models.Expense as mongoose.Model<Expense>) ||
  mongoose.model<Expense>('Expense', ExpenseSchema);
