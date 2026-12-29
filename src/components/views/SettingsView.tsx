import React, { useRef, useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  Store,
  Sun,
  Upload,
} from 'lucide-react';
import { LanguageCode, NootBookBackupPayload } from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import { validateBackupJson } from '../../lib/storage';
import { exportBusinessReportExcel } from '../../lib/exports';
import { Modal } from '../Modal';

interface SettingsViewProps {
  onLogout?: () => void;
}

export function SettingsView({ onLogout }: SettingsViewProps) {
  const {
    owner,
    language,
    setLanguage,
    theme,
    toggleTheme,
    t,
    customers,
    transactions,
    isCloudUser,
    cloudConnected,
    unmigratedLocalCount,
    updateOwnerSettings,
    changePassword,
    migrateLocalRecordsToCloud,
    setPinLock,
    lockApp,
    logout,
    exportBackupJson,
    restoreFromBackup,
    showToast,
  } = useNootBook();

  const fileRef = useRef<HTMLInputElement | null>(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [editShopName, setEditShopName] = useState(owner?.shopName || owner?.businessSubtitle || '');
  const [editOwnerName, setEditOwnerName] = useState(owner?.displayName || '');
  const [editPhone, setEditPhone] = useState(owner?.phone || '');
  const [editAddress, setEditAddress] = useState(owner?.shopAddress || '');
  const [editSenderId, setEditSenderId] = useState(owner?.smsSenderId || '');

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');

  const [pendingBackup, setPendingBackup] = useState<NootBookBackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const currentShopName = owner?.shopName || owner?.businessSubtitle || 'NOOT BOOK';

  const openProfileEditor = () => {
    setEditShopName(owner?.shopName || owner?.businessSubtitle || '');
    setEditOwnerName(owner?.displayName || '');
    setEditPhone(owner?.phone || '');
    setEditAddress(owner?.shopAddress || '');
    setEditSenderId(owner?.smsSenderId || '');
    setProfileOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOwnerName.trim() || !editShopName.trim()) {
      showToast('Shop Name and Owner Name are required.', 'error');
      return;
    }
    const cleanSenderId = editSenderId.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 11);
    await updateOwnerSettings({
      shopName: editShopName.trim(),
      businessSubtitle: editShopName.trim(),
      displayName: editOwnerName.trim(),
      phone: editPhone.trim(),
      shopAddress: editAddress.trim(),
      smsSenderId: cleanSenderId,
    });
    setProfileOpen(false);
    showToast('Shop profile saved.');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (!/^\d{4}$/.test(newPin)) {
      setPinError('PIN must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('PIN entries do not match.');
      return;
    }
    const res = await setPinLock(newPin);
    if (!res.ok) {
      setPinError(res.error || 'Could not save PIN.');
      return;
    }
    setNewPin('');
    setConfirmPin('');
    setPinModalOpen(false);
  };

  const handleBackupFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const check = validateBackupJson(String(reader.result || ''));
      if (!check.valid || !check.payload) {
        showToast(check.error || 'Invalid backup file.', 'error');
        return;
      }
      setPendingBackup(check.payload);
      setRestoreMode('merge');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    await restoreFromBackup(pendingBackup, restoreMode);
    setPendingBackup(null);
  };

  const handleConfirmLogout = () => {
    setLogoutModalOpen(false);
    logout();
    onLogout?.();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPw.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwSaving(true);
    const res = await changePassword(currentPw, newPw);
    setPwSaving(false);
    if (!res.ok) {
      setPwError(res.error || 'Could not update password.');
      return;
    }
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setPwModalOpen(false);
  };

  const handleMigrateLocal = async () => {
    setMigrating(true);
    const res = await migrateLocalRecordsToCloud();
    setMigrating(false);
    if (!res.ok) {
      showToast(res.error || 'Could not sync local records.', 'error');
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t.navSettings}
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Shop profile, SMS signature, security lock &amp; offline backups
        </p>
      </div>

      {/* Shop Profile Card */}
      <section className="nb-card border-b-2 border-b-[#E6A817] overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="h-11 w-11 rounded-xl bg-[#0B2B7E] text-[#F5B82E] font-bold flex items-center justify-center shrink-0">
              <Store className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {currentShopName}
                </p>
                {owner?.username && (
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    @{owner.username}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Owner: <strong className="font-semibold">{owner?.displayName || '—'}</strong>
                {owner?.phone ? ` · ${owner.phone}` : ''}
              </p>
              {owner?.shopAddress ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Address: {owner.shopAddress}
                </p>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Add your shop address using Edit Profile
                </p>
              )}
              {owner?.smsSenderId && (
                <p className="text-[11px] font-mono text-[#0B2B7E] dark:text-[#F5B82E]">
                  SMS Sender ID (Gateway): {owner.smsSenderId}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={openProfileEditor}
            className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Edit Profile
          </button>
        </div>
        <div className="px-4 sm:px-5 py-2.5 bg-slate-50/80 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          Your saved Shop Name (<strong className="text-slate-700 dark:text-slate-200">{currentShopName}</strong>) is automatically included in every customer SMS and WhatsApp message.
        </div>
      </section>

      {/* Preferences Group */}
      <section className="nb-card divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {/* Language */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-[#0B2B7E] dark:text-[#F5B82E]">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.language}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">English · অসমীয়া · हिन्दी</p>
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
            {([
              { code: 'en', label: 'English' },
              { code: 'as', label: 'অসমীয়া' },
              { code: 'hi', label: 'हिन्दी' },
            ] as { code: LanguageCode; label: string }[]).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLanguage(item.code)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  language === item.code ? 'bg-[#0B2B7E] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Light / Dark Mode */}
        <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-[#F5B82E]">
              {theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.appearance}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current: {theme === 'dark' ? t.darkMode : t.lightMode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] dark:bg-[#F5B82E] text-white dark:text-[#061746] text-xs font-semibold cursor-pointer"
          >
            Switch to {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>

        {/* App PIN Lock */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.appLock}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {owner?.pinEnabled ? '4-digit quick-lock PIN enabled' : 'Optional extra screen lock'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {owner?.pinEnabled && (
              <>
                <button
                  type="button"
                  onClick={lockApp}
                  className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {t.lockNow}
                </button>
                <button
                  type="button"
                  onClick={() => void setPinLock(null)}
                  className="h-9 px-3 rounded-lg border border-rose-300 text-rose-600 text-xs font-semibold cursor-pointer"
                >
                  Disable
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setNewPin('');
                setConfirmPin('');
                setPinError('');
                setPinModalOpen(true);
              }}
              className="h-9 px-3.5 rounded-lg bg-[#0B2B7E] text-white text-xs font-semibold cursor-pointer"
            >
              {owner?.pinEnabled ? 'Change PIN' : 'Set PIN'}
            </button>
          </div>
        </div>

        {/* Change Account Password (cloud accounts) */}
        {isCloudUser && (
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-[#0B2B7E] dark:text-[#F5B82E]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Account Password</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Update the password used on all your devices
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCurrentPw('');
                setNewPw('');
                setConfirmPw('');
                setPwError('');
                setPwModalOpen(true);
              }}
              className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer shrink-0"
            >
              Change Password
            </button>
          </div>
        )}
      </section>

      {/* Backup & Restore */}
      <section className="nb-card overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.backupRestore}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Save or restore your account records ({customers.length} customers, {transactions.length} transactions)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportBackupJson}
              className="h-9 px-3 rounded-lg bg-[#0B2B7E] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>JSON Backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Restore</span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportBusinessReportExcel({
                  title: 'Full_Ledger_Export',
                  customers,
                  transactions,
                });
                showToast('Full Excel export downloaded.');
              }}
              className="h-9 px-3 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleBackupFilePick}
            />
          </div>
        </div>
        <div className="px-4 sm:px-5 py-2.5 bg-slate-50/80 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-start gap-2">
            {isCloudUser ? (
              <Cloud className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${cloudConnected ? 'text-emerald-600' : 'text-amber-600'}`} />
            ) : (
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#0B2B7E] dark:text-[#F5B82E]" />
            )}
            <span>
              {isCloudUser
                ? cloudConnected
                  ? 'Cloud Sync active. Your Customers, Payments, Dues, Service Notes, and Reports sync automatically across any mobile phone you log in to.'
                  : 'Cloud account signed in. Offline cache is active — changes will sync automatically when connected to the internet.'
                : 'This account is stored locally on this device. Use JSON Backup & Restore to transfer data, or create a cloud account to sync across multiple phones.'}
            </span>
          </div>
          {isCloudUser && unmigratedLocalCount > 0 && (
            <button
              type="button"
              disabled={migrating}
              onClick={() => void handleMigrateLocal()}
              className="h-7 px-2.5 rounded-md bg-[#0B2B7E] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {migrating ? 'Syncing...' : `Sync ${unmigratedLocalCount} local record(s)`}
            </button>
          )}
        </div>
      </section>

      {/* Logout Button */}
      <section className="pt-1">
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          className="w-full h-11 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/70 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <LogOut className="h-4 w-4" />
          <span>{t.logout}</span>
        </button>
      </section>

      <footer className="pt-1 pb-6 text-center text-xs text-slate-500 dark:text-slate-400">
        NOOT BOOK · Smart · Simple · Secure · {isCloudUser ? 'Cloud Sync + Offline Ready' : 'Local Offline Storage'}
      </footer>

      {/* Shop Profile Modal */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Edit Shop Profile"
        subtitle="Your Shop Name appears automatically on every customer SMS and WhatsApp update."
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Shop Name *</label>
            <input
              type="text"
              required
              value={editShopName}
              onChange={(e) => setEditShopName(e.target.value)}
              placeholder="Enter your shop name"
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Owner Name *</label>
            <input
              type="text"
              required
              value={editOwnerName}
              onChange={(e) => setEditOwnerName(e.target.value)}
              placeholder="Full owner name"
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mobile Number</label>
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="10-digit mobile number"
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Shop Address</label>
            <textarea
              rows={2}
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              placeholder="Street, town, city, PIN"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Registered SMS Sender ID (Optional)
            </label>
            <input
              type="text"
              maxLength={11}
              value={editSenderId}
              onChange={(e) => setEditSenderId(e.target.value.toUpperCase())}
              placeholder="e.g. MYSHOP (when gateway configured)"
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono uppercase"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Saved for approved SMS gateway integration when configured. Offline SMS uses manual preview only.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setProfileOpen(false)} className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
              {t.cancel}
            </button>
            <button type="submit" className="h-9 px-5 rounded-lg bg-[#0B2B7E] text-white text-xs font-semibold cursor-pointer">
              Save Profile
            </button>
          </div>
        </form>
      </Modal>

      {/* PIN Modal */}
      <Modal open={pinModalOpen} onClose={() => setPinModalOpen(false)} title="Configure 4-Digit App PIN">
        <form onSubmit={handleSavePin} className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored as a salted SHA-256 hash on this device. Plaintext PIN digits are never saved.
          </p>
          <div>
            <label className="block text-xs font-medium mb-1">New 4-digit PIN *</label>
            <input type="password" inputMode="numeric" maxLength={4} required value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-mono text-lg tracking-[0.4em]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Confirm 4-digit PIN *</label>
            <input type="password" inputMode="numeric" maxLength={4} required value={confirmPin} onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))} className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-mono text-lg tracking-[0.4em]" />
          </div>
          {pinError && <p className="text-xs font-medium text-rose-600">{pinError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPinModalOpen(false)} className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">{t.cancel}</button>
            <button type="submit" className="h-10 px-5 rounded-xl bg-[#0B2B7E] text-white text-sm font-semibold cursor-pointer">Save PIN</button>
          </div>
        </form>
      </Modal>

      {/* Restore Confirmation Modal */}
      <Modal
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        title="Restore Backup Data"
        subtitle={pendingBackup ? `Exported: ${pendingBackup.exportedAt.slice(0, 10)}` : ''}
      >
        {pendingBackup && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Found <strong className="font-mono">{pendingBackup.customers.length}</strong> customers,{' '}
              <strong className="font-mono">{pendingBackup.transactions.length}</strong> transactions, and{' '}
              <strong className="font-mono">{pendingBackup.service_records.length}</strong> service records. Records will be attached strictly to your signed-in account.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRestoreMode('merge')}
                className={`p-3 rounded-xl border text-left cursor-pointer ${
                  restoreMode === 'merge' ? 'border-[#0B2B7E] bg-blue-50 dark:bg-blue-950/40' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <p className="text-sm font-semibold">Safe Merge</p>
                <p className="text-xs text-slate-500">Keep newer version per UUID</p>
              </button>
              <button
                type="button"
                onClick={() => setRestoreMode('replace')}
                className={`p-3 rounded-xl border text-left cursor-pointer ${
                  restoreMode === 'replace' ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <p className="text-sm font-semibold">Replace My Data</p>
                <p className="text-xs text-slate-500">Only replaces this account</p>
              </button>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPendingBackup(null)} className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">{t.cancel}</button>
              <button type="button" onClick={() => void handleConfirmRestore()} className="h-10 px-5 rounded-xl bg-[#0B2B7E] text-white text-sm font-semibold cursor-pointer">Restore Backup</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title={t.logout}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {t.logoutConfirmMessage}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.logoutDataSafeNote}
          </p>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setLogoutModalOpen(false)}
              className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmLogout}
              className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.logout}</span>
            </button>
          </div>
        </div>
      </Modal>
      {/* Change Password Modal */}
      <Modal
        open={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        title="Change Account Password"
        subtitle="Your new password works on every mobile phone you log in from."
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleChangePassword} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Current Password *</label>
            <input
              type="password"
              required
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">New Password *</label>
            <input
              type="password"
              required
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Confirm New Password *</label>
            <input
              type="password"
              required
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          {pwError && <p className="text-xs font-medium text-rose-600">{pwError}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPwModalOpen(false)}
              className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={pwSaving}
              className="h-9 px-4 rounded-lg bg-[#0B2B7E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {pwSaving ? 'Saving...' : 'Update Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
