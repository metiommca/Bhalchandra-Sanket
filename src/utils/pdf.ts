import { jsPDF } from 'jspdf';
import type { DailyClose, Expense, SaleInvoice, Store } from '../shared/types.ts';

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatINRAscii(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function downloadInvoicePDF(invoice: SaleInvoice, store: Store): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(0, 81, 71);
  doc.text('MediStock Tax Invoice', 44, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(63, 73, 70);
  y += 20;
  doc.text(`${store.name} | ${store.address}, ${store.city}`, 44, y);
  y += 14;
  doc.text(`Licence: ${store.licenceNo} | GSTIN: ${store.gstin} | Tel: ${store.phone}`, 44, y);

  y += 24;
  doc.setDrawColor(190, 201, 197);
  doc.line(44, y, 550, y);

  y += 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(24, 28, 27);
  doc.text(`Invoice #: ${invoice.id}`, 44, y);
  doc.text(`Date: ${new Date(invoice.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`, 320, y);

  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.text(`Customer: ${invoice.customerName}`, 44, y);
  doc.text(`Payment: ${invoice.paymentMethod} (${invoice.paymentConfirmed ? 'Confirmed' : 'Pending'})`, 320, y);

  y += 24;
  doc.setFillColor(241, 244, 242);
  doc.rect(44, y - 12, 506, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Medicine', 52, y + 2);
  doc.text('Batch', 235, y + 2);
  doc.text('Expiry', 315, y + 2);
  doc.text('Qty', 395, y + 2, { align: 'right' });
  doc.text('Rate', 465, y + 2, { align: 'right' });
  doc.text('Amount', 540, y + 2, { align: 'right' });

  y += 22;
  doc.setFont('helvetica', 'normal');
  for (const item of invoice.items) {
    doc.text(item.medicineName.slice(0, 32), 52, y);
    doc.text(item.batchCode, 235, y);
    doc.text(item.expiryDate, 315, y);
    doc.text(String(item.qty), 395, y, { align: 'right' });
    doc.text(formatINRAscii(item.rate), 465, y, { align: 'right' });
    doc.text(formatINRAscii(item.amount), 540, y, { align: 'right' });
    y += 18;
  }

  y += 10;
  doc.line(320, y, 550, y);
  y += 18;
  doc.text('Subtotal:', 360, y);
  doc.text(formatINRAscii(invoice.subtotal), 540, y, { align: 'right' });
  y += 16;
  doc.text('GST (12% included):', 360, y);
  doc.text(formatINRAscii(invoice.gstAmount), 540, y, { align: 'right' });
  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Net Payable:', 360, y);
  doc.text(formatINRAscii(invoice.totalAmount), 540, y, { align: 'right' });

  if (invoice.returnedItems.length > 0) {
    y += 28;
    doc.setFontSize(10);
    doc.setTextColor(180, 83, 9);
    doc.text('Recorded Returns (Quarantined Pending Review):', 44, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    for (const r of invoice.returnedItems) {
      doc.text(`${r.medicineName} (${r.batchCode}) x ${r.qty} — Refund ${formatINRAscii(r.refundAmount)} (${r.reason})`, 52, y);
      y += 14;
    }
  }

  y += 32;
  doc.setFontSize(9);
  doc.setTextColor(111, 121, 118);
  doc.text(`Issued by ${invoice.createdBy} via MediStock POS. FEFO batch verified non-expired at time of sale.`, 44, y);

  doc.save(`${invoice.id}.pdf`);
}

export function downloadFinancialReportPDF(params: {
  title: string;
  periodLabel: string;
  store: Store;
  netSalesExTax: number;
  cogs: number;
  operatingExpenses: number;
  netProfit: number;
  expenses: Expense[];
  dailyClose?: DailyClose | null;
}): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(0, 81, 71);
  doc.text(params.title, 44, y);

  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(63, 73, 70);
  doc.text(`${params.store.name} (${params.store.licenceNo}) • Period: ${params.periodLabel}`, 44, y);

  y += 22;
  doc.setDrawColor(190, 201, 197);
  doc.line(44, y, 550, y);

  y += 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(24, 28, 27);
  doc.text('Ledger Summary', 44, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  const rows: Array<[string, string]> = [
    ['Net Sales (Ex-Tax)', formatINRAscii(params.netSalesExTax)],
    ['Cost of Goods Sold (COGS)', formatINRAscii(params.cogs)],
    ['Operating Expenses', formatINRAscii(params.operatingExpenses)],
    ['Net Profit', formatINRAscii(params.netProfit)],
  ];
  for (const [label, val] of rows) {
    doc.text(label, 52, y);
    doc.text(val, 360, y, { align: 'right' });
    y += 18;
  }

  if (params.dailyClose) {
    y += 12;
    doc.setFont('helvetica', 'bold');
    doc.text('Daily Cash & Payment Reconciliation', 44, y);
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.text(`Expected Cash: ${formatINRAscii(params.dailyClose.expectedCash)}`, 52, y);
    y += 16;
    doc.text(`Counted Cash: ${formatINRAscii(params.dailyClose.countedCash)}`, 52, y);
    y += 16;
    doc.text(`Confirmed UPI: ${formatINRAscii(params.dailyClose.confirmedUpi)}`, 52, y);
    y += 16;
    doc.text(`Variance: ${formatINRAscii(params.dailyClose.variance)} (Closed by ${params.dailyClose.closedBy})`, 52, y);
    y += 16;
  }

  y += 16;
  doc.setFont('helvetica', 'bold');
  doc.text('Categorized Expenses', 44, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (params.expenses.length === 0) {
    doc.text('No expenses recorded in selected period.', 52, y);
  } else {
    for (const exp of params.expenses) {
      doc.text(`${exp.date} | ${exp.category} | ${exp.description}`, 52, y);
      doc.text(formatINRAscii(exp.amount), 540, y, { align: 'right' });
      y += 16;
    }
  }

  doc.save(`${params.store.shortName.replace(/\s+/g, '_')}_${params.periodLabel.replace(/\s+/g, '_')}_Report.pdf`);
}
