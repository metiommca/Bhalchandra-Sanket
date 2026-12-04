import type { ClientSession } from 'mongoose';
import type { PurchaseOrder, Supplier } from '../../src/shared/types.ts';
import { PurchaseOrderModel, type PurchaseOrderDocument } from '../models/PurchaseOrder.model.ts';
import { SupplierModel } from '../models/Supplier.model.ts';

export const procurementRepository = {
  async findStoreSuppliers(storeId: string): Promise<Supplier[]> {
    return SupplierModel.find({ storeId, status: 'active' })
      .select({ _id: 0 })
      .sort({ name: 1 })
      .lean();
  },

  async findStoreSupplierById(storeId: string, supplierId: string): Promise<Supplier | null> {
    return SupplierModel.findOne({ id: supplierId, storeId, status: 'active' })
      .select({ _id: 0 })
      .lean();
  },

  async createSupplier(supplier: Supplier, session?: ClientSession): Promise<Supplier> {
    await SupplierModel.create([supplier], session ? { session } : undefined);
    return supplier;
  },

  async findStorePurchaseOrders(
    storeId: string,
    filters?: { supplierId?: string; from?: string; to?: string }
  ): Promise<PurchaseOrder[]> {
    const query: Record<string, unknown> = { storeId };
    if (filters?.supplierId) {
      query.supplierId = filters.supplierId;
    }
    if (filters?.from || filters?.to) {
      const dateRange: Record<string, string> = {};
      if (filters.from) dateRange.$gte = filters.from;
      if (filters.to) dateRange.$lte = filters.to;
      query.orderDate = dateRange;
    }
    return PurchaseOrderModel.find(query)
      .select({ _id: 0, processedReceiptKeys: 0 })
      .sort({ orderDate: -1 })
      .lean();
  },

  async findStorePoById(
    storeId: string,
    poId: string,
    session?: ClientSession
  ): Promise<PurchaseOrderDocument | null> {
    return PurchaseOrderModel.findOne({ id: poId, storeId }, null, session ? { session } : undefined)
      .select({ _id: 0 })
      .lean();
  },

  async countAllPurchaseOrders(session?: ClientSession): Promise<number> {
    return PurchaseOrderModel.countDocuments({}, session ? { session } : undefined);
  },

  async createPurchaseOrder(po: PurchaseOrder, session?: ClientSession): Promise<PurchaseOrder> {
    await PurchaseOrderModel.create([{ ...po, processedReceiptKeys: [] }], session ? { session } : undefined);
    return po;
  },

  async updatePurchaseOrder(
    storeId: string,
    poId: string,
    update: {
      items?: PurchaseOrder['items'];
      status?: PurchaseOrder['status'];
      pushReceiptKey?: string;
    },
    session: ClientSession
  ): Promise<PurchaseOrder | null> {
    const ops: Record<string, unknown> = {};
    const setObj: Record<string, unknown> = {};
    if (update.items) setObj.items = update.items;
    if (update.status) setObj.status = update.status;
    if (Object.keys(setObj).length > 0) ops.$set = setObj;
    if (update.pushReceiptKey) {
      ops.$addToSet = { processedReceiptKeys: update.pushReceiptKey };
    }
    return PurchaseOrderModel.findOneAndUpdate({ id: poId, storeId }, ops, {
      returnDocument: 'after',
      session,
    })
      .select({ _id: 0, processedReceiptKeys: 0 })
      .lean();
  },
};
