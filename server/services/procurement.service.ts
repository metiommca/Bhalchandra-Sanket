import type {
  Batch,
  PurchaseOrder,
  PurchaseOrderItem,
  Supplier,
  UserAccount,
} from '../../src/shared/types.ts';
import { withDbTransaction } from '../config/database.ts';
import { getNextSequence } from '../models/Counter.model.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { inventoryRepository } from '../repositories/inventory.repository.ts';
import { outboxRepository } from '../repositories/outbox.repository.ts';
import { procurementRepository } from '../repositories/procurement.repository.ts';
import { AppError } from '../utils/appError.ts';
import { shortId } from '../utils/crypto.ts';
import { getReferenceToday, isBatchExpired } from '../utils/date.ts';

export const procurementService = {
  async listPurchaseOrdersAndSuppliers(
    storeId: string,
    filters?: { supplierId?: string; from?: string; to?: string }
  ): Promise<{ purchaseOrders: PurchaseOrder[]; suppliers: Supplier[] }> {
    const [purchaseOrders, suppliers] = await Promise.all([
      procurementRepository.findStorePurchaseOrders(storeId, filters),
      procurementRepository.findStoreSuppliers(storeId),
    ]);
    return { purchaseOrders, suppliers };
  },

  async createSupplier(
    storeId: string,
    actor: UserAccount,
    input: { name: string; gstin: string; leadDays: number; phone?: string },
    requestId?: string
  ): Promise<Supplier> {
    return withDbTransaction(async (session) => {
      const created: Supplier = {
        id: shortId('SUP', 3),
        storeId,
        name: input.name.trim(),
        gstin: input.gstin.trim().toUpperCase(),
        leadDays: Number(input.leadDays),
        phone: input.phone?.trim() || '+918040000000',
        status: 'active',
      };
      await procurementRepository.createSupplier(created, session);
      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'SUPPLIER_CREATED',
          entity: created.id,
          details: `Added supplier ${created.name}`,
          requestId,
        },
        session
      );
      return created;
    });
  },

  async createPurchaseOrder(
    storeId: string,
    actor: UserAccount,
    input: {
      supplierId: string;
      status?: 'draft' | 'sent';
      items: Array<{ medicineId: string; orderedQty: number; unitCost: number }>;
    },
    requestId?: string
  ): Promise<PurchaseOrder> {
    const supplier = await procurementRepository.findStoreSupplierById(storeId, input.supplierId);
    if (!supplier) {
      throw AppError.notFound('Supplier not found for this store.');
    }

    const poItems: PurchaseOrderItem[] = [];
    for (const line of input.items) {
      const med = await inventoryRepository.findActiveMedicineById(line.medicineId);
      if (!med) {
        throw AppError.notFound(`Medicine ${line.medicineId} not found.`);
      }
      poItems.push({
        medicineId: med.id,
        medicineName: med.name,
        orderedQty: Number(line.orderedQty),
        receivedQty: 0,
        unitCost: Number(line.unitCost),
      });
    }

    const totalAmount = Number(
      poItems.reduce((sum, i) => sum + i.orderedQty * i.unitCost, 0).toFixed(2)
    );
    const refToday = getReferenceToday();

    const seq = await getNextSequence('po', 8841);

    return withDbTransaction(async (session) => {
      const created: PurchaseOrder = {
        id: `PO-${seq}`,
        storeId,
        supplierId: supplier.id,
        supplierName: supplier.name,
        orderDate: refToday,
        status: input.status === 'draft' ? 'draft' : 'sent',
        items: poItems,
        totalAmount,
      };
      await procurementRepository.createPurchaseOrder(created, session);
      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'PO_CREATED',
          entity: created.id,
          details: `Created PO ${created.id} for ${supplier.name} (₹${totalAmount.toFixed(2)})`,
          requestId,
        },
        session
      );
      return created;
    });
  },

  async receivePurchaseOrderItem(
    storeId: string,
    poId: string,
    actor: UserAccount,
    input: {
      medicineId: string;
      batchCode: string;
      expiryDate: string;
      receiveQty: number;
      unitCost?: number;
      allowExcessCorrection?: boolean;
      idempotencyKey?: string;
    },
    requestId?: string
  ): Promise<{ purchaseOrder: PurchaseOrder; batch: Batch | null }> {
    const refToday = getReferenceToday();

    return withDbTransaction(async (session) => {
      const po = await procurementRepository.findStorePoById(storeId, poId, session);
      if (!po) {
        throw AppError.notFound('Purchase order not found.');
      }
      if (po.status === 'cancelled') {
        throw AppError.badRequest('Cannot receive against a cancelled PO.');
      }

      if (
        input.idempotencyKey &&
        po.processedReceiptKeys?.includes(input.idempotencyKey)
      ) {
        const { processedReceiptKeys: _ignored, ...cleanPo } = po;
        return { purchaseOrder: cleanPo, batch: null };
      }

      const lineIndex = po.items.findIndex((i) => i.medicineId === input.medicineId);
      if (lineIndex === -1) {
        throw AppError.badRequest('Medicine is not on this purchase order.');
      }

      const line = po.items[lineIndex];
      if (line.receivedQty + input.receiveQty > line.orderedQty && !input.allowExcessCorrection) {
        throw AppError.conflict(
          `Excess receipt blocked (${line.receivedQty + input.receiveQty} > ordered ${
            line.orderedQty
          }). Owner approval required.`
        );
      }
      if (line.receivedQty + input.receiveQty > line.orderedQty && actor.role !== 'owner') {
        throw AppError.forbidden('Only store owners can approve excess delivery corrections.');
      }

      const med = await inventoryRepository.findActiveMedicineById(input.medicineId, session);
      if (!med) {
        throw AppError.notFound('Medicine not found in active catalogue.');
      }

      const updatedItems = po.items.map((item, idx) =>
        idx === lineIndex
          ? { ...item, receivedQty: item.receivedQty + input.receiveQty }
          : item
      );
      const allReceived = updatedItems.every((i) => i.receivedQty >= i.orderedQty);
      const nextStatus: PurchaseOrder['status'] = allReceived ? 'received' : 'partial';

      const updatedPo = (await procurementRepository.updatePurchaseOrder(
        storeId,
        po.id,
        {
          items: updatedItems,
          status: nextStatus,
          pushReceiptKey: input.idempotencyKey,
        },
        session
      ))!;

      const cost = Number(input.unitCost ?? line.unitCost);
      const expired = isBatchExpired(input.expiryDate, refToday);

      const batch: Batch = {
        id: shortId('BAT', 3),
        storeId,
        medicineId: med.id,
        medicineName: med.name,
        form: med.form,
        batchCode: input.batchCode.trim().toUpperCase(),
        expiryDate: input.expiryDate,
        costPrice: cost,
        sellingPrice: med.mrp,
        quantity: input.receiveQty,
        initialQuantity: input.receiveQty,
        status: expired ? 'quarantined' : 'available',
        quarantineReason: expired ? 'Expired on delivery' : undefined,
        receivedAt: new Date().toISOString(),
      };
      await inventoryRepository.createBatch(batch, session);

      await inventoryRepository.appendMovement(
        {
          id: shortId('MOV', 3),
          storeId,
          batchId: batch.id,
          batchCode: batch.batchCode,
          medicineId: med.id,
          medicineName: med.name,
          type: 'RECEIPT',
          delta: input.receiveQty,
          beforeQty: 0,
          afterQty: input.receiveQty,
          reason: `Received against ${po.id}`,
          referenceId: po.id,
          actorName: actor.name,
          createdAt: new Date().toISOString(),
        },
        session
      );

      await inventoryRepository.touchStoreStockTimestamp(storeId, session);
      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'PO_RECEIVED',
          entity: po.id,
          details: `Received ${input.receiveQty} units of ${med.name} (Batch ${batch.batchCode}) against ${po.id}`,
          requestId,
        },
        session
      );

      await outboxRepository.enqueue(
        {
          storeId,
          eventType: 'PO_RECEIVED',
          payload: { poId: po.id, batchId: batch.id, medicineId: med.id },
        },
        session
      );

      return { purchaseOrder: updatedPo, batch };
    });
  },

  async cancelPurchaseOrder(
    storeId: string,
    poId: string,
    actor: UserAccount,
    requestId?: string
  ): Promise<PurchaseOrder> {
    return withDbTransaction(async (session) => {
      const po = await procurementRepository.findStorePoById(storeId, poId, session);
      if (!po) {
        throw AppError.notFound('Purchase order not found.');
      }
      if (po.status === 'received' || po.status === 'cancelled') {
        throw AppError.conflict(`Cannot cancel a purchase order in ${po.status} state.`);
      }

      const updated = (await procurementRepository.updatePurchaseOrder(
        storeId,
        po.id,
        { status: 'cancelled' },
        session
      ))!;

      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'PO_CANCELLED',
          entity: po.id,
          beforeValue: po.status,
          afterValue: 'cancelled',
          details: `Cancelled purchase order ${po.id} (${po.supplierName})`,
          requestId,
        },
        session
      );

      return updated;
    });
  },
};
