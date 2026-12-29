import { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, Users } from 'lucide-react';
import { useNootBook } from '../../context/NootBookContext';
import { formatCurrency } from '../../lib/ledger';

type FilterTab = 'all' | 'due' | 'settled' | 'advance' | 'archived';
type SortMode = 'recent' | 'due_desc' | 'name_asc';

interface CustomersViewProps {
  onSelectCustomer: (customerId: string) => void;
  onOpenAddCustomer: () => void;
}

export function CustomersView({
  onSelectCustomer,
  onOpenAddCustomer,
}: CustomersViewProps) {
  const { customers, customerSummaries, owner, t } = useNootBook();
  const symbol = owner?.currencySymbol || '₹';

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [sortMode, setSortMode] = useState<SortMode>('recent');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (filter === 'archived') {
          if (!c.isArchived) return false;
        } else {
          if (c.isArchived) return false;
          const bal = customerSummaries.get(c.id)?.netBalance ?? 0;
          if (filter === 'due' && bal <= 0) return false;
          if (filter === 'settled' && bal !== 0) return false;
          if (filter === 'advance' && bal >= 0) return false;
        }

        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortMode === 'name_asc') return a.name.localeCompare(b.name);
        if (sortMode === 'due_desc') {
          const balA = customerSummaries.get(a.id)?.netBalance ?? 0;
          const balB = customerSummaries.get(b.id)?.netBalance ?? 0;
          return balB - balA;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [customers, customerSummaries, query, filter, sortMode]);

  const filterTabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: t.all },
    { id: 'due', label: t.due },
    { id: 'settled', label: t.settled },
    { id: 'advance', label: t.advance },
    { id: 'archived', label: t.archived },
  ];

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.navCustomers}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {customers.filter((c) => !c.isArchived).length} active ·{' '}
            {customers.filter((c) => c.isArchived).length} archived
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddCustomer}
          className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 text-[#F5B82E]" />
          <span>{t.addCustomer}</span>
        </button>
      </div>

      {/* Search + Sort + Filter Controls */}
      <div className="flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchCustomer}
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#0B2B7E] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort customers"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 focus:outline-none focus:ring-2 focus:ring-[#0B2B7E]"
          >
            <option value="recent">Recent</option>
            <option value="due_desc">Highest Due</option>
            <option value="name_asc">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Customer Directory List */}
      <div className="nb-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
            <div className="h-14 w-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center mb-4">
              <Users className="h-7 w-7 text-[#0B2B7E] dark:text-[#F5B82E]" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {customers.length === 0 ? t.noCustomersTitle : 'No matching customers'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-sm">
              {customers.length === 0
                ? t.noCustomersDesc
                : 'Try adjusting your search or filter tab.'}
            </p>
            {customers.length === 0 && (
              <button
                type="button"
                onClick={onOpenAddCustomer}
                className="mt-5 h-11 px-5 rounded-xl bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{t.addCustomer}</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((customer) => {
              const summary = customerSummaries.get(customer.id);
              const bal = summary?.netBalance ?? 0;
              return (
                <li key={customer.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(customer.id)}
                    className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left cursor-pointer min-h-[68px]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="h-11 w-11 rounded-full bg-[#0B2B7E] text-[#F5B82E] font-bold text-sm flex items-center justify-center shrink-0">
                        {getInitials(customer.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                          {customer.name}
                          {customer.isArchived && (
                            <span className="ml-2 text-xs font-normal text-slate-400">
                              (Archived)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                          {customer.phone}
                          {customer.address ? ` · ${customer.address}` : ''}
                          {(summary?.cashCount ?? 0) > 0 ? ` · ${summary?.cashCount} cash` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p
                          className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                            bal > 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : bal < 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {formatCurrency(Math.abs(bal), symbol)}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {bal > 0 ? t.dueLabel : bal < 0 ? t.advance : t.settledLabel}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
