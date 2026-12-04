import type { ClientSession } from 'mongoose';
import type { ReturnLineRecord, SaleInvoice } from '../../src/shared/types.ts';
import { SaleInvoiceModel } from '../models/SaleInvoice.model.ts';

export const salesRepository = {
  async findNonDraftByIdempotencyKey(
    storeId: string,
    idempotencyKey: string,
    session?: ClientSession
  ): Promise<SaleInvoice | null> {
    return SaleInvoiceModel.findOne(
      { storeId, idempotencyKey, status: { $ne: 'draft' } },
      null,
      session ? { session } : undefined
    )
      .select({ _id: 0 })
      .lean();
  },

  async findDraftByIdempotencyKey(
    storeId: string,
    idempotencyKey: string,
    session?: ClientSession
  ): Promise<SaleInvoice | null> {
    return SaleInvoiceModel.findOne(
      { storeId, idempotencyKey, status: 'draft' },
      null,
      session ? { session } : undefined
    )
      .select({ _id: 0 })
      .lean();
  },

  async deleteDraftByIdempotencyKey(
    storeId: string,
    idempotencyKey: string,
    session?: ClientSession
  ): Promise<void> {
    await SaleInvoiceModel.deleteMany(
      { storeId, idempotencyKey, status: 'draft' },
      session ? { session } : undefined
    );
  },

  async countNonDraftAllStores(session?: ClientSession): Promise<number> {
    return SaleInvoiceModel.countDocuments(
      { status: { $ne: 'draft' } },
      session ? { session } : undefined
    );
  },

  async createInvoice(invoice: SaleInvoice, session?: ClientSession): Promise<SaleInvoice> {
    await SaleInvoiceModel.create([invoice], session ? { session } : undefined);
    return invoice;
  },

  async upsertDraft(draft: SaleInvoice): Promise<SaleInvoice> {
    const updated = await SaleInvoiceModel.findOneAndUpdate(
      { storeId: draft.storeId, idempotencyKey: draft.idempotencyKey, status: 'draft' },
      {
        $set: {
          customerName: draft.customerName,
          paymentMethod: draft.paymentMethod,
          items: draft.items,
          subtotal: draft.subtotal,
          gstAmount: draft.gstAmount,
          totalAmount: draft.totalAmount,
          cogsTotal: draft.cogsTotal,
        },
      },
      { returnDocument: 'after' }
    )
      .select({ _id: 0 })
      .lean();

    if (updated) return updated;
    await SaleInvoiceModel.create(draft);
    return draft;
  },

  async findStoreDrafts(storeId: string): Promise<SaleInvoice[]> {
    return SaleInvoiceModel.find({ storeId, status: 'draft' })
      .select({ _id: 0 })
      .sort({ createdAt: -1 })
      .lean();
  },

  async findStoreInvoices(storeId: string): Promise<SaleInvoice[]> {
    return SaleInvoiceModel.find({ storeId, status: { $ne: 'draft' } })
      .select({ _id: 0 })
      .sort({ createdAt: -1 })
      .lean();
  },

  async findStoreInvoiceById(
    storeId: string,
    invoiceId: string,
    session?: ClientSession
  ): Promise<SaleInvoice | null> {
    return SaleInvoiceModel.findOne(
      { id: invoiceId, storeId, status: { $ne: 'draft' } },
      null,
      session ? { session } : undefined
    )
      .select({ _id: 0 })
      .lean();
  },

  async recordReturnOnInvoice(
    storeId: string,
    invoiceId: string,
    returnRecord: ReturnLineRecord,
    newStatus: SaleInvoice['status'],
    session: ClientSession
  ): Promise<SaleInvoice | null> {
    return SaleInvoiceModel.findOneAndUpdate(
      { id: invoiceId, storeId, status: { $ne: 'draft' } },
      {
        $push: { returnedItems: returnRecord },
        $set: { status: newStatus },
      },
      { returnDocument: 'after', session }
    )
      .select({ _id: 0 })
      .lean();
  },
};
