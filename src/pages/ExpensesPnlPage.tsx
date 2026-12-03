import React, { useEffect, useState } from 'react';
import { Modal } from '../components/Modal.tsx';
import type { Expense, Store, UserAccount } from '../shared/types.ts';
import { apiRequest } from '../utils/api.ts';
import { downloadFinancialReportPDF, formatINR } from '../utils/pdf.ts';

interface FinanceResponse {
  period: string;
  summary: {
    netSales: number;
    cogs: number;
    operatingExpenses: number;
    netProfit: number;
    marginPct: number;
  };
  expenses: Expense[];
}

interface ExpensesPnlPageProps {
  user: UserAccount;
  store: Store;
  period: 'dec1_3' | 'today' | '7d' | 'month';
  recordExpenseTrigger: number;
  exportPdfTrigger: number;
}

export function ExpensesPnlPage({
  user,
  store,
  period,
  recordExpenseTrigger,
  exportPdfTrigger,
}: ExpensesPnlPageProps) {
  const [data, setData] = useState<FinanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [recordOpen, setRecordOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    date: '2026-12-03',
    category: 'Cold-chain utilities',
    description: '',
    amount: '',
  });

  const [correctExpense, setCorrectExpense] = useState<Expense | null>(null);
  const [correctForm, setCorrectForm] = useState({ newAmount: '', reason: '' });

  const loadFinance = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<FinanceResponse>(`/api/store/finance?period=${period}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load financial ledger.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFinance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    if (recordExpenseTrigger > 0) setRecordOpen(true);
  }, [recordExpenseTrigger]);

  useEffect(() => {
    if (exportPdfTrigger > 0 && data) {
      downloadFinancialReportPDF({
        title: 'Store Expenses & Profit and Loss Statement',
        periodLabel: period === 'today' ? '03 Dec 2026' : '01 Dec – 03 Dec 2026',
        store,
        netSalesExTax: data.summary.netSales,
        cogs: data.summary.cogs,
        operatingExpenses: data.summary.operatingExpenses,
        netProfit: data.summary.netProfit,
        expenses: data.expenses,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportPdfTrigger]);

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/store/expenses', {
        method: 'POST',
        body: JSON.stringify({
          date: expForm.date,
          category: expForm.category,
          description: expForm.description,
          amount: Number(expForm.amount),
        }),
      });
      setRecordOpen(false);
      setExpForm({
        date: '2026-12-03',
        category: 'Cold-chain utilities',
        description: '',
        amount: '',
      });
      setStatusMsg('Categorized expense recorded and reconciled to P&L.');
      await loadFinance();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record expense.');
    }
  };

  const handleCorrectExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctExpense) return;
    setError(null);
    try {
      await apiRequest(`/api/store/expenses/${encodeURIComponent(correctExpense.id)}/correct`, {
        method: 'POST',
        body: JSON.stringify({
          newAmount: Number(correctForm.newAmount),
          reason: correctForm.reason,
        }),
      });
      setCorrectExpense(null);
      setCorrectForm({ newAmount: '', reason: '' });
      setStatusMsg('Expense correction logged to audit trail.');
      await loadFinance();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to correct expense.');
    }
  };

  if (user.role !== 'owner' && !user.permissions.canViewExpenses) {
    return (
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-2">
        <h1 className="font-headline text-headline-md text-light-on-surface">
          Access restricted — Store Owner only
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Store expenses and profit &amp; loss reports are denied for pharmacist accounts unless explicitly granted by the Store Owner.
        </p>
      </section>
    );
  }

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Expenses &amp; profit and loss
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Net sales minus batch COGS and categorized store expenses, reconciled to the committed ledger.
        </p>
      </div>

      {error && (
        <div className="bg-light-error-container text-light-on-error-container rounded p-3 text-body-sm">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="bg-success-container text-on-success-container rounded p-3 text-body-sm flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-label text-label-sm underline">
            Dismiss
          </button>
        </div>
      )}

      {loading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-light-surface-container-low rounded animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* P&L Summary Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Net sales (ex-tax)
              </h2>
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {formatINR(data.summary.netSales)}
              </p>
            </article>
            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Cost of goods (COGS)
              </h2>
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {formatINR(data.summary.cogs)}
              </p>
            </article>
            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Operating expenses
              </h2>
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {formatINR(data.summary.operatingExpenses)}
              </p>
            </article>
            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
              <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Net profit ({data.summary.marginPct}%)
              </h2>
              <p
                className={`font-headline text-headline-lg tabular-nums ${
                  data.summary.netProfit >= 0 ? 'text-success' : 'text-light-error'
                }`}
              >
                {formatINR(data.summary.netProfit)}
              </p>
            </article>
          </section>

          {/* Categorized Expense Ledger */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Categorized expenses
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Corrections are audit-logged
              </span>
            </div>

            <div className="w-full overflow-x-auto border border-light-outline-variant rounded-sm">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                      <span className="font-label text-label-md">Date</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                      <span className="font-label text-label-md">Category</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-light-on-surface-variant">
                      <span className="font-label text-label-md">Description</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="font-label text-label-md">Amount</span>
                    </th>
                    <th scope="col" className="py-3 px-3 text-right text-light-on-surface-variant">
                      <span className="font-label text-label-md">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {data.expenses.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-3 text-center font-body text-body-md text-light-on-surface-variant">
                        No expenses recorded in this period.
                      </td>
                    </tr>
                  ) : (
                    data.expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-light-surface-container-low">
                        <td className="py-3.5 px-3 tabular-nums">
                          <span className="font-body text-body-md">{exp.date}</span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-body text-body-md">{exp.category}</span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-body text-body-md text-light-on-surface-variant">
                            {exp.description}
                            {exp.status === 'corrected' ? ' (Corrected)' : ''}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums">
                          <span className="font-mono text-mono-md">{formatINR(exp.amount)}</span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setCorrectExpense(exp);
                              setCorrectForm({ newAmount: String(exp.amount), reason: '' });
                            }}
                            className="text-light-primary hover:underline font-label text-label-md"
                          >
                            Correct
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Record Expense Modal */}
      <Modal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        title="Record store expense"
        subtitle="Positive amount, date, and category are required."
      >
        <form onSubmit={handleRecordExpense} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={expForm.date}
                onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Category
              </label>
              <select
                value={expForm.category}
                onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                <option>Cold-chain utilities</option>
                <option>Store supplies</option>
                <option>Rent &amp; facility</option>
                <option>Staff salaries</option>
                <option>Logistics &amp; misc</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Description
            </label>
            <input
              required
              value={expForm.description}
              onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
              placeholder="e.g., Inverter battery maintenance"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </div>
          <div>
            <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
              Amount (INR)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={expForm.amount}
              onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
              placeholder="1500.00"
              className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRecordOpen(false)}
              className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
            >
              Save expense
            </button>
          </div>
        </form>
      </Modal>

      {/* Correct Expense Modal */}
      <Modal
        open={Boolean(correctExpense)}
        onClose={() => setCorrectExpense(null)}
        title="Correct expense entry"
        subtitle="Original and updated amounts are preserved in the append-only audit trail."
      >
        {correctExpense && (
          <form onSubmit={handleCorrectExpense} className="flex flex-col gap-3">
            <p className="text-body-sm text-light-on-surface-variant">
              Entry: {correctExpense.category} — {correctExpense.description} (Current:{' '}
              <span className="font-mono">{formatINR(correctExpense.amount)}</span>)
            </p>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Corrected amount (INR)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={correctForm.newAmount}
                onChange={(e) => setCorrectForm({ ...correctForm, newAmount: e.target.value })}
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-md text-light-on-surface-variant mb-1">
                Correction reason
              </label>
              <input
                required
                value={correctForm.reason}
                onChange={(e) => setCorrectForm({ ...correctForm, reason: e.target.value })}
                placeholder="Vendor bill revised"
                className="w-full px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCorrectExpense(null)}
                className="px-4 py-2 rounded-sm border border-light-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Log correction
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
