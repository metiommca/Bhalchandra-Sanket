import type {
  Batch,
  ReturnLineRecord,
  SaleInvoice,
  SaleLineItem,
  UserAccount,
} from '../../src/shared/types.ts';
import { withDbTransaction } from '../config/database.ts';
import { getNextSequence } from '../models/Counter.model.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { inventoryRepository } from '../repositories/inventory.repository.ts';
import { outboxRepository } from '../repositories/outbox.repository.ts';
import { salesRepository } from '../repositories/sales.repository.ts';
import { AppError } from '../utils/appError.ts';
import { shortId } from '../utils/crypto.ts';
import { currentISTTimestamp, getReferenceToday, isBatchExpired } from '../utils/date.ts';

export const salesService = {
  async completeSale(
    storeId: string,
    actor: UserAccount,
    input: {
      idempotencyKey: string;
      customerName?: string;
      prescriptionVerified?: boolean;
      paymentMethod: 'UPI' | 'Cash';
      paymentConfirmed: boolean;
      items: Array<{ batchId: string; qty: number }>;
    },
    requestId?: string
  ): Promise<{ invoice: SaleInvoice; replayed: boolean }> {
    if (!input.paymentConfirmed) {
      throw AppError.badRequest(
        'Payment must be confirmed before finalizing invoice. Draft preserved.'
      );
    }

    const refToday = getReferenceToday();

    return withDbTransaction(async (session) => {
      // Idempotent replay check inside transaction
      const existing = await salesRepository.findNonDraftByIdempotencyKey(
        storeId,
        input.idempotencyKey,
        session
      );
      if (existing) {
        return { invoice: existing, replayed: true };
      }

      const resolvedLines: SaleLineItem[] = [];

      for (const reqItem of input.items) {
        const batch = await inventoryRepository.findStoreBatchById(
          storeId,
          reqItem.batchId,
          session
        );
        if (!batch) {
          throw AppError.badRequest(`Batch ${reqItem.batchId} not found in store inventory.`);
        }
        if (batch.status === 'quarantined' || batch.status === 'disposed') {
          throw AppError.badRequest(
            `${batch.medicineName} (${batch.batchCode}) is ${batch.status} and cannot be sold.`
          );
        }
        if (isBatchExpired(batch.expiryDate, refToday)) {
          throw AppError.badRequest(
            `${batch.medicineName} (${batch.batchCode}) expired on ${batch.expiryDate}.`
          );
        }

        const med = await inventoryRepository.findActiveMedicineById(batch.medicineId, session);
        if (med?.requiresPrescription && !input.prescriptionVerified) {
          throw AppError.badRequest(
            `Counter prescription check required for ${batch.medicineName}.`
          );
        }

        // Conditional atomic decrement prevents concurrent overselling
        const decremented = await inventoryRepository.atomicDecrementAvailableBatch(
          storeId,
          batch.id,
          reqItem.qty,
          refToday,
          session
        );
        if (!decremented) {
          throw AppError.conflict(
            `Insufficient stock for ${batch.medicineName} (${batch.batchCode}). Available: ${batch.quantity}, requested: ${reqItem.qty}.`
          );
        }

        const beforeQty = decremented.quantity + reqItem.qty;
        if (decremented.quantity === 0) {
          await inventoryRepository.updateBatchById(
            storeId,
            batch.id,
            { status: 'depleted' },
            session
          );
        }

        await inventoryRepository.appendMovement(
          {
            id: shortId('MOV', 3),
            storeId,
            batchId: batch.id,
            batchCode: batch.batchCode,
            medicineId: batch.medicineId,
            medicineName: batch.medicineName,
            type: 'SALE',
            delta: -reqItem.qty,
            beforeQty,
            afterQty: decremented.quantity,
            reason: 'Counter POS sale',
            referenceId: input.idempotencyKey,
            actorName: actor.name,
            createdAt: new Date().toISOString(),
          },
          session
        );

        const amount = Number((batch.sellingPrice * reqItem.qty).toFixed(2));
        resolvedLines.push({
          medicineId: batch.medicineId,
          medicineName: `${batch.medicineName}${med?.packSize ? ` (${med.packSize})` : ''}`,
          batchId: batch.id,
          batchCode: batch.batchCode,
          expiryDate: batch.expiryDate,
          qty: reqItem.qty,
          rate: batch.sellingPrice,
          costPrice: batch.costPrice,
          amount,
          gstRate: med?.gstRate ?? 12,
        });
      }

      const subtotal = Number(resolvedLines.reduce((sum, l) => sum + l.amount, 0).toFixed(2));
      const gstAmount = Number(
        resolvedLines
          .reduce((sum, l) => sum + (l.amount * l.gstRate) / (100 + l.gstRate), 0)
          .toFixed(2)
      );
      const cogsTotal = Number(
        resolvedLines.reduce((sum, l) => sum + l.costPrice * l.qty, 0).toFixed(2)
      );

      const seq = await getNextSequence('invoice', 1048);
      const invoiceId = `INV-${refToday.slice(0, 4)}-${seq}`;

      const created: SaleInvoice = {
        id: invoiceId,
        storeId,
        idempotencyKey: input.idempotencyKey,
        customerName: input.customerName?.trim() || 'Walk-in',
        prescriptionVerified: Boolean(input.prescriptionVerified),
        items: resolvedLines,
        subtotal,
        gstAmount,
        totalAmount: subtotal,
        cogsTotal,
        paymentMethod: input.paymentMethod === 'Cash' ? 'Cash' : 'UPI',
        paymentConfirmed: true,
        status: 'completed',
        returnedItems: [],
        createdBy: actor.name,
        createdAt: currentISTTimestamp(refToday),
      };

      await salesRepository.deleteDraftByIdempotencyKey(storeId, input.idempotencyKey, session);
      await salesRepository.createInvoice(created, session);
      await inventoryRepository.touchStoreStockTimestamp(storeId, session);

      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'SALE_COMPLETED',
          entity: created.id,
          details: `Counter sale completed via ${created.paymentMethod} (₹${created.totalAmount.toFixed(2)})`,
          requestId,
        },
        session
      );

      await outboxRepository.enqueue(
        {
          storeId,
          eventType: 'SALE_COMPLETED',
          payload: {
            invoiceId: created.id,
            totalAmount: created.totalAmount,
            batchIds: resolvedLines.map((l) => l.batchId),
          },
        },
        session
      );

      return { invoice: created, replayed: false };
    });
  },

  async saveDraft(
    storeId: string,
    actor: UserAccount,
    input: {
      idempotencyKey: string;
      customerName?: string;
      paymentMethod?: 'UPI' | 'Cash';
      items: Array<{ batchId: string; qty: number }>;
    }
  ): Promise<SaleInvoice> {
    // Recompute prices server-side from actual store batches (never trust client amounts)
    const resolvedItems: SaleLineItem[] = [];
    for (const item of input.items) {
      const batch = await inventoryRepository.findStoreBatchById(storeId, item.batchId);
      if (!batch) continue;
      const med = await inventoryRepository.findActiveMedicineById(batch.medicineId);
      const amount = Number((batch.sellingPrice * item.qty).toFixed(2));
      resolvedItems.push({
        medicineId: batch.medicineId,
        medicineName: `${batch.medicineName}${med?.packSize ? ` (${med.packSize})` : ''}`,
        batchId: batch.id,
        batchCode: batch.batchCode,
        expiryDate: batch.expiryDate,
        qty: item.qty,
        rate: batch.sellingPrice,
        costPrice: batch.costPrice,
        amount,
        gstRate: med?.gstRate ?? 12,
      });
    }

    const subtotal = Number(resolvedItems.reduce((sum, l) => sum + l.amount, 0).toFixed(2));
    const gstAmount = Number(
      resolvedItems
        .reduce((sum, l) => sum + (l.amount * l.gstRate) / (100 + l.gstRate), 0)
        .toFixed(2)
    );

    const draft: SaleInvoice = {
      id: shortId('DRF', 3),
      storeId,
      idempotencyKey: input.idempotencyKey,
      customerName: input.customerName?.trim() || 'Walk-in',
      prescriptionVerified: false,
      items: resolvedItems,
      subtotal,
      gstAmount,
      totalAmount: subtotal,
      cogsTotal: 0,
      paymentMethod: input.paymentMethod === 'Cash' ? 'Cash' : 'UPI',
      paymentConfirmed: false,
      status: 'draft',
      returnedItems: [],
      createdBy: actor.name,
      createdAt: new Date().toISOString(),
    };

    return salesRepository.upsertDraft(draft);
  },

  async listDrafts(storeId: string): Promise<SaleInvoice[]> {
    return salesRepository.findStoreDrafts(storeId);
  },

  async listInvoices(storeId: string): Promise<SaleInvoice[]> {
    return salesRepository.findStoreInvoices(storeId);
  },

  async processReturn(
    storeId: string,
    invoiceId: string,
    actor: UserAccount,
    input: { batchId: string; qty: number; reason: string },
    requestId?: string
  ): Promise<SaleInvoice> {
    return withDbTransaction(async (session) => {
      const inv = await salesRepository.findStoreInvoiceById(storeId, invoiceId, session);
      if (!inv) {
        throw AppError.notFound('Invoice not found.');
      }

      const line = inv.items.find((i) => i.batchId === input.batchId);
      if (!line) {
        throw AppError.badRequest('Item not found on this invoice.');
      }

      const alreadyReturned = inv.returnedItems
        .filter((r) => r.batchId === input.batchId)
        .reduce((sum, r) => sum + r.qty, 0);

      if (alreadyReturned + input.qty > line.qty) {
        throw AppError.badRequest(
          `Return quantity exceeds original sold quantity (${line.qty - alreadyReturned} remaining).`
        );
      }

      const refundAmount = Number((line.rate * input.qty).toFixed(2));
      const returnRecord: ReturnLineRecord = {
        medicineId: line.medicineId,
        medicineName: line.medicineName,
        batchId: line.batchId,
        batchCode: line.batchCode,
        qty: input.qty,
        refundAmount,
        reason: input.reason.trim(),
        returnedAt: new Date().toISOString(),
        actorName: actor.name,
      };

      const totalSold = inv.items.reduce((s, i) => s + i.qty, 0);
      const totalRet = inv.returnedItems.reduce((s, r) => s + r.qty, 0) + input.qty;
      const newStatus: SaleInvoice['status'] =
        totalRet >= totalSold ? 'returned_quarantined' : 'partially_returned';

      const updatedInv = (await salesRepository.recordReturnOnInvoice(
        storeId,
        invoiceId,
        returnRecord,
        newStatus,
        session
      ))!;

      // Returned units are ALWAYS quarantined in a separate batch — NEVER auto-restocked
      const quarantinedBatch: Batch = {
        id: shortId('BAT-RET', 3),
        storeId,
        medicineId: line.medicineId,
        medicineName: line.medicineName,
        form: 'Returned Unit',
        batchCode: `${line.batchCode}-RET`,
        expiryDate: line.expiryDate,
        costPrice: line.costPrice,
        sellingPrice: line.rate,
        quantity: input.qty,
        initialQuantity: input.qty,
        status: 'quarantined',
        quarantineReason: `Returned from ${inv.id}: ${input.reason.trim()}`,
        receivedAt: new Date().toISOString(),
      };
      await inventoryRepository.createBatch(quarantinedBatch, session);

      await inventoryRepository.appendMovement(
        {
          id: shortId('MOV', 3),
          storeId,
          batchId: quarantinedBatch.id,
          batchCode: quarantinedBatch.batchCode,
          medicineId: line.medicineId,
          medicineName: line.medicineName,
          type: 'RETURN_QUARANTINE',
          delta: input.qty,
          beforeQty: 0,
          afterQty: input.qty,
          reason: `Sales return quarantined (${inv.id}): ${input.reason.trim()}`,
          referenceId: inv.id,
          actorName: actor.name,
          createdAt: new Date().toISOString(),
        },
        session
      );

      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'RETURN_APPROVED',
          entity: inv.id,
          reason: input.reason.trim(),
          details: `Returned ${input.qty}x ${line.medicineName} (₹${refundAmount.toFixed(
            2
          )}) — quarantined pending review`,
          requestId,
        },
        session
      );

      await outboxRepository.enqueue(
        {
          storeId,
          eventType: 'RETURN_QUARANTINED',
          payload: { invoiceId: inv.id, batchId: quarantinedBatch.id, qty: input.qty },
        },
        session
      );

      return updatedInv;
    });
  },
};
