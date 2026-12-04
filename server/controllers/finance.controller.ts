import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/requestId.ts';
import { financeService } from '../services/finance.service.ts';

export const financeController = {
  async dashboard(req: AuthedRequest, res: Response): Promise<void> {
    const rawPeriod = String(req.query.period ?? 'today');
    const period: 'today' | '7d' | 'month' =
      rawPeriod === '7d' || rawPeriod === 'month' ? rawPeriod : 'today';
    const data = await financeService.getStoreDashboard(req.authStore!, period);
    res.json(data);
  },

  async summary(req: AuthedRequest, res: Response): Promise<void> {
    const period = String(req.query.period ?? 'dec1_3');
    const data = await financeService.getFinanceSummary(req.authStore!.id, period);
    res.json(data);
  },

  async recordExpense(req: AuthedRequest, res: Response): Promise<void> {
    const expense = await financeService.recordExpense(
      req.authStore!.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.status(201).json({ expense });
  },

  async correctExpense(req: AuthedRequest, res: Response): Promise<void> {
    const expense = await financeService.correctExpense(
      req.authStore!.id,
      req.params.id,
      req.authUser!,
      req.body,
      req.requestId
    );
    res.json({ expense });
  },

  async dailyClose(req: AuthedRequest, res: Response): Promise<void> {
    const { countedCash } = req.body as { countedCash: number };
    const dailyClose = await financeService.closeDailyLedger(
      req.authStore!.id,
      req.authUser!,
      countedCash,
      req.requestId
    );
    res.json({ dailyClose });
  },
};
