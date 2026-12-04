import type { DemandForecastRow, UserAccount } from '../../src/shared/types.ts';
import { withDbTransaction } from '../config/database.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { authRepository } from '../repositories/auth.repository.ts';
import { inventoryRepository } from '../repositories/inventory.repository.ts';
import { procurementRepository } from '../repositories/procurement.repository.ts';
import { salesRepository } from '../repositories/sales.repository.ts';
import { staffRepository } from '../repositories/staff.repository.ts';
import { AppError } from '../utils/appError.ts';
import { hashPassword, shortId } from '../utils/crypto.ts';
import { getReferenceToday, isBatchExpired } from '../utils/date.ts';
import { sanitizeUser } from '../utils/sanitize.ts';

export function computeDemandForecasts(input: {
  medicines: Array<{ id: string; name: string; reorderThreshold: number }>;
  eligibleStockByMed: Map<string, number>;
  dailyUnitsByMed: Map<string, Map<string, number>>;
  historyDays: number;
  leadDays: number;
}): DemandForecastRow[] {
  const { medicines, eligibleStockByMed, dailyUnitsByMed, historyDays, leadDays } = input;

  return medicines.map((med) => {
    const stock = eligibleStockByMed.get(med.id) ?? 0;
    const perDayMap = dailyUnitsByMed.get(med.id);
    const soldUnits = perDayMap
      ? Array.from(perDayMap.values()).reduce((sum, qty) => sum + qty, 0)
      : 0;

    if (historyDays < 3 || soldUnits === 0 || !perDayMap) {
      return {
        medicineId: med.id,
        medicineName: med.name,
        currentStock: stock,
        avgDailyDemand: 0,
        forecast7d: 0,
        errorMape: null,
        leadDays,
        suggestedReorderQty: 0,
        sufficientData: false,
        note: 'Forecast unavailable: requires at least 3 days of committed sales history.',
      };
    }

    const avgDaily = Number((soldUnits / historyDays).toFixed(1));
    const forecast7d = Math.ceil(avgDaily * 7);
    const safetyBuffer = med.reorderThreshold;
    const suggestedReorderQty = Math.max(0, forecast7d + safetyBuffer - stock);

    // Compute in-sample baseline MAPE across observed sale days for this SKU
    const observedDays = Array.from(perDayMap.values()).filter((v) => v > 0);
    const mapeRaw =
      observedDays.length > 0
        ? (observedDays.reduce((sum, actual) => sum + Math.abs(actual - avgDaily) / actual, 0) /
            observedDays.length) *
          100
        : 0;
    const errorMape = Number(Math.min(99.9, mapeRaw).toFixed(1));

    return {
      medicineId: med.id,
      medicineName: med.name,
      currentStock: stock,
      avgDailyDemand: avgDaily,
      forecast7d,
      errorMape,
      leadDays,
      suggestedReorderQty,
      sufficientData: true,
      note: `${historyDays}-day window • 7-day horizon • MAPE ${errorMape}%`,
    };
  });
}

export const staffForecastService = {
  async listStoreStaff(storeId: string): Promise<UserAccount[]> {
    const users = await staffRepository.findStoreStaff(storeId);
    return users.map(sanitizeUser);
  },

  async inviteStaff(
    storeId: string,
    actor: UserAccount,
    input: {
      name: string;
      email: string;
      canViewExpenses?: boolean;
      canApproveReturns?: boolean;
      canAdjustStock?: boolean;
    },
    requestId?: string
  ): Promise<UserAccount> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await authRepository.findUserByEmail(normalizedEmail);
    if (existing) {
      throw AppError.conflict('A user with this email already exists.');
    }

    const initials = input.name
      .trim()
      .split(/\s+/)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2);

    const created = {
      id: shortId('USR', 3),
      name: input.name.trim(),
      initials: initials || 'ST',
      email: normalizedEmail,
      passwordHash: hashPassword('medistock123'),
      role: 'pharmacist' as const,
      storeId,
      shiftLabel: 'Pharmacist • Counter 2',
      status: 'active' as const,
      permissions: {
        canViewExpenses: Boolean(input.canViewExpenses),
        canApproveReturns: Boolean(input.canApproveReturns),
        canAdjustStock: Boolean(input.canAdjustStock),
      },
    };

    return withDbTransaction(async (session) => {
      await authRepository.createUser(created, session);
      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (Owner)`,
          actorRole: 'owner',
          action: 'STAFF_INVITED',
          entity: created.id,
          details: `Staff account provisioned for ${created.name} (${created.email})`,
          requestId,
        },
        session
      );
      return sanitizeUser(created);
    });
  },

  async toggleStaffStatus(
    storeId: string,
    targetId: string,
    actor: UserAccount,
    requestId?: string
  ): Promise<UserAccount> {
    return withDbTransaction(async (session) => {
      const target = await staffRepository.findStoreStaffById(storeId, targetId, session);
      if (!target || target.id === actor.id) {
        throw AppError.notFound('Staff member not found or cannot disable self.');
      }

      const prevStatus = target.status;
      const nextStatus: UserAccount['status'] = prevStatus === 'active' ? 'disabled' : 'active';
      const updated = (await staffRepository.updateStaffStatus(
        storeId,
        targetId,
        nextStatus,
        session
      ))!;

      if (nextStatus === 'disabled') {
        await authRepository.revokeAllUserSessions(target.id, session);
      }

      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (Owner)`,
          actorRole: 'owner',
          action: 'STAFF_STATUS_CHANGED',
          entity: target.id,
          beforeValue: prevStatus,
          afterValue: nextStatus,
          details: `${target.name} status changed from ${prevStatus} to ${nextStatus}`,
          requestId,
        },
        session
      );

      return sanitizeUser(updated);
    });
  },

  async getDemandForecast(storeId: string) {
    const refToday = getReferenceToday();
    const [invoices, medicines, batches, suppliers] = await Promise.all([
      salesRepository.findStoreInvoices(storeId),
      inventoryRepository.findActiveMedicines(),
      inventoryRepository.findStoreBatches(storeId, false),
      procurementRepository.findStoreSuppliers(storeId),
    ]);

    const uniqueDays = new Set(invoices.map((s) => s.createdAt.slice(0, 10)));
    const historyDays = uniqueDays.size;

    const eligibleStockByMed = new Map<string, number>();
    for (const b of batches) {
      if (b.status === 'available' && !isBatchExpired(b.expiryDate, refToday)) {
        eligibleStockByMed.set(
          b.medicineId,
          (eligibleStockByMed.get(b.medicineId) ?? 0) + b.quantity
        );
      }
    }

    const dailyUnitsByMed = new Map<string, Map<string, number>>();
    for (const inv of invoices) {
      const day = inv.createdAt.slice(0, 10);
      for (const item of inv.items) {
        let dayMap = dailyUnitsByMed.get(item.medicineId);
        if (!dayMap) {
          dayMap = new Map<string, number>();
          dailyUnitsByMed.set(item.medicineId, dayMap);
        }
        dayMap.set(day, (dayMap.get(day) ?? 0) + item.qty);
      }
    }

    const avgLeadDays =
      suppliers.length > 0
        ? Math.max(
            1,
            Math.round(suppliers.reduce((sum, s) => sum + s.leadDays, 0) / suppliers.length)
          )
        : 2;

    const forecasts = computeDemandForecasts({
      medicines,
      eligibleStockByMed,
      dailyUnitsByMed,
      historyDays,
      leadDays: avgLeadDays,
    });

    return {
      horizonDays: 7,
      windowDays: historyDays,
      forecasts,
    };
  },
};
