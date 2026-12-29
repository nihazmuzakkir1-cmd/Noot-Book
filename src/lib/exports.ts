import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Customer,
  CustomerLedgerSummary,
  LedgerTransaction,
  PaymentMethod,
  TransactionType,
} from '../types/nootbook';
import {
  buildRunningBalanceMap,
  calculateCustomerSummary,
  formatDisplayDate,
  formatDisplayTime,
} from './ledger';

function formatPdfMoney(amount: number, symbol = '₹'): string {
  // jsPDF built-in fonts handle ASCII cleanly; prefix "Rs." when symbol is ₹
  const safeSymbol = symbol === '₹' ? 'Rs. ' : `${symbol} `;
  const abs = Math.abs(amount).toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-${safeSymbol}${abs}` : `${safeSymbol}${abs}`;
}

export function getTransactionTypeLabel(type: TransactionType): string {
  switch (type) {
    case TransactionType.CASH_ENTRY:
      return 'Cash Entry';
    case TransactionType.CREDIT_ENTRY:
      return 'Credit Entry';
    case TransactionType.PAYMENT:
      return 'Payment Received';
    case TransactionType.CHARGE:
      return 'Credit Entry (Legacy)';
    case TransactionType.ADVANCE_PAYMENT:
      return 'Payment Received (Legacy)';
    case TransactionType.ADJUSTMENT_ADD:
      return 'Credit Adjustment (Legacy)';
    case TransactionType.ADJUSTMENT_SUB:
      return 'Payment Adjustment (Legacy)';
    case TransactionType.REVERSAL:
      return 'Reversal Entry';
    default:
      return type;
  }
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case PaymentMethod.CASH:
      return 'Cash';
    case PaymentMethod.UPI:
      return 'UPI';
    case PaymentMethod.BANK:
      return 'Bank';
    default:
      return '—';
  }
}

export function exportCustomerStatementPdf(params: {
  customer: Customer;
  transactions: LedgerTransaction[];
  ownerName: string;
  currencySymbol: string;
}): void {
  const { customer, transactions, ownerName, currencySymbol } = params;
  const customerTxs = transactions
    .filter((t) => t.customerId === customer.id)
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  const summary: CustomerLedgerSummary = calculateCustomerSummary(customer, transactions);
  const runningMap = buildRunningBalanceMap(customer, customerTxs);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Royal Blue header banner
  doc.setFillColor(11, 43, 126);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setFillColor(245, 184, 46);
  doc.rect(0, 84, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('NOOT BOOK', 40, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Customer Account Statement  |  ${ownerName || 'Owner'}`, 40, 56);
  doc.text(`Generated: ${formatDisplayDate(new Date().toISOString().slice(0, 10))}`, pageWidth - 40, 56, {
    align: 'right',
  });

  // Customer info block
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(customer.name, 40, 118);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Phone: ${customer.phone}`, 40, 134);
  if (customer.address) {
    doc.text(`Address: ${customer.address}`, 40, 149);
  }
  doc.text(`Customer ID: ${customer.id.slice(0, 12)}...`, 40, 164);

  // Summary strip
  autoTable(doc, {
    startY: 182,
    margin: { left: 40, right: 40 },
    head: [['Total Cash (Paid)', 'Total Credit', 'Total Paid', 'Remaining Due']],
    body: [[
      formatPdfMoney(summary.totalCash, currencySymbol),
      formatPdfMoney(summary.totalCredit, currencySymbol),
      formatPdfMoney(summary.totalPayments, currencySymbol),
      formatPdfMoney(summary.remainingDue, currencySymbol),
    ]],
    theme: 'grid',
    headStyles: { fillColor: [242, 246, 254], textColor: [11, 43, 126], fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { textColor: [15, 23, 42], fontSize: 10, fontStyle: 'bold' },
  });

  // Ledger history rows
  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 240;
  const rows = customerTxs.map((tx) => {
    const running = runningMap.get(tx.id) ?? 0;
    const statusText = tx.isReversed ? ' (Reversed)' : tx.type === TransactionType.REVERSAL ? ' (Reversal)' : '';
    return [
      `${formatDisplayDate(tx.date)}\n${formatDisplayTime(tx.time)}`,
      tx.receiptNumber,
      `${getTransactionTypeLabel(tx.type)}${statusText}${tx.notes ? `\n${tx.notes}` : ''}`,
      getPaymentMethodLabel(tx.paymentMethod),
      formatPdfMoney(tx.amount, currencySymbol),
      formatPdfMoney(running, currencySymbol),
    ];
  });

  autoTable(doc, {
    startY: afterSummaryY + 20,
    margin: { left: 40, right: 40 },
    head: [['Date / Time', 'Receipt', 'Description', 'Method', 'Amount', 'Running Bal.']],
    body: rows.length > 0 ? rows : [['—', '—', 'No transactions recorded for this customer.', '—', '—', '—']],
    theme: 'striped',
    headStyles: { fillColor: [11, 43, 126], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 6, valign: 'middle' },
    columnStyles: {
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.text(
      `NOOT BOOK Customer Service & Ledger  |  Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 24,
      { align: 'center' }
    );
  }

  const safeName = customer.name.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 32);
  doc.save(`NOOT_BOOK_${safeName}_Statement.pdf`);
}

