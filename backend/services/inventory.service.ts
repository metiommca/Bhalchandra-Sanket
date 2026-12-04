import type {
  Batch,
  Medicine,
  StockMovement,
  StoreAlertRow,
  UserAccount,
} from '../../src/shared/types.ts';
import { withDbTransaction } from '../config/database.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { inventoryRepository } from '../repositories/inventory.repository.ts';
import { outboxRepository } from '../repositories/outbox.repository.ts';
import { AppError } from '../utils/appError.ts';
import { shortId } from '../utils/crypto.ts';
import { daysUntilExpiry, getReferenceToday, isBatchExpired } from '../utils/date.ts';

export function computeStoreAlerts(
  batches: Batch[],
  medicines: Medicine[],
  referenceDate = getReferenceToday()
): StoreAlertRow[] {
  const medMap = new Map(medicines.map((m) => [m.id, m]));
  const alerts: StoreAlertRow[] = [];

  for (const b of batches) {
    if (b.status === 'disposed') continue;
    if (b.status === 'quarantined') {
      alerts.push({
        id: `ALT-Q-${b.id}`,
        batchId: b.id,
        medicineId: b.medicineId,
        medicineName: b.medicineName,
        batchCode: b.batchCode,
        expiryDate: b.expiryDate,
        stock: b.quantity,
        category: 'quarantined',
        statusLabel: 'Quarantined',
      });
      continue;
    }

    if (b.status === 'available' && b.quantity > 0) {
      const days = daysUntilExpiry(b.expiryDate, referenceDate);
      if (days <= 30) {
        alerts.push({
          id: `ALT-E-${b.id}`,
          batchId: b.id,
          medicineId: b.medicineId,
          medicineName: b.medicineName,
          batchCode: b.batchCode,
          expiryDate: b.expiryDate,
          stock: b.quantity,
          category: 'expiring',
          statusLabel: days <= 0 ? 'Expired' : `${days}d left`,
          daysLeft: days,
        });
        continue;
      }

      const med = medMap.get(b.medicineId);
      const threshold = med?.reorderThreshold ?? 25;
      if (b.quantity <= threshold) {
        alerts.push({
          id: `ALT-L-${b.id}`,
          batchId: b.id,
          medicineId: b.medicineId,
          medicineName: b.medicineName,
          batchCode: b.batchCode,
          expiryDate: b.expiryDate,
          stock: b.quantity,
          category: 'low-stock',
          statusLabel: 'Low stock',
        });
      }
    }
  }

  return alerts;
}

