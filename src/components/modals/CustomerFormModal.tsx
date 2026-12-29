import React, { useEffect, useState } from 'react';
import { Customer } from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import { Modal } from '../Modal';

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  editingCustomer?: Customer | null;
  onSaved?: (customer: Customer) => void;
}

export function CustomerFormModal({
  open,
  onClose,
  editingCustomer,
  onSaved,
}: CustomerFormModalProps) {
  const { addCustomer, updateCustomer, owner, t } = useNootBook();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingCustomer) {
      setName(editingCustomer.name);
      setPhone(editingCustomer.phone);
      setAddress(editingCustomer.address);
      setNotes(editingCustomer.notes);
    } else {
      setName('');
      setPhone('');
      setAddress('');
      setNotes('');
    }
  }, [open, editingCustomer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const res = editingCustomer
      ? await updateCustomer(editingCustomer.id, {
          name,
          phone,
          address,
          notes,
          // Preserve any legacy opening balance automatically without overwriting it
          openingBalance: editingCustomer.openingBalance,
        })
      : await addCustomer({
          name,
          phone,
          address,
          notes,
          openingBalance: 0,
        });
    setSaving(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Could not save customer.');
      return;
    }
    onSaved?.(res.data);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingCustomer ? 'Edit Customer' : t.addCustomer}
      subtitle="Every customer has separate Cash, Credit, and Payment histories."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Customer Name *
          </label>
          <input
            type="text"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Mobile Number *
          </label>
          <input
            type="tel"
            required
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit phone number"
            className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Address / Location
          </label>
          <input
            type="text"
            maxLength={200}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="City, area, or landmark"
            className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            {t.notes}
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional customer note"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
        </div>

        {editingCustomer && editingCustomer.openingBalance !== 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Existing legacy opening balance ({owner?.currencySymbol || '₹'}
            {editingCustomer.openingBalance}) is preserved safely.
          </p>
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
            disabled={saving}
            className="h-11 px-6 rounded-xl bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : t.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