export function exportCustomerStatementExcel(params: {
  customer: Customer;
  transactions: LedgerTransaction[];
  ownerName: string;
}): void {
  const { customer, transactions, ownerName } = params;
  const customerTxs = transactions
    .filter((t) => t.customerId === customer.id)
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  const summary = calculateCustomerSummary(customer, transactions);
  const runningMap = buildRunningBalanceMap(customer, customerTxs);

  const summarySheet = XLSX.utils.json_to_sheet([
    { Field: 'Application', Value: 'NOOT BOOK' },
    { Field: 'Owner', Value: ownerName },
    { Field: 'Customer Name', Value: customer.name },
    { Field: 'Phone', Value: customer.phone },
    { Field: 'Address', Value: customer.address || '' },
    { Field: 'Total Cash Entries (Not in Due)', Value: summary.totalCash },
    { Field: 'Total Credit', Value: summary.totalCredit },
    { Field: 'Total Paid', Value: summary.totalPayments },
    { Field: 'Remaining Due (Credit - Paid)', Value: summary.remainingDue },
  ]);

  const txSheet = XLSX.utils.json_to_sheet(
    customerTxs.map((tx) => ({
      Date: tx.date,
      Time: tx.time,
      ReceiptNo: tx.receiptNumber,
      Type: getTransactionTypeLabel(tx.type),
      PaymentMethod: getPaymentMethodLabel(tx.paymentMethod),
      Reference: tx.referenceNumber || '',
      Amount: tx.amount,
      RunningBalance: runningMap.get(tx.id) ?? 0,
      Reversed: tx.isReversed ? 'Yes' : 'No',
      ReversalReason: tx.reversalReason || '',
      Notes: tx.notes || '',
    }))
  );

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');
  XLSX.utils.book_append_sheet(wb, txSheet, 'Ledger');
  const safeName = customer.name.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 32);
  XLSX.writeFile(wb, `NOOT_BOOK_${safeName}_Ledger.xlsx`);
}

export function exportBusinessReportPdf(params: {
  title: string;
  dateRangeLabel: string;
  ownerName: string;
  currencySymbol: string;
  totalReceived: number;
  totalCharges: number;
  totalOutstanding: number;
  rows: {
    customerName: string;
    phone: string;
    date: string;
    receipt: string;
    type: string;
    method: string;
    amount: number;
  }[];
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(11, 43, 126);
  doc.rect(0, 0, pageWidth, 76, 'F');
  doc.setFillColor(245, 184, 46);
  doc.rect(0, 76, pageWidth, 4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('NOOT BOOK', 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${params.title}  |  ${params.dateRangeLabel}`, 40, 54);
  doc.text(params.ownerName || 'Owner', pageWidth - 40, 54, { align: 'right' });

  autoTable(doc, {
    startY: 100,
    margin: { left: 40, right: 40 },
    head: [['Total Received', 'Total Charges', 'Total Outstanding']],
    body: [[
      formatPdfMoney(params.totalReceived, params.currencySymbol),
      formatPdfMoney(params.totalCharges, params.currencySymbol),
      formatPdfMoney(params.totalOutstanding, params.currencySymbol),
    ]],
    theme: 'grid',
    headStyles: { fillColor: [242, 246, 254], textColor: [11, 43, 126], fontStyle: 'bold' },
    bodyStyles: { fontStyle: 'bold', fontSize: 11 },
  });

  const nextY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 160;
  autoTable(doc, {
    startY: nextY + 18,
    margin: { left: 40, right: 40 },
    head: [['Date', 'Receipt', 'Customer', 'Type', 'Method', 'Amount']],
    body:
      params.rows.length > 0
        ? params.rows.map((r) => [
            formatDisplayDate(r.date),
            r.receipt,
            `${r.customerName}\n${r.phone}`,
            r.type,
            r.method,
            formatPdfMoney(r.amount, params.currencySymbol),
          ])
        : [['—', '—', 'No entries in selected date range.', '—', '—', '—']],
    theme: 'striped',
    headStyles: { fillColor: [11, 43, 126], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 5 },
    columnStyles: { 5: { halign: 'right' } },
  });

  doc.save(`NOOT_BOOK_${params.title.replace(/[^a-z0-9]+/gi, '_')}.pdf`);
}

export function exportBusinessReportExcel(params: {
  title: string;
  customers: Customer[];
  transactions: LedgerTransaction[];
}): void {
  const customerMap = new Map(params.customers.map((c) => [c.id, c]));
  const summaryRows = params.customers.map((c) => {
    const s = calculateCustomerSummary(c, params.transactions);
    return {
      CustomerID: c.id,
      Name: c.name,
      Phone: c.phone,
      Address: c.address,
      Archived: c.isArchived ? 'Yes' : 'No',
      TotalCashEntries: s.totalCash,
      TotalCredit: s.totalCredit,
      TotalPaid: s.totalPayments,
      RemainingDue: s.remainingDue,
    };
  });

  const txRows = params.transactions.map((t) => {
    const c = customerMap.get(t.customerId);
    return {
      TransactionID: t.id,
      ReceiptNo: t.receiptNumber,
      Customer: c?.name || 'Unknown',
      Phone: c?.phone || '',
      Date: t.date,
      Time: t.time,
      Type: getTransactionTypeLabel(t.type),
      Method: getPaymentMethodLabel(t.paymentMethod),
      Reference: t.referenceNumber,
      Amount: t.amount,
      Reversed: t.isReversed ? 'Yes' : 'No',
      Notes: t.notes,
    };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Customer Balances');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txRows), 'Transactions');
  XLSX.writeFile(wb, `NOOT_BOOK_${params.title.replace(/[^a-z0-9]+/gi, '_')}.xlsx`);
}
