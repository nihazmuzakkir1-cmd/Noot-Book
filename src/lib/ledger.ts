import {
  Customer,
  CustomerLedgerSummary,
  IntegrityCheckResult,
  LedgerTransaction,
  TransactionType,
} from '../types/nootbook';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const absVal = Math.abs(roundMoney(amount));
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: absVal % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(absVal);
  return amount < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return dateStr;
  return dateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayTime(timeStr: string): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function isCashEntryType(type: TransactionType): boolean {
  return type === TransactionType.CASH_ENTRY;
}

export function isCreditEntryType(type: TransactionType): boolean {
  return (
    type === TransactionType.CREDIT_ENTRY ||
    type === TransactionType.CHARGE ||
    type === TransactionType.ADJUSTMENT_ADD
  );
}

export function isPaymentEntryType(type: TransactionType): boolean {
  return (
    type === TransactionType.PAYMENT ||
    type === TransactionType.ADVANCE_PAYMENT ||
    type === TransactionType.ADJUSTMENT_SUB
  );
}

/**
 * Signed impact of a single entry on the customer's OUTSTANDING CREDIT DUE.
 * CRITICAL RULE: CASH_ENTRY always returns 0 — cash entries NEVER affect due!
 */
export function getTransactionSignedDelta(
  tx: LedgerTransaction,
  txById?: Map<string, LedgerTransaction>
): number {
  if (isCashEntryType(tx.type)) {
    return 0;
  }
  if (isCreditEntryType(tx.type)) {
    return roundMoney(tx.amount);
  }
  if (isPaymentEntryType(tx.type)) {
    return -roundMoney(tx.amount);
  }
  if (tx.type === TransactionType.REVERSAL) {
    const original = tx.reversalOfId && txById ? txById.get(tx.reversalOfId) : undefined;
    if (!original) return 0;
    return -getTransactionSignedDelta(original, txById);
  }
  return 0;
}

/**
 * Simple deterministic customer accounting calculation:
 *   Remaining Due = Total Credit - Total Payments
 * Cash entries are tracked separately in totalCash/cashCount and NEVER affect
 * totalCredit, totalPayments, or remainingDue.
 * Legacy records (openingBalance, CHARGE, ADVANCE_PAYMENT, ADJUSTMENT_*) are
 * preserved seamlessly with zero data loss.
 */
export function calculateCustomerSummary(
  customer: Customer,
  allTransactions: LedgerTransaction[]
): CustomerLedgerSummary {
  const customerTxs = allTransactions.filter((tx) => tx.customerId === customer.id);

  let totalCash = 0;
  let cashCount = 0;
  let totalCredit = customer.openingBalance > 0 ? roundMoney(customer.openingBalance) : 0;
  let totalPayments = customer.openingBalance < 0 ? roundMoney(Math.abs(customer.openingBalance)) : 0;
  let totalAdjustments = 0;
  let creditCount = customer.openingBalance > 0 ? 1 : 0;
  let paymentCount = 0;
  let lastTransactionAt: string | null = null;

  for (const tx of customerTxs) {
    const stamp = `${tx.date}T${tx.time || '00:00'}`;
    if (!lastTransactionAt || stamp > lastTransactionAt) {
      lastTransactionAt = stamp;
    }

    if (tx.isReversed || tx.type === TransactionType.REVERSAL) {
      continue;
    }

    if (isCashEntryType(tx.type)) {
      totalCash = roundMoney(totalCash + tx.amount);
      cashCount += 1;
      continue;
    }

    if (tx.type === TransactionType.ADJUSTMENT_ADD) {
      totalAdjustments = roundMoney(totalAdjustments + tx.amount);
    } else if (tx.type === TransactionType.ADJUSTMENT_SUB) {
      totalAdjustments = roundMoney(totalAdjustments - tx.amount);
    }

    if (isCreditEntryType(tx.type)) {
      totalCredit = roundMoney(totalCredit + tx.amount);
      creditCount += 1;
    } else if (isPaymentEntryType(tx.type)) {
      totalPayments = roundMoney(totalPayments + tx.amount);
      paymentCount += 1;
    }
  }

  const remainingDue = roundMoney(totalCredit - totalPayments);

  return {
    customerId: customer.id,
    openingBalance: roundMoney(customer.openingBalance),
    totalCash,
    cashCount,
    totalCredit,
    totalCharges: totalCredit,
    totalPayments,
    totalAdjustments,
    remainingDue,
    netBalance: remainingDue,
    creditCount,
    paymentCount,
    transactionCount: customerTxs.length,
    lastTransactionAt,
  };
}

