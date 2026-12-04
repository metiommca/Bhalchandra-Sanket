import type {
  DailyClose,
  Expense,
  Store,
  StoreDashboardData,
  UserAccount,
} from '../../src/shared/types.ts';
import { withDbTransaction } from '../config/database.ts';
import { auditRepository } from '../repositories/audit.repository.ts';
import { financeRepository } from '../repositories/finance.repository.ts';
import { inventoryRepository } from '../repositories/inventory.repository.ts';
import { outboxRepository } from '../repositories/outbox.repository.ts';
import { procurementRepository } from '../repositories/procurement.repository.ts';
import { salesRepository } from '../repositories/sales.repository.ts';
import { AppError } from '../utils/appError.ts';
import { shortId } from '../utils/crypto.ts';
import { filterByPeriod, getReferenceToday } from '../utils/date.ts';
import { computeStoreAlerts } from './inventory.service.ts';

export const financeService = {
  async getStoreDashboard(
    store: Store,
    period: 'today' | '7d' | 'month'
  ): Promise<StoreDashboardData> {
    const refToday = getReferenceToday();
    const [allInvoices, allExpenses, batches, medicines, purchaseOrders, latestClose] =
      await Promise.all([
        salesRepository.findStoreInvoices(store.id),
        financeRepository.findStoreExpenses(store.id),
        inventoryRepository.findStoreBatches(store.id, false),
        inventoryRepository.findActiveMedicines(),
        procurementRepository.findStorePurchaseOrders(store.id),
        financeRepository.findStoreDailyCloseByDate(store.id, refToday),
      ]);

    const periodSales = allInvoices.filter((s) => filterByPeriod(s.createdAt, period, refToday));
    const periodExpenses = allExpenses.filter((e) => filterByPeriod(e.date, period, refToday));

    const netSales = Number(
      periodSales
        .reduce((acc, s) => {
          const refunds = s.returnedItems.reduce((rSum, r) => rSum + r.refundAmount, 0);
          return acc + (s.totalAmount - refunds);
        }, 0)
        .toFixed(2)
    );
    const recordedExpenses = Number(
      periodExpenses.reduce((acc, e) => acc + e.amount, 0).toFixed(2)
    );
    const alerts = computeStoreAlerts(batches, medicines, refToday);

    const expiringBatchCount = alerts.filter((a) => a.category === 'expiring').length;
    const quarantinedBatchCount = alerts.filter((a) => a.category === 'quarantined').length;
    const lowStockSkuCount = alerts.filter((a) => a.category === 'low-stock').length;

    const todaySales = allInvoices.filter((s) => s.createdAt.slice(0, 10) === refToday);
    const todayExpenses = allExpenses.filter((e) => e.date === refToday);

    const cashInDrawer = Number(
      todaySales
        .filter((s) => s.paymentMethod === 'Cash')
        .reduce((acc, s) => acc + s.totalAmount, 0)
        .toFixed(2)
    );
    const confirmedUpi = Number(
      todaySales
        .filter((s) => s.paymentMethod === 'UPI' && s.paymentConfirmed)
        .reduce((acc, s) => acc + s.totalAmount, 0)
        .toFixed(2)
    );
    const paidExpenses = Number(
      todayExpenses.reduce((acc, e) => acc + e.amount, 0).toFixed(2)
    );

    const pendingPOs = purchaseOrders.filter(
      (po) => po.status === 'partial' || po.status === 'sent' || po.status === 'draft'
    );

    return {
      store,
      period,
      kpis: {
        netSales,
        billCount: periodSales.length,
        expiredSales: 0,
        recordedExpenses,
        expenseCount: periodExpenses.length,
        expiringBatchCount,
        quarantinedBatchCount,
        lowStockSkuCount,
      },
      alerts,
      recentSales: allInvoices,
      pendingPOs,
      dailyLedger: {
        cashInDrawer,
        confirmedUpi,
        paidExpenses,
        variance: latestClose ? latestClose.variance : 0,
        latestClose,
      },
    };
  },

  async getFinanceSummary(storeId: string, period: string) {
    const refToday = getReferenceToday();
    const [allInvoices, allExpenses, dailyCloses] = await Promise.all([
      salesRepository.findStoreInvoices(storeId),
      financeRepository.findStoreExpenses(storeId),
      financeRepository.findStoreDailyCloses(storeId),
    ]);

    const periodSales = allInvoices.filter((s) => filterByPeriod(s.createdAt, period, refToday));
    const periodExpenses = allExpenses.filter((e) => filterByPeriod(e.date, period, refToday));

    const netSales = Number(
      periodSales
        .reduce((sum, s) => {
          const refundTotal = s.returnedItems.reduce((rSum, r) => rSum + r.refundAmount, 0);
          return sum + (s.totalAmount - refundTotal);
        }, 0)
        .toFixed(2)
    );
    const cogs = Number(periodSales.reduce((sum, s) => sum + s.cogsTotal, 0).toFixed(2));
    const operatingExpenses = Number(
      periodExpenses.reduce((sum, e) => sum + e.amount, 0).toFixed(2)
    );
    const netProfit = Number((netSales - cogs - operatingExpenses).toFixed(2));
    const marginPct = netSales > 0 ? Number(((netProfit / netSales) * 100).toFixed(1)) : 0;

    return {
      period,
      summary: {
        netSales,
        cogs,
        operatingExpenses,
        netProfit,
        marginPct,
      },
      expenses: periodExpenses,
      dailyCloses,
    };
  },

  async recordExpense(
    storeId: string,
    actor: UserAccount,
    input: { date: string; category: string; description: string; amount: number },
    requestId?: string
  ): Promise<Expense> {
    return withDbTransaction(async (session) => {
      const created: Expense = {
        id: shortId('EXP', 3),
        storeId,
        date: input.date,
        category: input.category.trim(),
        description: input.description.trim(),
        amount: Number(input.amount),
        status: 'recorded',
        corrections: [],
        createdBy: actor.name,
        createdAt: new Date().toISOString(),
      };

      await financeRepository.createExpense(created, session);
      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'EXPENSE_RECORDED',
          entity: created.id,
          details: `Recorded ${created.category}: ₹${created.amount.toFixed(2)}`,
          requestId,
        },
        session
      );

      return created;
    });
  },

  async correctExpense(
    storeId: string,
    expenseId: string,
    actor: UserAccount,
    input: { newAmount: number; reason: string },
    requestId?: string
  ): Promise<Expense> {
    return withDbTransaction(async (session) => {
      const existing = await financeRepository.findStoreExpenseById(storeId, expenseId, session);
      if (!existing) {
        throw AppError.notFound('Expense entry not found.');
      }

      const oldAmount = existing.amount;
      const newAmount = Number(input.newAmount);
      const updated = (await financeRepository.applyExpenseCorrection(
        storeId,
        expenseId,
        newAmount,
        {
          oldAmount,
          newAmount,
          reason: input.reason.trim(),
          correctedBy: actor.name,
          correctedAt: new Date().toISOString(),
        },
        session
      ))!;

      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'EXPENSE_CORRECTED',
          entity: updated.id,
          beforeValue: `₹${oldAmount.toFixed(2)}`,
          afterValue: `₹${updated.amount.toFixed(2)}`,
          reason: input.reason.trim(),
          details: `Corrected expense ${updated.id} from ₹${oldAmount.toFixed(
            2
          )} to ₹${updated.amount.toFixed(2)}`,
          requestId,
        },
        session
      );

      return updated;
    });
  },

  async closeDailyLedger(
    storeId: string,
    actor: UserAccount,
    countedCash: number,
    requestId?: string
  ): Promise<DailyClose> {
    const refToday = getReferenceToday();
    const [allInvoices, allExpenses] = await Promise.all([
      salesRepository.findStoreInvoices(storeId),
      financeRepository.findStoreExpenses(storeId),
    ]);

    const todaySales = allInvoices.filter((s) => s.createdAt.slice(0, 10) === refToday);
    const todayExpenses = allExpenses.filter((e) => e.date === refToday);

    const expectedCash = Number(
      todaySales
        .filter((s) => s.paymentMethod === 'Cash')
        .reduce((sum, s) => sum + s.totalAmount, 0)
        .toFixed(2)
    );
    const confirmedUpi = Number(
      todaySales
        .filter((s) => s.paymentMethod === 'UPI' && s.paymentConfirmed)
        .reduce((sum, s) => sum + s.totalAmount, 0)
        .toFixed(2)
    );
    const paidExpenses = Number(
      todayExpenses.reduce((sum, e) => sum + e.amount, 0).toFixed(2)
    );
    const variance = Number((countedCash - expectedCash).toFixed(2));

    const record: DailyClose = {
      id: `CLS-${refToday}`,
      storeId,
      date: refToday,
      shiftLabel: 'Shift 1',
      expectedCash,
      countedCash: Number(countedCash),
      confirmedUpi,
      paidExpenses,
      variance,
      closedBy: actor.name,
      closedAt: new Date().toISOString(),
    };

    return withDbTransaction(async (session) => {
      await financeRepository.upsertDailyClose(record, session);
      await auditRepository.append(
        {
          storeId,
          actorName: `${actor.name} (${actor.role})`,
          actorRole: actor.role,
          action: 'DAY_CLOSED',
          entity: record.id,
          details: `Daily ledger closed (Expected Cash ₹${expectedCash.toFixed(
            2
          )}, Counted ₹${countedCash.toFixed(2)}, Variance ₹${variance.toFixed(2)})`,
          requestId,
        },
        session
      );
      await outboxRepository.enqueue(
        {
          storeId,
          eventType: 'DAY_CLOSED',
          payload: { date: refToday, variance, expectedCash, countedCash },
        },
        session
      );
      return record;
    });
  },
};