export const inventoryService = {
  async getCatalogWithFefo(storeId: string, q?: string, barcode?: string) {
    const refToday = getReferenceToday();
    const [meds, storeBatches] = await Promise.all([
      inventoryRepository.findActiveMedicines(q, barcode),
      inventoryRepository.findStoreBatches(storeId, false),
    ]);

    const batchesByMed = new Map<string, Batch[]>();
    for (const b of storeBatches) {
      if (b.status === 'available' && b.quantity > 0 && !isBatchExpired(b.expiryDate, refToday)) {
        const list = batchesByMed.get(b.medicineId) ?? [];
        list.push(b);
        batchesByMed.set(b.medicineId, list);
      }
    }

    return meds.map((med) => {
      const eligibleBatches = (batchesByMed.get(med.id) ?? []).sort((a, b) =>
        a.expiryDate.localeCompare(b.expiryDate)
      );
      return {
        ...med,
        eligibleBatches,
        totalEligibleStock: eligibleBatches.reduce((sum, b) => sum + b.quantity, 0),
      };
    });
  },

  async createMedicineWithOptionalBatch(
    storeId: string,
    actor: UserAccount,
    input: {
      name: string;
      strength: string;
      form: string;
      packSize?: string;
      barcode?: string;
      mrp: number;
      gstRate?: number;
      reorderThreshold?: number;
      requiresPrescription?: boolean;
      initialBatch?: {
        batchCode: string;
        expiryDate: string;
        costPrice: number;
        quantity: number;
      };
    },
    requestId?: string
  ): Promise<{ medicine: Medicine; batch: Batch | null }> {
    const refToday = getReferenceToday();

    return withDbTransaction(async (session) => {
      const med: Medicine = {
        id: shortId('MED', 3),
        name: input.name.trim(),
        strength: input.strength.trim(),
        form: input.form.trim(),
        packSize: input.packSize?.trim() || '10s',
        barcode: input.barcode?.trim() || `890${Math.floor(100000000 + Math.random() * 900000000)}`,
        mrp: Number(input.mrp),
        gstRate: Number(input.gstRate ?? 12),
        reorderThreshold: Number(input.reorderThreshold ?? 25),
        requiresPrescription: Boolean(input.requiresPrescription),
        status: 'active',
      };
      await inventoryRepository.createMedicine(med, session);

      let batch: Batch | null = null;
      if (input.initialBatch && input.initialBatch.quantity > 0) {
        const expired = isBatchExpired(input.initialBatch.expiryDate, refToday);
        batch = {
          id: shortId('BAT', 3),
          storeId,
          medicineId: med.id,
          medicineName: med.name,
          form: med.form,
          batchCode: input.initialBatch.batchCode.trim().toUpperCase(),
          expiryDate: input.initialBatch.expiryDate,
          costPrice: Number(input.initialBatch.costPrice),
          sellingPrice: med.mrp,
          quantity: Number(input.initialBatch.quantity),
          initialQuantity: Number(input.initialBatch.quantity),
          status: expired ? 'quarantined' : 'available',
          quarantineReason: expired ? 'Expired on receipt' : undefined,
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
            delta: batch.quantity,
            beforeQty: 0,
            afterQty: batch.quantity,
            reason: 'Initial batch receipt on catalogue creation',
            referenceId: batch.batchCode,
            actorName: actor.name,
            createdAt: new Date().toISOString(),
          },
          session
        );
      }

      await inventoryRepository.touchStoreStockTimestamp(storeId, session);
      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'MEDICINE_CREATED',
          entity: med.id,
          details: `Created catalogue entry ${med.name} (${med.form})`,
          requestId,
        },
        session
      );
      await outboxRepository.enqueue(
        {
          storeId,
          eventType: 'INVENTORY_UPDATED',
          payload: { medicineId: med.id, batchId: batch?.id ?? null },
        },
        session
      );

      return { medicine: med, batch };
    });
  },

  async getStoreBatchesOverview(storeId: string): Promise<{
    batches: Batch[];
    movements: StockMovement[];
    alerts: StoreAlertRow[];
  }> {
    const [batches, movements, medicines] = await Promise.all([
      inventoryRepository.findStoreBatches(storeId, false),
      inventoryRepository.findStoreMovements(storeId, 60),
      inventoryRepository.findActiveMedicines(),
    ]);
    const alerts = computeStoreAlerts(batches, medicines);
    return { batches, movements, alerts };
  },

  async receiveDirectBatch(
    storeId: string,
    actor: UserAccount,
    input: {
      medicineId: string;
      batchCode: string;
      expiryDate: string;
      costPrice: number;
      sellingPrice?: number;
      quantity: number;
    },
    requestId?: string
  ): Promise<Batch> {
    const med = await inventoryRepository.findActiveMedicineById(input.medicineId);
    if (!med) {
      throw AppError.notFound('Medicine not found in active catalogue.');
    }

    const refToday = getReferenceToday();
    return withDbTransaction(async (session) => {
      const expired = isBatchExpired(input.expiryDate, refToday);
      const created: Batch = {
        id: shortId('BAT', 3),
        storeId,
        medicineId: med.id,
        medicineName: med.name,
        form: med.form,
        batchCode: input.batchCode.trim().toUpperCase(),
        expiryDate: input.expiryDate,
        costPrice: Number(input.costPrice),
        sellingPrice: Number(input.sellingPrice ?? med.mrp),
        quantity: Number(input.quantity),
        initialQuantity: Number(input.quantity),
        status: expired ? 'quarantined' : 'available',
        quarantineReason: expired ? 'Expired on receipt' : undefined,
        receivedAt: new Date().toISOString(),
      };

      await inventoryRepository.createBatch(created, session);
      await inventoryRepository.appendMovement(
        {
          id: shortId('MOV', 3),
          storeId,
          batchId: created.id,
          batchCode: created.batchCode,
          medicineId: med.id,
          medicineName: med.name,
          type: 'RECEIPT',
          delta: created.quantity,
          beforeQty: 0,
          afterQty: created.quantity,
          reason: 'Direct batch receipt',
          referenceId: created.batchCode,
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
          action: 'BATCH_RECEIVED',
          entity: created.batchCode,
          details: `Received ${created.quantity} units of ${med.name} (Exp ${created.expiryDate})`,
          requestId,
        },
        session
      );
      await outboxRepository.enqueue(
        {
          storeId,
          eventType: 'BATCH_RECEIVED',
          payload: { medicineId: med.id, batchId: created.id, quantity: created.quantity },
        },
        session
      );

      return created;
    });
  },

  async adjustBatchStock(
    storeId: string,
    batchId: string,
    actor: UserAccount,
    input: { delta: number; reason: string },
    requestId?: string
  ): Promise<Batch> {
    const refToday = getReferenceToday();
    return withDbTransaction(async (session) => {
      const existing = await inventoryRepository.findStoreBatchById(storeId, batchId, session);
      if (!existing) {
        throw AppError.notFound('Batch not found for this store.');
      }
      if (existing.status === 'disposed') {
        throw AppError.badRequest('Disposed batches cannot be adjusted.');
      }

      const beforeQty = existing.quantity;
      const updated = await inventoryRepository.atomicAdjustBatchQuantity(
        storeId,
        batchId,
        input.delta,
        session
      );
      if (!updated) {
        throw AppError.badRequest('Adjustment rejected: resulting stock cannot be negative.');
      }

      let nextStatus = updated.status;
      if (updated.quantity === 0 && updated.status === 'available') {
        nextStatus = 'depleted';
      } else if (updated.quantity > 0 && updated.status === 'depleted') {
        nextStatus = isBatchExpired(updated.expiryDate, refToday) ? 'quarantined' : 'available';
      }

      const finalBatch =
        nextStatus !== updated.status
          ? (await inventoryRepository.updateBatchById(
              storeId,
              batchId,
              { status: nextStatus },
              session
            ))!
          : updated;

      await inventoryRepository.appendMovement(
        {
          id: shortId('MOV', 3),
          storeId,
          batchId: finalBatch.id,
          batchCode: finalBatch.batchCode,
          medicineId: finalBatch.medicineId,
          medicineName: finalBatch.medicineName,
          type: 'ADJUSTMENT',
          delta: input.delta,
          beforeQty,
          afterQty: finalBatch.quantity,
          reason: input.reason.trim(),
          referenceId: finalBatch.batchCode,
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
          action: 'STOCK_ADJUSTED',
          entity: finalBatch.batchCode,
          beforeValue: String(beforeQty),
          afterValue: String(finalBatch.quantity),
          reason: input.reason.trim(),
          details: `Adjusted ${finalBatch.medicineName} (${finalBatch.batchCode}) by ${
            input.delta > 0 ? `+${input.delta}` : input.delta
          }`,
          requestId,
        },
        session
      );

      return finalBatch;
    });
  },

  async quarantineBatch(
    storeId: string,
    batchId: string,
    actor: UserAccount,
    reason?: string,
    requestId?: string
  ): Promise<Batch> {
    return withDbTransaction(async (session) => {
      const existing = await inventoryRepository.findStoreBatchById(storeId, batchId, session);
      if (!existing) {
        throw AppError.notFound('Batch not found for this store.');
      }
      if (existing.status === 'disposed') {
        throw AppError.badRequest('Disposed batch cannot be quarantined.');
      }

      const qReason = reason?.trim() || 'Quarantined for quality / expiry review';
      const updated = (await inventoryRepository.updateBatchById(
        storeId,
        batchId,
        { status: 'quarantined', quarantineReason: qReason },
        session
      ))!;

      await inventoryRepository.appendMovement(
        {
          id: shortId('MOV', 3),
          storeId,
          batchId: updated.id,
          batchCode: updated.batchCode,
          medicineId: updated.medicineId,
          medicineName: updated.medicineName,
          type: 'QUARANTINE',
          delta: 0,
          beforeQty: updated.quantity,
          afterQty: updated.quantity,
          reason: qReason,
          referenceId: updated.batchCode,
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
          action: 'BATCH_QUARANTINED',
          entity: updated.batchCode,
          reason: qReason,
          details: `Quarantined ${updated.medicineName} (${updated.batchCode}) — ${updated.quantity} units isolated`,
          requestId,
        },
        session
      );

      return updated;
    });
  },

  async disposeBatch(
    storeId: string,
    batchId: string,
    actor: UserAccount,
    reason?: string,
    requestId?: string
  ): Promise<Batch> {
    return withDbTransaction(async (session) => {
      const existing = await inventoryRepository.findStoreBatchById(storeId, batchId, session);
      if (!existing) {
        throw AppError.notFound('Batch not found for this store.');
      }
      if (existing.status === 'disposed') {
        throw AppError.badRequest('Batch is already disposed.');
      }

      const beforeQty = existing.quantity;
      const disposeReason = reason?.trim() || 'Expired / quarantined stock safely disposed';
      const updated = (await inventoryRepository.updateBatchById(
        storeId,
        batchId,
        { status: 'disposed', quantity: 0 },
        session
      ))!;

      await inventoryRepository.appendMovement(
        {
          id: shortId('MOV', 3),
          storeId,
          batchId: updated.id,
          batchCode: updated.batchCode,
          medicineId: updated.medicineId,
          medicineName: updated.medicineName,
          type: 'DISPOSAL',
          delta: -beforeQty,
          beforeQty,
          afterQty: 0,
          reason: disposeReason,
          referenceId: updated.batchCode,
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
          action: 'BATCH_DISPOSED',
          entity: updated.batchCode,
          beforeValue: String(beforeQty),
          afterValue: '0',
          reason: reason?.trim() || 'Safe disposal',
          details: `Disposed ${beforeQty} quarantined units of ${updated.medicineName} (${updated.batchCode})`,
          requestId,
        },
        session
      );

      return updated;
    });
  },
};
