import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Banknote,
  Bell,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Edit3,
  FileSpreadsheet,
  FileText,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  Undo2,
  Wallet,
} from 'lucide-react';
import {
  Customer,
  LedgerTransaction,
  ReminderStatus,
  ServicePriority,
  ServiceRecordType,
  ServiceStatus,
  TransactionType,
} from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import {
  formatCurrency,
  formatDisplayDate,
  formatDisplayTime,
  getTodayIsoDate,
  isCashEntryType,
  isCreditEntryType,
  isPaymentEntryType,
} from '../../lib/ledger';
import {
  exportCustomerStatementExcel,
  exportCustomerStatementPdf,
  getPaymentMethodLabel,
  getTransactionTypeLabel,
} from '../../lib/exports';
import { Modal } from '../Modal';

type DetailTab = 'cash' | 'credit' | 'payments' | 'service' | 'reminders';

interface CustomerDetailViewProps {
  customerId: string;
  onBack: () => void;
  onEditCustomer: (customer: Customer) => void;
  onAddTransaction: (customerId: string, type: TransactionType) => void;
  onEditTransaction: (tx: LedgerTransaction) => void;
  onSendMessage: (
    customer: Customer,
    msgType: 'STATEMENT' | 'DUE_REMINDER' | 'PAYMENT_RECEIPT',
    lastAmount?: number,
    receipt?: string
  ) => void;
}

