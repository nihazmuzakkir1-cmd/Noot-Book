import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, Search, Wallet } from 'lucide-react';
import { useNootBook } from '../../context/NootBookContext';
import { formatCurrency, roundMoney } from '../../lib/ledger';
import { TransactionType } from '../../types/nootbook';

interface DueListViewProps {
  onSelectCustomer: (customerId: string) => void;
  onReceivePayment: (customerId: string, type: TransactionType) => void;
}

export function DueListView({ onSelectCustomer, onReceivePayment }: DueListViewProps) {
  const { customers, customerSummaries, owner, t } = useNootBook();
  const symbol = owner?.currencySymbol || '₹';
  const [query, setQuery] = useState('');

  const dueRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers
      .filter((c) => !c.isArchived)
      .map((customer) => ({
        customer,
        summary: customerSummaries.get(customer.id),
      }))
      .filter((row) => (row.summary?.remainingDue ?? 0) > 0)
      .filter((row) => {
        if (!q) return true;
        return (
          row.customer.name.toLowerCase().includes(q) ||
          row.customer.phone.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.summary?.remainingDue ?? 0) - (a.summary?.remainingDue ?? 0));
  }, [customers, customerSummaries, query]);

  const totalDue = useMemo(
    () => dueRows.reduce((acc, r) => roundMoney(acc + (r.summary?.remainingDue ?? 0)), 0),
    [dueRows]
  );

  return (
    <div className="space-y-4">
      {/* Compact Classic White Summary Card (No giant gradient banner) */}
      <section className="nb-card p-4 sm:p-5 flex items-center justify-between gap-4 border-b-2 border-b-[#E6A817]">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="h-11 w-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
            <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
          </span>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              {t.navDueList}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {dueRows.length} customer{dueRows.length === 1 ? '' : 's'} · Cash entries excluded
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Due</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
            {formatCurrency(totalDue, symbol)}
          </p>
        </div>
      </section>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchCustomer}
          className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E]"
        />
      </div>

      {/* Due List Card */}
      <div className="nb-card overflow-hidden">
        {dueRows.length === 0 ? (
          <div className="py-12 px-6 flex flex-col items-center text-center">
            <span className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center mb-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              No outstanding dues
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              Customers with unpaid credit entries will appear here automatically.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {dueRows.map(({ customer, summary }) => {
              const totalCredit = summary?.totalCredit ?? 0;
              const totalPaid = summary?.totalPayments ?? 0;
              const remainingDue = summary?.remainingDue ?? 0;
              return (
                <li
                  key={customer.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(customer.id)}
                    className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer"
                  >
                    <div className="h-10 w-10 rounded-full bg-[#0B2B7E] text-[#F5B82E] font-bold text-xs flex items-center justify-center shrink-0">
                      {customer.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {customer.name}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                        {customer.phone} · Credit {formatCurrency(totalCredit, symbol)} · Paid {formatCurrency(totalPaid, symbol)}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 sm:hidden" />
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="sm:text-right">
                      <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {t.remainingDue}
                      </p>
                      <p className="text-base font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                        {formatCurrency(remainingDue, symbol)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReceivePayment(customer.id, TransactionType.PAYMENT)}
                      className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Wallet className="h-3.5 w-3.5 text-[#F5B82E]" />
                      <span>{t.receivePayment}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
