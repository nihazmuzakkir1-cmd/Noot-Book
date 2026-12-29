import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, ClipboardList, Plus } from 'lucide-react';
import {
  ReminderStatus,
  ServicePriority,
  ServiceRecordType,
  ServiceStatus,
} from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import { formatDisplayDate, formatDisplayTime, getTodayIsoDate } from '../../lib/ledger';
import { Modal } from '../Modal';

interface ServiceViewProps {
  onSelectCustomer: (customerId: string) => void;
}

export function ServiceView({ onSelectCustomer }: ServiceViewProps) {
  const {
    customers,
    serviceRecords,
    reminders,
    owner,
    t,
    addServiceRecord,
    updateServiceRecord,
    addReminder,
    updateReminderStatus,
    updateOwnerSettings,
    showToast,
  } = useNootBook();

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const [subTab, setSubTab] = useState<'service' | 'reminders'>('service');

  const [svcOpen, setSvcOpen] = useState(false);
  const [svcCustomerId, setSvcCustomerId] = useState('');
  const [svcType, setSvcType] = useState<ServiceRecordType>(ServiceRecordType.COMPLAINT);
  const [svcPriority, setSvcPriority] = useState<ServicePriority>(ServicePriority.NORMAL);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcDesc, setSvcDesc] = useState('');

  const [remOpen, setRemOpen] = useState(false);
  const [remCustomerId, setRemCustomerId] = useState('');
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState(getTodayIsoDate());
  const [remTime, setRemTime] = useState('10:00');
  const [remNotes, setRemNotes] = useState('');

  const activeCustomers = customers.filter((c) => !c.isArchived);

  const openSvcModal = () => {
    setSvcCustomerId(activeCustomers[0]?.id || '');
    setSvcTitle('');
    setSvcDesc('');
    setSvcOpen(true);
  };

  const openRemModal = () => {
    setRemCustomerId(activeCustomers[0]?.id || '');
    setRemTitle('');
    setRemNotes('');
    setRemDate(getTodayIsoDate());
    setRemOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcCustomerId) {
      showToast('Add a customer first.', 'error');
      return;
    }
    const res = await addServiceRecord({
      customerId: svcCustomerId,
      type: svcType,
      title: svcTitle,
      description: svcDesc,
      priority: svcPriority,
    });
    if (res.ok) setSvcOpen(false);
  };

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remCustomerId) {
      showToast('Add a customer first.', 'error');
      return;
    }
    const res = await addReminder({
      customerId: remCustomerId,
      title: remTitle,
      notes: remNotes,
      dueDate: remDate,
      dueTime: remTime,
    });
    if (res.ok) setRemOpen(false);
  };

  const requestAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are unavailable in this context. In-app reminders remain active.', 'info');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        await updateOwnerSettings({ notificationsEnabled: true });
        showToast('Due reminder alerts enabled.');
      } else {
        showToast('Notification permission denied. In-app reminders stay visible.', 'info');
      }
    } catch {
      showToast('Could not enable system notifications.', 'info');
    }
  };

  const sortedReminders = useMemo(
    () => [...reminders].sort((a, b) => `${a.dueDate}T${a.dueTime}`.localeCompare(`${b.dueDate}T${b.dueTime}`)),
    [reminders]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.navService} &amp; {t.reminders}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track complaints, service notes, and scheduled follow-ups
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!owner?.notificationsEnabled && (
            <button
              type="button"
              onClick={() => void requestAlerts()}
              className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <Bell className="h-4 w-4 text-[#E6A817]" />
              <span>Enable Alerts</span>
            </button>
          )}
          <button
            type="button"
            onClick={subTab === 'service' ? openSvcModal : openRemModal}
            disabled={activeCustomers.length === 0}
            className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#F5B82E]" />
            <span>{subTab === 'service' ? t.addServiceRecord : t.addReminder}</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <button
          type="button"
          onClick={() => setSubTab('service')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
            subTab === 'service'
              ? 'bg-[#0B2B7E] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          {t.serviceComplaints} ({serviceRecords.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('reminders')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
            subTab === 'reminders'
              ? 'bg-[#0B2B7E] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          {t.reminders} ({reminders.filter((r) => r.status === ReminderStatus.PENDING).length} pending)
        </button>
      </div>

      {subTab === 'service' ? (
        <div className="nb-card divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {serviceRecords.length === 0 ? (
            <div className="py-14 px-6 text-center flex flex-col items-center">
              <ClipboardList className="h-10 w-10 text-slate-300 dark:text-slate-600 mb-3" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No service records or complaints yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Log customer complaints, service requests, and resolution notes here.
              </p>
            </div>
          ) : (
            serviceRecords.map((rec) => {
              const cust = customerMap.get(rec.customerId);
              return (
                <div key={rec.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {rec.title}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · {rec.type.replace('_', ' ')} · {rec.priority} · {rec.status.replace('_', ' ')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => cust && onSelectCustomer(cust.id)}
                      className="mt-0.5 text-xs font-medium text-[#0B2B7E] dark:text-[#F5B82E] hover:underline cursor-pointer"
                    >
                      {cust?.name || 'Customer'} ({cust?.phone || ''})
                    </button>
                    {rec.description && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{rec.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {rec.status === ServiceStatus.OPEN && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateServiceRecord(rec.id, {
                            status: ServiceStatus.IN_PROGRESS,
                            resolutionNotes: rec.resolutionNotes,
                          })
                        }
                        className="h-8 px-3 rounded-lg border border-[#0B2B7E] text-[#0B2B7E] dark:border-[#F5B82E] dark:text-[#F5B82E] text-xs font-semibold cursor-pointer"
                      >
                        In Progress
                      </button>
                    )}
                    {rec.status !== ServiceStatus.RESOLVED && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateServiceRecord(rec.id, {
                            status: ServiceStatus.RESOLVED,
                            resolutionNotes: 'Resolved',
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Resolve</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="nb-card divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {sortedReminders.length === 0 ? (
            <div className="py-14 px-6 text-center flex flex-col items-center">
              <Bell className="h-10 w-10 text-slate-300 dark:text-slate-600 mb-3" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No follow-up reminders scheduled
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create due payment callbacks or service follow-ups for any customer.
              </p>
            </div>
          ) : (
            sortedReminders.map((rem) => {
              const cust = customerMap.get(rem.customerId);
              return (
                <div key={rem.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className={`text-sm font-semibold ${rem.status !== ReminderStatus.PENDING ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                      {rem.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {formatDisplayDate(rem.dueDate)} {formatDisplayTime(rem.dueTime)} · {rem.status}
                    </p>
                    <button
                      type="button"
                      onClick={() => cust && onSelectCustomer(cust.id)}
                      className="mt-0.5 text-xs font-medium text-[#0B2B7E] dark:text-[#F5B82E] hover:underline cursor-pointer"
                    >
                      {cust?.name || 'Customer'}
                    </button>
                  </div>
                  {rem.status === ReminderStatus.PENDING && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void updateReminderStatus(rem.id, ReminderStatus.DISMISSED)}
                        className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateReminderStatus(rem.id, ReminderStatus.COMPLETED)}
                        className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Complete
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Service Modal */}
      <Modal open={svcOpen} onClose={() => setSvcOpen(false)} title={t.addServiceRecord}>
        <form onSubmit={handleSaveService} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Customer *</label>
            <select
              value={svcCustomerId}
              onChange={(e) => setSvcCustomerId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            >
              {activeCustomers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Type</label>
              <select
                value={svcType}
                onChange={(e) => setSvcType(e.target.value as ServiceRecordType)}
                className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              >
                <option value={ServiceRecordType.COMPLAINT}>Complaint</option>
                <option value={ServiceRecordType.SERVICE_NOTE}>Service Note</option>
                <option value={ServiceRecordType.FOLLOW_UP}>Follow-up</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={svcPriority}
                onChange={(e) => setSvcPriority(e.target.value as ServicePriority)}
                className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              >
                <option value={ServicePriority.LOW}>Low</option>
                <option value={ServicePriority.NORMAL}>Normal</option>
                <option value={ServicePriority.HIGH}>High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Title *</label>
            <input
              type="text"
              required
              value={svcTitle}
              onChange={(e) => setSvcTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={3}
              value={svcDesc}
              onChange={(e) => setSvcDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSvcOpen(false)} className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">{t.cancel}</button>
            <button type="submit" className="h-10 px-5 rounded-xl bg-[#0B2B7E] text-white text-sm font-semibold cursor-pointer">{t.save}</button>
          </div>
        </form>
      </Modal>

      {/* Reminder Modal */}
      <Modal open={remOpen} onClose={() => setRemOpen(false)} title={t.addReminder}>
        <form onSubmit={handleSaveReminder} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Customer *</label>
            <select
              value={remCustomerId}
              onChange={(e) => setRemCustomerId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            >
              {activeCustomers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reminder Title *</label>
            <input
              type="text"
              required
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="e.g. Call regarding pending balance"
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Due Date *</label>
              <input type="date" required value={remDate} onChange={(e) => setRemDate(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Time</label>
              <input type="time" value={remTime} onChange={(e) => setRemTime(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <textarea rows={2} value={remNotes} onChange={(e) => setRemNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRemOpen(false)} className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">{t.cancel}</button>
            <button type="submit" className="h-10 px-5 rounded-xl bg-[#0B2B7E] text-white text-sm font-semibold cursor-pointer">{t.save}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
