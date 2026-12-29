import { useMemo } from 'react';
import {
  AlertCircle,
  Banknote,
  ChevronRight,
  CreditCard,
  Plus,
  ReceiptText,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useNootBook } from '../../context/NootBookContext';
import { AppRoute, TransactionType } from '../../types/nootbook';
import {
  formatCurrency,
  formatDisplayDate,
  formatDisplayTime,
  getTodayIsoDate,
  isCashEntryType,
  isCreditEntryType,
  roundMoney,
} from '../../lib/ledger';
import { getPaymentMethodLabel, getTransactionTypeLabel } from '../../lib/exports';

interface DashboardViewProps {
  onNavigate: (route: AppRoute, customerId?: string) => void;
  onOpenAddCustomer: () => void;
  onOpenAddTransaction: (type: TransactionType) => void;
  onOpenSendMessage: () => void;
}

export function DashboardView({
  onNavigate,
  onOpenAddCustomer,
  onOpenAddTransaction,
}: DashboardViewProps) {
  const {
    owner,
    customers,
    transactions,
    customerSummaries,
    t,
  } = useNootBook();

  const symbol = owner?.currencySymbol || '₹';
  const todayStr = getTodayIsoDate();

  const stats = useMemo(() => {
    const activeCustomers = customers.filter((c) => !c.isArchived);
    let totalCash = 0;
    let cashCount = 0;
    let totalCredit = 0;
    let totalPayments = 0;
    let totalDue = 0;
    let dueCustomersCount = 0;

    for (const c of activeCustomers) {
      const s = customerSummaries.get(c.id);
      if (s && s.remainingDue > 0) {
        totalDue = roundMoney(totalDue + s.remainingDue);
        dueCustomersCount += 1;
      }
      if (s) {
        totalCredit = roundMoney(totalCredit + s.totalCredit);
        totalPayments = roundMoney(totalPayments + s.totalPayments);
      }
    }

    for (const tx of transactions) {
      if (tx.isReversed || tx.type === TransactionType.REVERSAL) continue;
      if (isCashEntryType(tx.type)) {
        totalCash = roundMoney(totalCash + tx.amount);
        cashCount += 1;
      }
    }

    return {
      totalCustomers: activeCustomers.length,
      totalCash,
      cashCount,
      totalCredit,
      totalPayments,
      totalDue,
      dueCustomersCount,
    };
  }, [customers, customerSummaries, transactions]);

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const recentTransactions = useMemo(() => transactions.slice(0, 8), [transactions]);

  return (
    <div className="space-y-5">
      {/* Compact Header Strip (No oversized gradient banner) */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
            {owner?.displayName || 'Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formatDisplayDate(todayStr)} · {owner?.businessSubtitle || t.tagline}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddCustomer}
          className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="h-3.5 w-3.5 text-[#F5B82E]" />
          <span>{t.addCustomer}</span>
        </button>
      </div>

      {/* 4 Compact Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Customers */}
        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="nb-card text-left p-4 hover:border-[#0B2B7E]/40 dark:hover:border-[#F5B82E]/40 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.totalCustomers}
            </span>
            <span className="h-7 w-7 rounded-lg bg-[#E6EDFC] dark:bg-blue-950/70 flex items-center justify-center shrink-0">
              <Users className="h-3.5 w-3.5 text-[#0B2B7E] dark:text-blue-300" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.totalCustomers}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Active ledgers
          </p>
        </button>

        {/* Cash Received */}
        <button
          type="button"
          onClick={() => onNavigate('payments')}
          className="nb-card text-left p-4 hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Cash Received
            </span>
            <span className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
              <Banknote className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
            {formatCurrency(stats.totalCash, symbol)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {stats.cashCount} entr{stats.cashCount === 1 ? 'y' : 'ies'} · Not in due
          </p>
        </button>

        {/* Total Credit */}
        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="nb-card text-left p-4 hover:border-[#E6A817]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.totalCredit}
            </span>
            <span className="h-7 w-7 rounded-lg bg-[#FEF3D1] dark:bg-amber-950/60 flex items-center justify-center shrink-0">
              <CreditCard className="h-3.5 w-3.5 text-[#C98A08] dark:text-[#F5B82E]" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white truncate">
            {formatCurrency(stats.totalCredit, symbol)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Paid: {formatCurrency(stats.totalPayments, symbol)}
          </p>
        </button>

        {/* Outstanding Due */}
        <button
          type="button"
          onClick={() => onNavigate('due_list')}
          className="nb-card text-left p-4 hover:border-rose-300 dark:hover:border-rose-800 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Outstanding Due
            </span>
            <span className="h-7 w-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
              <AlertCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 truncate">
            {formatCurrency(stats.totalDue, symbol)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {stats.dueCustomersCount} customer{stats.dueCustomersCount === 1 ? '' : 's'} due
          </p>
        </button>
      </section>

      {/* Quick Actions: Cash Entry, Credit Entry, Receive Payment */}
      <section>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2.5">
          {t.quickActions}
        </h2>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onOpenAddTransaction(TransactionType.CASH_ENTRY)}
            className="nb-card px-2.5 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors cursor-pointer"
          >
            <span className="h-9 w-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Banknote className="h-4.5 w-4.5" />
            </span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
              {t.cashEntry}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddTransaction(TransactionType.CREDIT_ENTRY)}
            className="nb-card px-2.5 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center hover:border-[#E6A817] transition-colors cursor-pointer"
          >
            <span className="h-9 w-9 rounded-lg bg-[#E6A817] text-[#061746] flex items-center justify-center">
              <CreditCard className="h-4.5 w-4.5" />
            </span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
              {t.creditEntry}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAddTransaction(TransactionType.PAYMENT)}
            className="nb-card px-2.5 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center hover:border-[#0B2B7E] dark:hover:border-[#F5B82E] transition-colors cursor-pointer"
          >
            <span className="h-9 w-9 rounded-lg bg-[#0B2B7E] text-white flex items-center justify-center">
              <Wallet className="h-4.5 w-4.5 text-[#F5B82E]" />
            </span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
              {t.receivePayment}
            </span>
          </button>
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="nb-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent Transactions
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('payments')}
            className="text-xs font-semibold text-[#0B2B7E] dark:text-[#F5B82E] hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <span>View All</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-12 px-6 flex flex-col items-center justify-center text-center">
            <span className="h-11 w-11 rounded-xl bg-[#E6EDFC] dark:bg-blue-950/60 flex items-center justify-center mb-3">
              <ReceiptText className="h-5 w-5 text-[#0B2B7E] dark:text-[#F5B82E]" />
            </span>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No transactions recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
              Add a customer and start recording Cash Entries, Credit Entries, or Payments Received.
            </p>
            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="mt-4 h-9 px-4 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#F5B82E]" />
              <span>{t.addCustomer}</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((tx) => {
              const cust = customerMap.get(tx.customerId);
              const isCash = isCashEntryType(tx.type);
              const isCredit = isCreditEntryType(tx.type);
              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => cust && onNavigate('customer_detail', cust.id)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isCash
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                            : isCredit
                              ? 'bg-[#FEF3D1] dark:bg-amber-950/60 text-[#C98A08] dark:text-[#F5B82E]'
                              : 'bg-[#E6EDFC] dark:bg-blue-950/60 text-[#0B2B7E] dark:text-blue-300'
                        }`}
                      >
                        {isCash ? (
                          <Banknote className="h-4 w-4" />
                        ) : isCredit ? (
                          <CreditCard className="h-4 w-4" />
                        ) : (
                          <Wallet className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            tx.isReversed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {cust?.name || 'Customer'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                          {getTransactionTypeLabel(tx.type)}
                          {tx.paymentMethod !== 'NONE' && !isCash ? ` · ${getPaymentMethodLabel(tx.paymentMethod)}` : ''}
                          {' · '}
                          {formatDisplayDate(tx.date)} {formatDisplayTime(tx.time)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-bold font-mono tabular-nums ${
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
                      </p>
                      <p className="text-[10px] font-mono text-slate-400">{tx.receiptNumber}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Formula footnote */}
      <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
        Remaining Due = Total Credit − Total Payments · Cash entries are kept in history only.
      </p>
    </div>
  );
}