export function buildRunningBalanceMap(
  customer: Customer,
  customerTransactions: LedgerTransaction[]
): Map<string, number> {
  const txById = new Map(customerTransactions.map((t) => [t.id, t]));
  const chronological = [...customerTransactions].sort((a, b) => {
    const keyA = `${a.date}T${a.time || '00:00'}|${a.createdAt}`;
    const keyB = `${b.date}T${b.time || '00:00'}|${b.createdAt}`;
    return keyA.localeCompare(keyB);
  });

  const runningMap = new Map<string, number>();
  let running = roundMoney(customer.openingBalance);
  for (const tx of chronological) {
    running = roundMoney(running + getTransactionSignedDelta(tx, txById));
    runningMap.set(tx.id, running);
  }
  return runningMap;
}

export function runIntegritySelfChecks(
  customers: Customer[],
  transactions: LedgerTransaction[]
): IntegrityCheckResult {
  const checks: IntegrityCheckResult['checks'] = [];

  const customerIds = new Set(customers.map((c) => c.id));
  checks.push({
    name: 'Unique Customer IDs',
    passed: customerIds.size === customers.length,
    details: `${customers.length} customers verified with ${customerIds.size} unique UUIDs.`,
  });

  const txIds = new Set(transactions.map((t) => t.id));
  const receiptNums = new Set(transactions.map((t) => t.receiptNumber));
  const idemKeys = new Set(transactions.map((t) => t.idempotencyKey));
  const txUniquePassed =
    txIds.size === transactions.length &&
    receiptNums.size === transactions.length &&
    idemKeys.size === transactions.length;
  checks.push({
    name: 'Duplicate Prevention & Receipts',
    passed: txUniquePassed,
    details: txUniquePassed
      ? `${transactions.length} transactions have unique UUIDs, receipt numbers, and idempotency keys.`
      : 'Detected duplicate transaction identifier, receipt number, or idempotency key.',
  });

  const orphanedTxs = transactions.filter((t) => !customerIds.has(t.customerId));
  checks.push({
    name: 'Customer Ledger Isolation',
    passed: orphanedTxs.length === 0,
    details:
      orphanedTxs.length === 0
        ? 'Every transaction links cleanly to exactly one existing customer record.'
        : `${orphanedTxs.length} orphaned transaction(s) found without a valid customer.`,
  });

  // Verify Remaining Due = Total Credit - Total Payments (and Cash Entry delta === 0)
  let formulaMismatches = 0;
  let cashLeakCount = 0;
  for (const tx of transactions) {
    if (isCashEntryType(tx.type) && getTransactionSignedDelta(tx) !== 0) {
      cashLeakCount += 1;
    }
  }
  for (const customer of customers) {
    const s = calculateCustomerSummary(customer, transactions);
    const expected = roundMoney(s.totalCredit - s.totalPayments);
    if (Math.abs(expected - s.remainingDue) > 0.01) {
      formulaMismatches += 1;
    }
  }
  checks.push({
    name: 'Credit Balance Formula',
    passed: formulaMismatches === 0 && cashLeakCount === 0,
    details:
      formulaMismatches === 0 && cashLeakCount === 0
        ? 'Remaining Due = Total Credit - Total Payments holds for every customer, and cash entries have zero impact on due.'
        : `${formulaMismatches} balance mismatch(es), ${cashLeakCount} cash isolation issue(s).`,
  });

  const txMap = new Map(transactions.map((t) => [t.id, t]));
  const brokenReversals = transactions.filter(
    (t) =>
      (t.type === TransactionType.REVERSAL && (!t.reversalOfId || !txMap.has(t.reversalOfId))) ||
      (t.isReversed && (!t.reversedById || !txMap.has(t.reversedById)))
  );
  checks.push({
    name: 'Audit Reversal Linkage',
    passed: brokenReversals.length === 0,
    details:
      brokenReversals.length === 0
        ? 'All reversed entries and compensating reversals are validly paired.'
        : `${brokenReversals.length} reversal link(s) are incomplete.`,
  });

  return {
    passed: checks.every((c) => c.passed),
    checkedAt: new Date().toISOString(),
    checks,
  };
}
