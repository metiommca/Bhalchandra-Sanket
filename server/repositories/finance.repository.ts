import type { ClientSession } from 'mongoose';
import type { DailyClose, Expense, ExpenseCorrection } from '../../src/shared/types.ts';
import { DailyCloseModel } from '../models/DailyClose.model.ts';
import { ExpenseModel } from '../models/Expense.model.ts';

export const financeRepository = {
  async findStoreExpenses(storeId: string): Promise<Expense[]> {
    return ExpenseModel.find({ storeId }).select({ _id: 0 }).sort({ date: -1, createdAt: -1 }).lean();
  },

  async findStoreExpenseById(
    storeId: string,
    expenseId: string,
    session?: ClientSession
  ): Promise<Expense | null> {
    return ExpenseModel.findOne({ id: expenseId, storeId }, null, session ? { session } : undefined)
      .select({ _id: 0 })
      .lean();
  },

  async createExpense(expense: Expense, session?: ClientSession): Promise<Expense> {
    await ExpenseModel.create([expense], session ? { session } : undefined);
    return expense;
  },

  async applyExpenseCorrection(
    storeId: string,
    expenseId: string,
    newAmount: number,
    correction: ExpenseCorrection,
    session: ClientSession
  ): Promise<Expense | null> {
    return ExpenseModel.findOneAndUpdate(
      { id: expenseId, storeId },
      {
        $set: { amount: newAmount, status: 'corrected' },
        $push: { corrections: correction },
      },
      { returnDocument: 'after', session }
    )
      .select({ _id: 0 })
      .lean();
  },

  async findStoreDailyCloses(storeId: string): Promise<DailyClose[]> {
    return DailyCloseModel.find({ storeId }).select({ _id: 0 }).sort({ date: -1 }).lean();
  },

  async findStoreDailyCloseByDate(storeId: string, date: string): Promise<DailyClose | null> {
    return DailyCloseModel.findOne({ storeId, date }).select({ _id: 0 }).lean();
  },

  async upsertDailyClose(record: DailyClose, session?: ClientSession): Promise<DailyClose> {
    await DailyCloseModel.findOneAndUpdate(
      { storeId: record.storeId, date: record.date },
      { $set: record },
      { upsert: true, returnDocument: 'after', ...(session ? { session } : {}) }
    );
    return record;
  },
};
