import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TransactionType } from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import {
  formatCurrency,
  formatDisplayDate,
  getTodayIsoDate,
  isCashEntryType,
  isCreditEntryType,
  isPaymentEntryType,
  roundMoney,
} from '../../lib/ledger';
import {
  exportBusinessReportExcel,
  exportBusinessReportPdf,
  getPaymentMethodLabel,
  getTransactionTypeLabel,
} from '../../lib/exports';

type RangeMode = 'daily' | 'weekly' | 'monthly' | 'custom';

interface ReportsViewProps {
  onSelectCustomer: (customerId: string) => void;
}

export function ReportsView({ onSelectCustomer }: ReportsViewProps) {
  const { customers, transactions, customerSummaries, owner, theme, t, showToast } = useNootBook();
  const symbol = owner?.currencySymbol || '₹';
  const today = getTodayIsoDate();

  const [range, setRange] = useState<RangeMode>('monthly');
  const [customFrom, setCustomFrom] = useState(`${today.slice(0, 8)}01`);
  const [customTo, setCustomTo] = useState(today);

  const dateBounds = useMemo(() => {
    if (range === 'daily') return { from: today, to: today, label: formatDisplayDate(today) };
    if (range === 'weekly') {
      const start = new Date();
      start.setDate(start.getDate() - 6);
      const from = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
      return { from, to: today, label: `${formatDisplayDate(from)} – ${formatDisplayDate(today)}` };
    }
    if (range === 'monthly') {
      const from = `${today.slice(0, 8)}01`;
      return { from, to: today, label: `${formatDisplayDate(from)} – ${formatDisplayDate(today)}` };
    }
    return {
      from: customFrom <= customTo ? customFrom : customTo,
      to: customFrom <= customTo ? customTo : customFrom,
      label: `${formatDisplayDate(customFrom)} – ${formatDisplayDate(customTo)}`,
    };
  }, [range, today, customFrom, customTo]);

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const reportData = useMemo(() => {
    const activeTxs = transactions.filter(
      (tx) =>
        !tx.isReversed &&
        tx.type !== TransactionType.REVERSAL &&
        tx.date >= dateBounds.from &&
        tx.date <= dateBounds.to
    );

    let totalCash = 0;
    let totalCredit = 0;
    let totalPayments = 0;
    const byDate = new Map<string, { cash: number; credit: number; payment: number }>();

    for (const tx of activeTxs) {
      const row = byDate.get(tx.date) || { cash: 0, credit: 0, payment: 0 };
      if (isCashEntryType(tx.type)) {
        totalCash = roundMoney(totalCash + tx.amount);
        row.cash = roundMoney(row.cash + tx.amount);
      } else if (isCreditEntryType(tx.type)) {
        totalCredit = roundMoney(totalCredit + tx.amount);
        row.credit = roundMoney(row.credit + tx.amount);
      } else if (isPaymentEntryType(tx.type)) {
        totalPayments = roundMoney(totalPayments + tx.amount);
        row.payment = roundMoney(row.payment + tx.amount);
      }
      byDate.set(tx.date, row);
    }

    const totalOutstanding = customers
      .filter((c) => !c.isArchived)
      .reduce((acc, c) => {
        const due = customerSummaries.get(c.id)?.remainingDue ?? 0;
        return due > 0 ? roundMoney(acc + due) : acc;
      }, 0);

    const chartPoints = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, vals]) => ({ date: d.slice(5), ...vals }));

    const dueCustomers = customers
      .filter((c) => !c.isArchived && (customerSummaries.get(c.id)?.remainingDue ?? 0) > 0)
      .sort(
        (a, b) =>
          (customerSummaries.get(b.id)?.remainingDue ?? 0) -
          (customerSummaries.get(a.id)?.remainingDue ?? 0)
      );

    return {
      activeTxs,
      totalCash,
      totalCredit,
      totalPayments,
      totalOutstanding,
      chartPoints,
      dueCustomers,
    };
  }, [transactions, customers, customerSummaries, dateBounds]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.navReports}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{dateBounds.label}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              exportBusinessReportPdf({
                title: `Report_${range.toUpperCase()}`,
                dateRangeLabel: dateBounds.label,
                ownerName: owner?.displayName || 'NOOT BOOK',
                currencySymbol: symbol,
                totalReceived: reportData.totalPayments,
                totalCharges: reportData.totalCredit,
                totalOutstanding: reportData.totalOutstanding,
                rows: reportData.activeTxs.map((tx) => ({
                  customerName: customerMap.get(tx.customerId)?.name || 'Unknown',
                  phone: customerMap.get(tx.customerId)?.phone || '',
                  date: tx.date,
                  receipt: tx.receiptNumber,
                  type: getTransactionTypeLabel(tx.type),
                  method: getPaymentMethodLabel(tx.paymentMethod),
                  amount: tx.amount,
                })),
              });
              showToast('PDF report downloaded.');
            }}
            className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="h-4 w-4 text-[#F5B82E]" />
            <span>{t.exportPdf}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportBusinessReportExcel({
                title: `Report_${range}`,
                customers,
                transactions: reportData.activeTxs,
              });
              showToast('Excel report downloaded.');
            }}
            className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t.exportExcel}</span>
          </button>
        </div>
      </div>

      {/* Range Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-fit shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {([
            { id: 'daily', label: t.daily },
            { id: 'weekly', label: t.weekly },
            { id: 'monthly', label: t.monthly },
            { id: 'custom', label: t.custom },
          ] as { id: RangeMode; label: string }[]).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRange(item.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                range === item.id
                  ? 'bg-[#0B2B7E] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {range === 'custom' && (
          <div className="flex items-center gap-2 text-xs">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums" />
            <span className="text-slate-400">to</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums" />
          </div>
        )}
      </div>

      {/* 4 Clear Metrics: Cash (separate), Credit, Payments Received, Remaining Due */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="nb-card p-3.5 sm:p-4 border-t-2 border-t-emerald-600">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Cash Entries (Not in due)
          </p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(reportData.totalCash, symbol)}
          </p>
        </div>

        <div className="nb-card p-3.5 sm:p-4 border-t-2 border-t-[#E6A817]">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t.totalCredit}
          </p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-[#F5B82E]">
            {formatCurrency(reportData.totalCredit, symbol)}
          </p>
        </div>

        <div className="nb-card p-3.5 sm:p-4 border-t-2 border-t-[#0B2B7E]">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t.totalReceived}
          </p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#0B2B7E] dark:text-blue-300">
            {formatCurrency(reportData.totalPayments, symbol)}
          </p>
        </div>

        <div className="nb-card p-3.5 sm:p-4 border-t-2 border-t-rose-600">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t.outstandingBalance}
          </p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
            {formatCurrency(reportData.totalOutstanding, symbol)}
          </p>
        </div>
      </div>

      {/* Chart */}
      <div className="nb-card p-4 sm:p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Cash vs Credit vs Payments Trend
        </h2>
        {reportData.chartPoints.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-sm text-slate-500">
            No entries recorded in this period.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportData.chartPoints} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#1E293B' : '#E2E8F0'} />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: theme === 'dark' ? '#94A3B8' : '#64748B', fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: theme === 'dark' ? '#94A3B8' : '#64748B', fontSize: 11 }} />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [formatCurrency(Number(v) || 0, symbol), String(name)]}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
                    borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
                    borderRadius: '12px',
                  }}
                />
                <Bar dataKey="cash" name="Cash" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="credit" name="Credit" fill="#E6A817" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="payment" name="Payments" fill={theme === 'dark' ? '#60A5FA' : '#0B2B7E'} radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Outstanding Due Table */}
      <div className="nb-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Outstanding Due List
          </h2>
        </div>
        {reportData.dueCustomers.length === 0 ? (
          <p className="py-10 px-5 text-center text-sm text-slate-500">
            No customers currently have an unpaid credit balance.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {reportData.dueCustomers.map((c) => {
              const s = customerSummaries.get(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(c.id)}
                    className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold">{c.name}</p>
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        {c.phone} · Credit {formatCurrency(s?.totalCredit ?? 0, symbol)} · Paid {formatCurrency(s?.totalPayments ?? 0, symbol)}
                      </p>
                    </div>
                    <p className="text-sm font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                      {formatCurrency(s?.remainingDue ?? 0, symbol)}
                    </p>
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
