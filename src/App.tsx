/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  ClipboardList,
  Home,
  Lock,
  Moon,
  ReceiptText,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { NootBookProvider, useNootBook } from './context/NootBookContext';
import {
  AppRoute,
  Customer,
  LedgerTransaction,
  MessageLog,
  TransactionType,
} from './types/nootbook';
import { BrandMark } from './components/BrandMark';
import { AuthScreen } from './components/AuthScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { DashboardView } from './components/views/DashboardView';
import { CustomersView } from './components/views/CustomersView';
import { DueListView } from './components/views/DueListView';
import { CustomerDetailView } from './components/views/CustomerDetailView';
import { PaymentsView } from './components/views/PaymentsView';
import { ServiceView } from './components/views/ServiceView';
import { ReportsView } from './components/views/ReportsView';
import { SettingsView } from './components/views/SettingsView';
import { CustomerFormModal } from './components/modals/CustomerFormModal';
import { TransactionModal } from './components/modals/TransactionModal';
import { SendMessageModal } from './components/modals/SendMessageModal';
import {
  configureNativeStatusBar,
  exitNativeApp,
  hideNativeSplashScreen,
  registerAndroidBackButton,
} from './lib/capacitor';

function NootBookShell() {
  const {
    ready,
    owner,
    isLocked,
    isLoggedOut,
    theme,
    toggleTheme,
    lockApp,
    t,
    toast,
    clearToast,
  } = useNootBook();

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultCustomerId, setTxDefaultCustomerId] = useState<string | undefined>(undefined);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>(TransactionType.CASH_ENTRY);
  const [editingTx, setEditingTx] = useState<LedgerTransaction | null>(null);

  const [msgModalOpen, setMsgModalOpen] = useState(false);
  const [msgCustomer, setMsgCustomer] = useState<Customer | null>(null);
  const [msgType, setMsgType] = useState<MessageLog['messageType']>('DUE_REMINDER');
  const [msgLastAmount, setMsgLastAmount] = useState<number | undefined>(undefined);
  const [msgReceipt, setMsgReceipt] = useState<string | undefined>(undefined);

  // Keep latest navigation/modal state in a ref for the Android hardware back button listener
  const backStateRef = useRef({
    owner,
    isLoggedOut,
    isLocked,
    route,
    customerModalOpen,
    txModalOpen,
    msgModalOpen,
  });
  backStateRef.current = {
    owner,
    isLoggedOut,
    isLocked,
    route,
    customerModalOpen,
    txModalOpen,
    msgModalOpen,
  };

  // Configure Android status bar on mount
  useEffect(() => {
    void configureNativeStatusBar();
  }, []);

  // Hide native splash screen once local data is loaded and UI is ready
  useEffect(() => {
    if (ready) {
      void hideNativeSplashScreen();
    }
  }, [ready]);

  // Handle Android hardware / gesture back button safely
  useEffect(() => {
    return registerAndroidBackButton(() => {
      const s = backStateRef.current;
      if (s.customerModalOpen) {
        setCustomerModalOpen(false);
        return;
      }
      if (s.txModalOpen) {
        setTxModalOpen(false);
        return;
      }
      if (s.msgModalOpen) {
        setMsgModalOpen(false);
        return;
      }
      if (!s.owner || s.isLoggedOut || s.isLocked) {
        void exitNativeApp();
        return;
      }
      if (s.route === 'customer_detail') {
        setRoute('customers');
        return;
      }
      if (s.route !== 'dashboard') {
        setRoute('dashboard');
        return;
      }
      void exitNativeApp();
    });
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen w-full bg-[#F7F9FC] dark:bg-slate-950 flex flex-col items-center justify-center gap-3">
        <BrandMark size={56} />
        <p className="text-lg font-bold tracking-tight text-[#0B2B7E] dark:text-white">
          NOOT <span className="text-[#D99A0F] dark:text-[#F5B82E]">BOOK</span>
        </p>
      </div>
    );
  }

  if (!owner || isLoggedOut) {
    return <AuthScreen />;
  }

  if (isLocked) {
    return <PinLockScreen />;
  }

  const navigate = (next: AppRoute, customerId?: string) => {
    setRoute(next);
    if (customerId) {
      setSelectedCustomerId(customerId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAddCustomer = () => {
    setEditingCustomer(null);
    setCustomerModalOpen(true);
  };

  const openEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer);
    setCustomerModalOpen(true);
  };

  const openAddTransaction = (type: TransactionType, customerId?: string) => {
    setEditingTx(null);
    setTxDefaultType(type);
    setTxDefaultCustomerId(customerId);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: LedgerTransaction) => {
    setEditingTx(tx);
    setTxDefaultCustomerId(tx.customerId);
    setTxDefaultType(tx.type);
    setTxModalOpen(true);
  };

  const openSendMessage = (
    customer: Customer | null = null,
    type: MessageLog['messageType'] = 'DUE_REMINDER',
    lastAmount?: number,
    receipt?: string
  ) => {
    setMsgCustomer(customer);
    setMsgType(type);
    setMsgLastAmount(lastAmount);
    setMsgReceipt(receipt);
    setMsgModalOpen(true);
  };

  const navItems: { id: AppRoute; label: string; icon: typeof Home }[] = [
    { id: 'dashboard', label: t.navHome, icon: Home },
    { id: 'customers', label: t.navCustomers, icon: Users },
    { id: 'due_list', label: t.navDueList, icon: AlertCircle },
    { id: 'payments', label: t.navPayments, icon: ReceiptText },
    { id: 'service', label: t.navService, icon: ClipboardList },
    { id: 'reports', label: t.navReports, icon: BarChart3 },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  // Exact 5 Bottom Navigation tabs requested
  const mobileTabs: { id: AppRoute; label: string; icon: typeof Home }[] = [
    { id: 'dashboard', label: t.navHome, icon: Home },
    { id: 'customers', label: t.navCustomers, icon: Users },
    { id: 'due_list', label: t.navDueList, icon: AlertCircle },
    { id: 'reports', label: t.navReports, icon: BarChart3 },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const isNavActive = (id: AppRoute) => {
    if (route === 'customer_detail' && id === 'customers') return true;
    return route === id;
  };

  return (
    <div className="min-h-screen w-full bg-[#F7F9FC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar — Clean White Classic Style */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-14 px-5 flex items-center gap-2.5 bg-[#0B2B7E] border-b-2 border-[#E6A817]">
          <BrandMark size={30} />
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
            NOOT <span className="text-[#F5B82E]">BOOK</span>
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full h-10 px-3 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#0B2B7E] text-white font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0B2B7E] dark:hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#F5B82E]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2.5 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-[#E6A817]" /> : <Moon className="h-3.5 w-3.5 text-[#0B2B7E]" />}
            <span>{theme === 'dark' ? t.lightMode : t.darkMode}</span>
          </button>
          {owner.pinEnabled && (
            <button
              type="button"
              onClick={lockApp}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2.5 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-slate-500" />
              <span>{t.lockNow}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Classic Solid Royal Blue Header with subtle Gold bottom rule */}
        <header className="sticky top-0 z-20 h-14 bg-[#0B2B7E] text-white border-b-2 border-[#E6A817] shadow-sm px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="flex items-center gap-2.5 lg:hidden cursor-pointer shrink-0"
              aria-label="Go to Home"
            >
              <BrandMark size={28} />
              <span className="text-base font-bold tracking-tight whitespace-nowrap">
                NOOT <span className="text-[#F5B82E]">BOOK</span>
              </span>
            </button>
            <div className="hidden lg:flex items-center gap-2 text-sm font-semibold tracking-tight whitespace-nowrap truncate">
              <span>
                {route === 'customer_detail'
                  ? t.customerDetails
                  : navItems.find((n) => n.id === route)?.label || 'NOOT BOOK'}
              </span>
              <span className="text-blue-200/70 font-normal">·</span>
              <span className="text-xs font-normal text-blue-100 truncate">
                {owner.shopName || owner.displayName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-[#F5B82E]" /> : <Moon className="h-4 w-4 text-[#F5B82E]" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('settings')}
              aria-label={t.navSettings}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-white/95 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-10">
          {route === 'dashboard' && (
            <DashboardView
              onNavigate={navigate}
              onOpenAddCustomer={openAddCustomer}
              onOpenAddTransaction={(type) => openAddTransaction(type)}
              onOpenSendMessage={() => openSendMessage(null, 'DUE_REMINDER')}
            />
          )}
          {route === 'customers' && (
            <CustomersView
              onSelectCustomer={(id) => navigate('customer_detail', id)}
              onOpenAddCustomer={openAddCustomer}
            />
          )}
          {route === 'due_list' && (
            <DueListView
              onSelectCustomer={(id) => navigate('customer_detail', id)}
              onReceivePayment={(cid, type) => openAddTransaction(type, cid)}
            />
          )}
          {route === 'customer_detail' && selectedCustomerId && (
            <CustomerDetailView
              customerId={selectedCustomerId}
              onBack={() => navigate('customers')}
              onEditCustomer={openEditCustomer}
              onAddTransaction={(cid, type) => openAddTransaction(type, cid)}
              onEditTransaction={openEditTransaction}
              onSendMessage={(cust, mType, lastAmt, rec) => openSendMessage(cust, mType, lastAmt, rec)}
            />
          )}
          {route === 'payments' && (
            <PaymentsView
              onSelectCustomer={(id) => navigate('customer_detail', id)}
              onAddTransaction={(type) => openAddTransaction(type)}
            />
          )}
          {route === 'service' && (
            <ServiceView onSelectCustomer={(id) => navigate('customer_detail', id)} />
          )}
          {route === 'reports' && (
            <ReportsView onSelectCustomer={(id) => navigate('customer_detail', id)} />
          )}
          {route === 'settings' && (
            <SettingsView
              onLogout={() => {
                setRoute('dashboard');
                setSelectedCustomerId(null);
                setCustomerModalOpen(false);
                setTxModalOpen(false);
                setMsgModalOpen(false);
              }}
            />
          )}
        </main>
      </div>

      {/* Classic Clean Bottom Navigation: Home, Customers, Due List, Reports, Settings */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-[0_-1px_4px_rgba(15,23,42,0.05)] pb-safe"
      >
        <div className="grid grid-cols-5 h-15">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isNavActive(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0B2B7E] dark:text-[#F5B82E]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[2px] bg-[#E6A817] rounded-full"
                  />
                )}
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-[68px]">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <CustomerFormModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        editingCustomer={editingCustomer}
        onSaved={(cust) => {
          if (!editingCustomer) {
            navigate('customer_detail', cust.id);
          }
        }}
      />

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        defaultCustomerId={txDefaultCustomerId}
        defaultType={txDefaultType}
        editingTx={editingTx}
      />

      <SendMessageModal
        open={msgModalOpen}
        onClose={() => setMsgModalOpen(false)}
        defaultCustomer={msgCustomer}
        defaultType={msgType}
        lastAmount={msgLastAmount}
        receiptNumber={msgReceipt}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:min-w-[280px] z-50 rounded-xl px-4 py-3 text-sm font-medium shadow-lg flex items-center justify-between gap-3 ${
            toast.tone === 'error'
              ? 'bg-rose-600 text-white'
              : toast.tone === 'info'
                ? 'bg-[#0B2B7E] text-white'
                : 'bg-emerald-600 text-white'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Dismiss notification"
            className="opacity-85 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <NootBookProvider>
      <NootBookShell />
    </NootBookProvider>
  );
}
