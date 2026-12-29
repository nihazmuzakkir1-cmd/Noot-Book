import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, Landmark, Smartphone, Wallet } from 'lucide-react';
import {
  LedgerTransaction,
  PaymentMethod,
  TransactionType,
} from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import {
  formatCurrency,
  getCurrentTimeHHMM,
  getTodayIsoDate,
  isCashEntryType,
  isCreditEntryType,
} from '../../lib/ledger';
import { generateUuid } from '../../lib/security';
import { Modal } from '../Modal';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  defaultCustomerId?: string;
  defaultType?: TransactionType;
  editingTx?: LedgerTransaction | null;
}

export function TransactionModal({
  open,
  onClose,
  defaultCustomerId,
  defaultType = TransactionType.CASH_ENTRY,
  editingTx,
}: TransactionModalProps) {
  const {
    customers,
    customerSummaries,
    owner,
    t,
    recordTransaction,
    editTransaction,
  } = useNootBook();

  const activeCustomers = customers.filter(
    (c) => !c.isArchived || c.id === defaultCustomerId || c.id === editingTx?.customerId
  );
  const symbol = owner?.currencySymbol || '₹';

  const normalizeSimpleType = (rawType: TransactionType): TransactionType => {
    if (isCashEntryType(rawType)) return TransactionType.CASH_ENTRY;
    if (isCreditEntryType(rawType)) return TransactionType.CREDIT_ENTRY;
    return TransactionType.PAYMENT;
  };

  const [customerId, setCustomerId] = useState('');
  const [type, setType] = useState<TransactionType>(normalizeSimpleType(defaultType));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [amount, setAmount] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [time, setTime] = useState(getCurrentTimeHHMM());
  const [notes, setNotes] = useState('');
  const [editReason, setEditReason] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setIdempotencyKey(generateUuid());
    if (editingTx) {
      setCustomerId(editingTx.customerId);
      setType(normalizeSimpleType(editingTx.type));
      setPaymentMethod(
        editingTx.paymentMethod === PaymentMethod.NONE
          ? PaymentMethod.CASH
          : editingTx.paymentMethod
      );
      setAmount(String(editingTx.amount));
      setReferenceNumber(editingTx.referenceNumber);
      setDate(editingTx.date);
      setTime(editingTx.time);
      setNotes(editingTx.notes);
      setEditReason('');
    } else {
      setCustomerId(defaultCustomerId || activeCustomers[0]?.id || '');
      setType(normalizeSimpleType(defaultType));
      setPaymentMethod(PaymentMethod.CASH);
      setAmount('');
      setReferenceNumber('');
      setDate(getTodayIsoDate());
      setTime(getCurrentTimeHHMM());
      setNotes('');
      setEditReason('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultCustomerId, defaultType, editingTx]);

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const selectedSummary = customerId ? customerSummaries.get(customerId) : undefined;
  const isCash = type === TransactionType.CASH_ENTRY;
  const isCredit = type === TransactionType.CREDIT_ENTRY;
  const isPayment = type === TransactionType.PAYMENT;

  const modalTitle = editingTx
    ? `Edit ${isCash ? t.cashEntry : isCredit ? t.creditEntry : t.receivePayment}`
    : isCash
      ? t.cashEntry
      : isCredit
        ? t.creditEntry
        : t.receivePayment;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!customerId) {
      setError('Please select a customer.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }

    setSaving(true);
    if (editingTx) {
      const res = await editTransaction({
        txId: editingTx.id,
        amount: numAmount,
        paymentMethod: isCredit ? PaymentMethod.NONE : paymentMethod,
        referenceNumber,
        date,
        time,
        notes,
        reason: editReason,
      });
      setSaving(false);
      if (!res.ok) {
        setError(res.error || 'Could not update entry.');
        return;
      }
      onClose();
      return;
    }

    const res = await recordTransaction({
      customerId,
      type,
      amount: numAmount,
      paymentMethod: isCredit ? PaymentMethod.NONE : paymentMethod,
      referenceNumber,
      date,
      time,
      notes,
      idempotencyKey,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Could not save entry.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={modalTitle}
      subtitle={
        editingTx
          ? `Receipt ${editingTx.receiptNumber} · Edit is logged in Audit History.`
          : 'Simple customer accounting — Cash, Credit, or Receive Payment.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Only 3 simple options — no Advance or Adjustments */}
        {!editingTx && (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setType(TransactionType.CASH_ENTRY)}
              className={`h-14 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                isCash
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Banknote className="h-4 w-4" />
              <span>{t.cashEntry}</span>
            </button>

            <button
              type="button"
              onClick={() => setType(TransactionType.CREDIT_ENTRY)}
              className={`h-14 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                isCredit
                  ? 'bg-[#F5B82E] text-[#061746] border-[#E6A817]'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              <span>{t.creditEntry}</span>
            </button>

            <button
              type="button"
              onClick={() => setType(TransactionType.PAYMENT)}
              className={`h-14 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                isPayment
                  ? 'bg-[#0B2B7E] text-white border-[#0B2B7E]'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Wallet className="h-4 w-4" />
              <span>{t.receivePayment}</span>
            </button>
          </div>
        )}

        {/* Clear rule hint banner */}
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border ${
            isCash
              ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : isCredit
                ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900 text-[#0B2B7E] dark:text-blue-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {isCash
              ? t.cashExcludedNote
              : isCredit
                ? 'Adds directly to this customer’s Remaining Due balance.'
                : 'Reduces this customer’s Remaining Due. Partial or full payments allowed.'}
          </span>
        </div>

        {/* Customer Selector */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Customer *
          </label>
          <select
            required
            disabled={Boolean(editingTx)}
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-65 focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          >
            {activeCustomers.length === 0 ? (
              <option value="">No active customers</option>
            ) : (
              activeCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.phone}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Customer Credit Due Preview */}
        {selectedCustomer && selectedSummary && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current {t.remainingDue}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {selectedCustomer.name} · Credit {formatCurrency(selectedSummary.totalCredit, symbol)} · Paid {formatCurrency(selectedSummary.totalPayments, symbol)}
              </p>
            </div>
            <p
              className={`text-xl font-bold font-mono tabular-nums whitespace-nowrap ${
                selectedSummary.remainingDue > 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {formatCurrency(Math.max(0, selectedSummary.remainingDue), symbol)}
            </p>
          </div>
        )}

        {/* Amount */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            {t.amount} ({symbol}) *
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full h-12 px-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
          {isPayment && selectedSummary && selectedSummary.remainingDue > 0 && !editingTx && (
            <button
              type="button"
              onClick={() => setAmount(String(selectedSummary.remainingDue))}
              className="mt-1.5 text-xs font-semibold text-[#0B2B7E] dark:text-[#F5B82E] hover:underline cursor-pointer"
            >
              Fill full due ({formatCurrency(selectedSummary.remainingDue, symbol)})
            </button>
          )}
        </div>

        {/* Simple payment method selector for Receive Payment / Cash Entry */}
        {isPayment && (
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              {t.paymentMethod}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: PaymentMethod.CASH, label: t.cash, icon: Banknote },
                { id: PaymentMethod.UPI, label: t.upi, icon: Smartphone },
                { id: PaymentMethod.BANK, label: t.bank, icon: Landmark },
              ]).map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`h-11 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1749CC] text-white border-[#1749CC]'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
              {t.date} *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
              {t.time} *
            </label>
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E]"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            {t.notes} (Optional)
          </label>
          <textarea
            rows={2}
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Brief note or reference"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E]"
          />
        </div>

        {editingTx && (
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
              Edit Note for Audit History (Optional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              placeholder="e.g. Corrected amount or note"
              className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
        )}

        {error && (
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={saving || activeCustomers.length === 0}
            className={`h-11 px-6 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 ${
              isCash
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : isCredit
                  ? 'bg-[#F5B82E] hover:bg-[#E6A817] text-[#061746]'
                  : 'bg-[#0B2B7E] hover:bg-[#1139A3] text-white'
            }`}
          >
            {saving ? 'Saving...' : editingTx ? 'Save Changes' : t.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
