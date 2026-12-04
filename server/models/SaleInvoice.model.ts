import mongoose, { Schema } from 'mongoose';
import type { SaleInvoice } from '../../src/shared/types.ts';

const SaleLineItemSchema = new Schema(
  {
    medicineId: { type: String, required: true },
    medicineName: { type: String, required: true },
    batchId: { type: String, required: true },
    batchCode: { type: String, required: true },
    expiryDate: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    rate: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, default: 12 },
  },
  { _id: false }
);

const ReturnLineRecordSchema = new Schema(
  {
    medicineId: { type: String, required: true },
    medicineName: { type: String, required: true },
    batchId: { type: String, required: true },
    batchCode: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    refundAmount: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true },
    returnedAt: { type: String, required: true },
    actorName: { type: String, required: true },
  },
  { _id: false }
);

const SaleInvoiceSchema = new Schema<SaleInvoice>(
  {
    id: { type: String, required: true, unique: true, index: true },
    storeId: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    customerName: { type: String, required: true, default: 'Walk-in' },
    prescriptionVerified: { type: Boolean, required: true, default: false },
    items: { type: [SaleLineItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0 },
    gstAmount: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    cogsTotal: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ['UPI', 'Cash'], required: true },
    paymentConfirmed: { type: Boolean, required: true, default: false },
    status: {
      type: String,
      enum: ['draft', 'completed', 'returned_quarantined', 'partially_returned'],
      required: true,
    },
    returnedItems: { type: [ReturnLineRecordSchema], default: [] },
    createdBy: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

SaleInvoiceSchema.index({ storeId: 1, idempotencyKey: 1 }, { unique: true });
SaleInvoiceSchema.index({ storeId: 1, createdAt: -1 });
SaleInvoiceSchema.index({ storeId: 1, status: 1 });

export const SaleInvoiceModel =
  (mongoose.models.SaleInvoice as mongoose.Model<SaleInvoice>) ||
  mongoose.model<SaleInvoice>('SaleInvoice', SaleInvoiceSchema);