export function CustomerDetailView({
  customerId,
  onBack,
  onEditCustomer,
  onAddTransaction,
  onEditTransaction,
  onSendMessage,
}: CustomerDetailViewProps) {
  const {
    customers,
    transactions,
    customerSummaries,
    serviceRecords,
    reminders,
    owner,
    t,
    archiveCustomer,
    restoreCustomer,
    reverseTransaction,
    addServiceRecord,
    updateServiceRecord,
    addReminder,
    updateReminderStatus,
    showToast,
  } = useNootBook();

  const symbol = owner?.currencySymbol || '₹';
  const customer = customers.find((c) => c.id === customerId);

  const [tab, setTab] = useState<DetailTab>('credit');
  const [reverseTarget, setReverseTarget] = useState<LedgerTransaction | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseError, setReverseError] = useState('');

  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [svcType, setSvcType] = useState<ServiceRecordType>(ServiceRecordType.COMPLAINT);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPriority, setSvcPriority] = useState<ServicePriority>(ServicePriority.NORMAL);

  const [remModalOpen, setRemModalOpen] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remNotes, setRemNotes] = useState('');
  const [remDate, setRemDate] = useState(getTodayIsoDate());
  const [remTime, setRemTime] = useState('10:00');

  const customerTxs = useMemo(
    () =>
      transactions
        .filter((tx) => tx.customerId === customerId)
        .sort((a, b) =>
          `${b.date}T${b.time}|${b.createdAt}`.localeCompare(`${a.date}T${a.time}|${a.createdAt}`)
        ),
    [transactions, customerId]
  );

  const cashTxs = useMemo(
    () => customerTxs.filter((tx) => isCashEntryType(tx.type)),
    [customerTxs]
  );
  const creditTxs = useMemo(
    () =>
      customerTxs.filter(
        (tx) => isCreditEntryType(tx.type) || tx.type === TransactionType.REVERSAL
      ),
    [customerTxs]
  );
  const paymentTxs = useMemo(
    () => customerTxs.filter((tx) => isPaymentEntryType(tx.type)),
    [customerTxs]
  );

  const customerServices = useMemo(
    () => serviceRecords.filter((s) => s.customerId === customerId),
    [serviceRecords, customerId]
  );
  const customerReminders = useMemo(
    () => reminders.filter((r) => r.customerId === customerId),
    [reminders, customerId]
  );

  if (!customer) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
        <p className="text-base font-semibold text-slate-900 dark:text-white">
          Customer record not found.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 h-10 px-4 rounded-xl bg-[#0B2B7E] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Customers
        </button>
      </div>
    );
  }

  const summary = customerSummaries.get(customer.id);
  const remainingDue = summary?.remainingDue ?? 0;

  const handleConfirmReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    setReverseError('');
    const res = await reverseTransaction(reverseTarget.id, reverseReason);
    if (!res.ok) {
      setReverseError(res.error || 'Could not reverse entry.');
      return;
    }
    setReverseTarget(null);
    setReverseReason('');
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await addServiceRecord({
      customerId: customer.id,
      type: svcType,
      title: svcTitle,
      description: svcDesc,
      priority: svcPriority,
    });
    if (res.ok) {
      setSvcTitle('');
      setSvcDesc('');
      setServiceModalOpen(false);
    } else {
      showToast(res.error || 'Could not save service record.', 'error');
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await addReminder({
      customerId: customer.id,
      title: remTitle,
      notes: remNotes,
      dueDate: remDate,
      dueTime: remTime,
    });
    if (res.ok) {
      setRemTitle('');
      setRemNotes('');
      setRemModalOpen(false);
    } else {
      showToast(res.error || 'Could not create reminder.', 'error');
    }
  };

  const renderHistoryRows = (list: LedgerTransaction[], category: 'cash' | 'credit' | 'payments') => {
    if (list.length === 0) {
      return (
        <div className="py-12 px-6 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {category === 'cash'
              ? 'No cash entries recorded yet.'
              : category === 'credit'
                ? 'No credit entries recorded yet.'
                : 'No payments received yet.'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {category === 'cash'
              ? 'Cash entries stay permanently in history and never affect Remaining Due.'
              : category === 'credit'
                ? 'Use Credit Entry to record amounts added to this customer’s due.'
                : 'Use Receive Payment to record partial or full payments against credit.'}
          </p>
        </div>
      );
    }

    return (
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {list.map((tx) => (
          <li
            key={tx.id}
            className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2">
                <span
                  className={`text-sm font-semibold ${
                    tx.isReversed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {getTransactionTypeLabel(tx.type)}
                </span>
                {tx.paymentMethod !== 'NONE' && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    · {getPaymentMethodLabel(tx.paymentMethod)}
                  </span>
                )}
                {category === 'cash' && (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    · Paid in cash
                  </span>
                )}
                {tx.isReversed && (
                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    · {t.reversedLabel}
                  </span>
                )}
                {tx.version > 1 && !tx.isReversed && (
                  <span className="text-[11px] text-slate-400">· Edited</span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {formatDisplayDate(tx.date)} {formatDisplayTime(tx.time)} · {tx.receiptNumber}
              </p>
              {tx.notes && (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{tx.notes}</p>
              )}
              {tx.reversalReason && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  Reason: {tx.reversalReason}
                </p>
              )}
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
              <p
                className={`text-base font-bold font-mono tabular-nums ${
                  tx.isReversed
                    ? 'line-through text-slate-400'
                    : category === 'cash'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : category === 'credit'
                        ? 'text-amber-700 dark:text-[#F5B82E]'
                        : 'text-[#0B2B7E] dark:text-blue-300'
                }`}
              >
                {formatCurrency(tx.amount, symbol)}
              </p>

              {!tx.isReversed && tx.type !== TransactionType.REVERSAL && (
                <div className="flex items-center gap-3">
                  {category === 'payments' && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendMessage(customer, 'PAYMENT_RECEIPT', tx.amount, tx.receiptNumber)
                      }
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Receipt
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="text-xs font-semibold text-[#0B2B7E] dark:text-[#F5B82E] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>{t.edit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReverseTarget(tx);
                      setReverseReason('');
                      setReverseError('');
                    }}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Undo2 className="h-3 w-3" />
                    <span>{t.reverse}</span>
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="h-10 px-3 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.navCustomers}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              exportCustomerStatementPdf({
                customer,
                transactions,
                ownerName: owner?.displayName || 'NOOT BOOK',
                currencySymbol: symbol,
              });
              showToast('PDF statement exported.');
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-rose-600" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportCustomerStatementExcel({
                customer,
                transactions,
                ownerName: owner?.displayName || 'NOOT BOOK',
              });
              showToast('Excel ledger exported.');
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => onEditCustomer(customer)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>{t.edit}</span>
          </button>
          {customer.isArchived ? (
            <button
              type="button"
              onClick={() => void restoreCustomer(customer.id)}
              className="h-9 px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.restore}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void archiveCustomer(customer.id)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>{t.archive}</span>
            </button>
          )}
        </div>
      </div>

      {/* Customer Profile + Remaining Due Summary */}
      <section className="nb-card overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="h-12 w-12 rounded-xl bg-[#0B2B7E] text-[#F5B82E] font-bold text-base flex items-center justify-center shrink-0">
              {customer.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                {customer.name}
                {customer.isArchived && (
                  <span className="ml-2 text-xs font-normal text-slate-400">(Archived)</span>
                )}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1 font-mono tabular-nums">
                  <Phone className="h-3.5 w-3.5 text-[#0B2B7E] dark:text-[#F5B82E]" />
                  {customer.phone}
                </span>
                {customer.address && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#0B2B7E] dark:text-[#F5B82E]" />
                    {customer.address}
                  </span>
                )}
              </div>
              {customer.notes && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {customer.notes}
                </p>
              )}
            </div>
          </div>

          <div
            className={`rounded-xl px-4 py-2.5 border shrink-0 ${
              remainingDue > 0
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400'
                : remainingDue < 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
            }`}
          >
            <p className="text-[11px] font-medium">
              {remainingDue > 0
                ? t.remainingDue
                : remainingDue < 0
                  ? t.advanceCreditLabel
                  : t.settledLabel}
            </p>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCurrency(Math.abs(remainingDue), symbol)}
            </p>
          </div>
        </div>

        {/* Simple Summary Strip: Cash (excluded) | Credit | Paid | Remaining Due */}
        <div className="grid grid-cols-2 sm:grid-cols-4 bg-slate-50/70 dark:bg-slate-950/40 divide-x divide-y sm:divide-y-0 divide-slate-100 dark:divide-slate-800">
          <div className="p-3 sm:px-5">
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              Cash Paid (Not in due)
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrency(summary?.totalCash ?? 0, symbol)}
            </p>
          </div>
          <div className="p-3 sm:px-5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.totalCredit}
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-amber-700 dark:text-[#F5B82E]">
              {formatCurrency(summary?.totalCredit ?? 0, symbol)}
            </p>
          </div>
          <div className="p-3 sm:px-5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.totalPaid}
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-[#0B2B7E] dark:text-blue-300">
              {formatCurrency(summary?.totalPayments ?? 0, symbol)}
            </p>
          </div>
          <div className="p-3 sm:px-5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.remainingDue}
            </p>
            <p className={`mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums ${remainingDue > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
              {formatCurrency(Math.max(0, remainingDue), symbol)}
            </p>
          </div>
        </div>

        {/* 3 Clear Accounting Actions + WhatsApp */}
        <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onAddTransaction(customer.id, TransactionType.CASH_ENTRY)}
            className="h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Banknote className="h-4 w-4" />
            <span>{t.cashEntry}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction(customer.id, TransactionType.CREDIT_ENTRY)}
            className="h-10 rounded-lg bg-[#E6A817] hover:bg-[#D99A0F] text-[#061746] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CreditCard className="h-4 w-4" />
            <span>{t.creditEntry}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction(customer.id, TransactionType.PAYMENT)}
            className="h-10 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Wallet className="h-4 w-4 text-[#F5B82E]" />
            <span>{t.receivePayment}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onSendMessage(customer, remainingDue > 0 ? 'DUE_REMINDER' : 'STATEMENT')
            }
            className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="h-4 w-4 text-emerald-600" />
            <span>WhatsApp</span>
          </button>
        </div>
      </section>

      {/* 3 Separate History Tabs + Service & Reminders */}
      <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-x-auto">
        {([
          { id: 'cash', label: `${t.cashHistory} (${cashTxs.length})` },
          { id: 'credit', label: `${t.creditHistory} (${creditTxs.length})` },
          { id: 'payments', label: `${t.paymentHistory} (${paymentTxs.length})` },
          { id: 'service', label: `${t.serviceComplaints} (${customerServices.length})` },
          { id: 'reminders', label: `${t.reminders} (${customerReminders.length})` },
        ] as { id: DetailTab; label: string }[]).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-[#0B2B7E] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* History Content */}
      {(tab === 'cash' || tab === 'credit' || tab === 'payments') && (
        <section className="nb-card overflow-hidden">
          {tab === 'cash' && (
            <div className="px-4 py-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
              {t.cashExcludedNote}
            </div>
          )}
          {renderHistoryRows(
            tab === 'cash' ? cashTxs : tab === 'credit' ? creditTxs : paymentTxs,
            tab
          )}
        </section>
      )}

      {tab === 'service' && (
        <section className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setServiceModalOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardList className="h-4 w-4 text-[#F5B82E]" />
              <span>{t.addServiceRecord}</span>
            </button>
          </div>
          <div className="nb-card divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {customerServices.length === 0 ? (
              <p className="py-10 px-5 text-center text-sm text-slate-500 dark:text-slate-400">
                No complaints or service notes recorded for this customer.
              </p>
            ) : (
              customerServices.map((rec) => (
                <div
                  key={rec.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {rec.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rec.type.replace('_', ' ')} · {rec.priority} · {rec.status.replace('_', ' ')}
                    </p>
                    {rec.description && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {rec.description}
                      </p>
                    )}
                  </div>
                  {rec.status !== ServiceStatus.RESOLVED && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateServiceRecord(rec.id, {
                          status: ServiceStatus.RESOLVED,
                          resolutionNotes: 'Resolved',
                        })
                      }
                      className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer self-start sm:self-center"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Resolve</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {tab === 'reminders' && (
        <section className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setRemModalOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="h-4 w-4 text-[#F5B82E]" />
              <span>{t.addReminder}</span>
            </button>
          </div>
          <div className="nb-card divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {customerReminders.length === 0 ? (
              <p className="py-10 px-5 text-center text-sm text-slate-500 dark:text-slate-400">
                No follow-up reminders scheduled for this customer.
              </p>
            ) : (
              customerReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        rem.status === ReminderStatus.COMPLETED
                          ? 'line-through text-slate-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {rem.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Due: {formatDisplayDate(rem.dueDate)} {formatDisplayTime(rem.dueTime)} ·{' '}
                      {rem.status}
                    </p>
                  </div>
                  {rem.status === ReminderStatus.PENDING && (
                    <button
                      type="button"
                      onClick={() => void updateReminderStatus(rem.id, ReminderStatus.COMPLETED)}
                      className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer self-start sm:self-center"
                    >
                      Complete
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* Reversal Modal */}
      <Modal
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title={`Reverse ${reverseTarget?.receiptNumber || ''}`}
        subtitle="Preserves immutable history with a linked reversal entry."
      >
        <form onSubmit={handleConfirmReverse} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Original amount:{' '}
            <strong className="font-mono tabular-nums">
              {reverseTarget ? formatCurrency(reverseTarget.amount, symbol) : ''}
            </strong>
          </p>
          <div>
            <label className="block text-sm font-medium mb-1">Reason for Reversal *</label>
            <textarea
              rows={2}
              required
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          {reverseError && <p className="text-sm text-rose-600">{reverseError}</p>}
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setReverseTarget(null)}
              className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-rose-600 text-white text-sm font-semibold cursor-pointer"
            >
              Confirm Reversal
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Service Modal */}
      <Modal
        open={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        title={t.addServiceRecord}
        subtitle={`Customer: ${customer.name}`}
      >
        <form onSubmit={handleCreateService} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={svcType}
              onChange={(e) => setSvcType(e.target.value as ServiceRecordType)}
              className="h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            >
              <option value={ServiceRecordType.COMPLAINT}>Complaint</option>
              <option value={ServiceRecordType.SERVICE_NOTE}>Service Note</option>
              <option value={ServiceRecordType.FOLLOW_UP}>Follow-up</option>
            </select>
            <select
              value={svcPriority}
              onChange={(e) => setSvcPriority(e.target.value as ServicePriority)}
              className="h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            >
              <option value={ServicePriority.LOW}>Low</option>
              <option value={ServicePriority.NORMAL}>Normal</option>
              <option value={ServicePriority.HIGH}>High</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={svcTitle}
            onChange={(e) => setSvcTitle(e.target.value)}
            placeholder="Title *"
            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
          />
          <textarea
            rows={3}
            value={svcDesc}
            onChange={(e) => setSvcDesc(e.target.value)}
            placeholder="Details"
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setServiceModalOpen(false)}
              className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-[#0B2B7E] text-white text-sm font-semibold cursor-pointer"
            >
              {t.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Reminder Modal */}
      <Modal
        open={remModalOpen}
        onClose={() => setRemModalOpen(false)}
        title={t.addReminder}
        subtitle={`Customer: ${customer.name}`}
      >
        <form onSubmit={handleCreateReminder} className="space-y-4">
          <input
            type="text"
            required
            value={remTitle}
            onChange={(e) => setRemTitle(e.target.value)}
            placeholder="Reminder title *"
            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              required
              value={remDate}
              onChange={(e) => setRemDate(e.target.value)}
              className="h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums"
            />
            <input
              type="time"
              value={remTime}
              onChange={(e) => setRemTime(e.target.value)}
              className="h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums"
            />
          </div>
          <textarea
            rows={2}
            value={remNotes}
            onChange={(e) => setRemNotes(e.target.value)}
            placeholder="Notes"
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRemModalOpen(false)}
              className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-[#0B2B7E] text-white text-sm font-semibold cursor-pointer"
            >
              {t.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
