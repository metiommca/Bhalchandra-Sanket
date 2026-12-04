import mongoose, { Schema } from 'mongoose';
import type { PurchaseOrder } from '../../src/shared/types.ts';

export interface PurchaseOrderDocument extends PurchaseOrder {
  processedReceiptKeys?: string[];
}

const PurchaseOrderItemSchema = new Schema(
  {
    medicineId: { type: String, required: true },
    medicineName: { type: String, required: true },
    orderedQty: { type: Number, required: true, min: 1 },
    receivedQty: { type: Number, required: true, min: 0, default: 0 },
    unitCost: { type: Number, required: true, min: 0.01 },
  },
  { _id: false }
);

const PurchaseOrderSchema = new Schema<PurchaseOrderDocument>(
  {
    id: { type: String, required: true, unique: true, index: true },
    storeId: { type: String, required: true },
    supplierId: { type: String, required: true },
    supplierName: { type: String, required: true },
    orderDate: { type: String, required: true },
    status: {
      type: String,
      enum: ['draft', 'sent', 'partial', 'received', 'cancelled'],
      required: true,
      default: 'sent',
    },
    items: { type: [PurchaseOrderItemSchema], required: true },
    totalAmount: { type: Number, required: true, min: 0 },
    processedReceiptKeys: { type: [String], default: [] },
  },
  { timestamps: false, versionKey: false }
);

PurchaseOrderSchema.index({ storeId: 1, orderDate: -1 });
PurchaseOrderSchema.index({ storeId: 1, status: 1 });

export const PurchaseOrderModel =
  (mongoose.models.PurchaseOrder as mongoose.Model<PurchaseOrderDocument>) ||
  mongoose.model<PurchaseOrderDocument>('PurchaseOrder', PurchaseOrderSchema);
