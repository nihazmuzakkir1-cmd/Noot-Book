import { useMemo, useState } from 'react';
import { Banknote, CreditCard, ReceiptText, Search, Wallet } from 'lucide-react';
import { PaymentMethod, TransactionType } from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import {
  formatCurrency,
  formatDisplayDate,
  formatDisplayTime,
  isCashEntryType,
  isCreditEntryType,
  isPaymentEntryType,
} from '../../lib/ledger';
import { getPaymentMethodLabel, getTransactionTypeLabel } from '../../lib/exports';

interface PaymentsViewProps {
  onSelectCustomer: (customerId: string) => void;
  onAddTransaction: (type: TransactionType) => void;
}

export function PaymentsView({ onSelectCustomer, onAddTransaction }: PaymentsViewProps) {
  const { customers, transactions, owner, t } = useNootBook();
  const symbol = owner?.currencySymbol || '₹';

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'CASH' | 'CREDIT' | 'PAYMENTS'>('ALL');
  const [methodFilter, setMethodFilter] = useState<'ALL' | PaymentMethod>('ALL');

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter === 'CASH' && !isCashEntryType(tx.type)) return false;
        if (typeFilter === 'CREDIT' && !isCreditEntryType(tx.type)) return false;
        if (typeFilter === 'PAYMENTS' && !isPaymentEntryType(tx.type)) return false;

        if (methodFilter !== 'ALL' && tx.paymentMethod !== methodFilter) return false;

        if (!q) return true;
        const custName = customerMap.get(tx.customerId)?.name.toLowerCase() || '';
        const custPhone = customerMap.get(tx.customerId)?.phone.toLowerCase() || '';
        return (
          custName.includes(q) ||
          custPhone.includes(q) ||
          tx.receiptNumber.toLowerCase().includes(q) ||
          tx.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        `${b.date}T${b.time}|${b.createdAt}`.localeCompare(`${a.date}T${a.time}|${a.createdAt}`)
      );
  }, [transactions, typeFilter, methodFilter, query, customerMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.navPayments}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {transactions.length} saved entries · Cash stays separate from Credit Due
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onAddTransaction(TransactionType.CASH_ENTRY)}
            className="h-9 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Banknote className="h-3.5 w-3.5" />
            <span>{t.cashEntry}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction(TransactionType.CREDIT_ENTRY)}
            className="h-9 px-3 rounded-lg bg-[#E6A817] text-[#061746] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>{t.creditEntry}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction(TransactionType.PAYMENT)}
            className="h-9 px-3 rounded-lg bg-[#0B2B7E] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Wallet className="h-3.5 w-3.5 text-[#F5B82E]" />
            <span>{t.receivePayment}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search receipt #, customer, phone, or notes..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-sm"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-xl shrink-0">
            {([
              { id: 'ALL', label: 'All' },
              { id: 'CASH', label: 'Cash' },
              { id: 'CREDIT', label: 'Credit' },
              { id: 'PAYMENTS', label: 'Payments' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.id
                    ? 'bg-[#0B2B7E] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by payment method"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as 'ALL' | PaymentMethod)}
            className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-xs font-semibold shrink-0"
          >
            <option value="ALL">All Methods</option>
            <option value={PaymentMethod.CASH}>{t.cash}</option>
            <option value={PaymentMethod.UPI}>{t.upi}</option>
            <option value={PaymentMethod.BANK}>{t.bank}</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="nb-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center flex flex-col items-center">
            <ReceiptText className="h-10 w-10 text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No entries match this filter
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4">Date &amp; Receipt</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((tx) => {
                  const customer = customerMap.get(tx.customerId);
                  const isCash = isCashEntryType(tx.type);
                  const isCredit = isCreditEntryType(tx.type);
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => customer && onSelectCustomer(customer.id)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="text-xs font-medium font-mono tabular-nums">
                          {formatDisplayDate(tx.date)} {formatDisplayTime(tx.time)}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">{tx.receiptNumber}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className={`font-semibold ${tx.isReversed ? 'line-through text-slate-400' : ''}`}>
                          {customer?.name || 'Unknown'}
                        </p>
                        {tx.notes && (
                          <p className="text-xs text-slate-500 truncate max-w-[220px]">{tx.notes}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        {getTransactionTypeLabel(tx.type)}
                        {isCash && (
                          <span className="ml-1 text-emerald-700 dark:text-emerald-400">(Not in due)</span>
                        )}
                        {tx.isReversed && (
                          <span className="ml-1 text-rose-600 font-semibold">({t.reversedLabel})</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                        {getPaymentMethodLabel(tx.paymentMethod)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right whitespace-nowrap font-bold font-mono tabular-nums ${
                          tx.isReversed
                            ? 'line-through text-slate-400'
                            : isCash
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : isCredit
                                ? 'text-amber-700 dark:text-[#F5B82E]'
                                : 'text-[#0B2B7E] dark:text-blue-300'
                        }`}
                      >
                        {formatCurrency(tx.amount, symbol)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
