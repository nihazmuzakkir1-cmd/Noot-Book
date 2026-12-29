import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AuditAction,
  AuditLog,
  Customer,
  CustomerLedgerSummary,
  LanguageCode,
  LedgerTransaction,
  MessageChannel,
  MessageLog,
  NootBookBackupPayload,
  OwnerUser,
  PaymentMethod,
  Reminder,
  ReminderStatus,
  ServicePriority,
  ServiceRecord,
  ServiceRecordType,
  ServiceStatus,
  ThemeMode,
  TransactionType,
} from '../types/nootbook';
import { calculateCustomerSummary, roundMoney } from '../lib/ledger';
import { Translations, getTranslations } from '../lib/i18n';
import {
  generateReceiptNumber,
  generateRecoveryKey,
  generateSalt,
  generateUuid,
  hashPin,
  hashSecretPbkdf2,
  normalizeMobile,
  normalizeRecoveryKey,
  normalizeUsername,
  timingSafeEqualHex,
} from '../lib/security';
import { onAuthStateChanged } from 'firebase/auth';
import {
  DatabaseState,
  buildAuditEntry,
  createBackupPayload,
  createEmptyState,
  loadAllData,
  mergeBackupState,
  persistFullState,
} from '../lib/storage';
import {
  FIREBASE_CONSOLE_AUTH_URL,
  auth,
} from '../lib/firebase';
import {
  batchUploadScopedRecords,
  changeCloudPassword,
  createCloudAuditLog,
  createCloudCustomer,
  createCloudMessageLog,
  createCloudReminder,
  createCloudServiceRecord,
  createCloudTransaction,
  registerCloudAccount,
  reverseCloudTransaction,
  signInCloudAccount,
  signOutCloud,
  subscribeOwnerCloudData,
  updateCloudCustomer,
  updateCloudOwnerProfile,
  updateCloudReminder,
  updateCloudServiceRecord,
  updateCloudTransaction,
} from '../lib/cloudSync';

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  authSetupNeeded?: boolean;
  consoleUrl?: string;
  data?: T;
}

interface NootBookContextValue {
  ready: boolean;
  owner: OwnerUser | null;
  hasAnyAccount: boolean;
  legacyOwner: OwnerUser | null;
  isLocked: boolean;
  isLoggedOut: boolean;
  isOnline: boolean;
  isCloudUser: boolean;
  cloudConnected: boolean;
  authSetupNeeded: boolean;
  firebaseConsoleAuthUrl: string;
  unmigratedLocalCount: number;
  language: LanguageCode;
  theme: ThemeMode;
  t: Translations;
  customers: Customer[];
  transactions: LedgerTransaction[];
  serviceRecords: ServiceRecord[];
  reminders: Reminder[];
  messageLogs: MessageLog[];
  auditLogs: AuditLog[];
  customerSummaries: Map<string, CustomerLedgerSummary>;
  toast: ToastNotice | null;
  clearToast: () => void;
  showToast: (message: string, tone?: ToastNotice['tone']) => void;
  createAccount: (params: {
    ownerName: string;
    shopName: string;
    mobile: string;
    username: string;
    password: string;
    language: LanguageCode;
  }) => Promise<ActionResult<{ owner: OwnerUser; recoveryKey?: string; cloudCreated?: boolean }>>;
  upgradeLegacyOwner: (params: {
    ownerName: string;
    shopName: string;
    mobile: string;
    username: string;
    password: string;
  }) => Promise<ActionResult<{ owner: OwnerUser; recoveryKey?: string; cloudCreated?: boolean }>>;
  loginWithCredentials: (params: {
    identifier: string;
    password: string;
  }) => Promise<ActionResult<OwnerUser>>;
  resetPasswordWithRecoveryKey: (params: {
    username: string;
    recoveryKey: string;
    newPassword: string;
  }) => Promise<ActionResult<{ newRecoveryKey: string }>>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  migrateLocalRecordsToCloud: () => Promise<ActionResult<{ count: number }>>;
  updateOwnerSettings: (
    patch: Partial<
      Pick<
        OwnerUser,
        | 'displayName'
        | 'businessSubtitle'
        | 'shopName'
        | 'shopAddress'
        | 'phone'
        | 'email'
        | 'smsSenderId'
        | 'currencySymbol'
        | 'language'
        | 'theme'
        | 'notificationsEnabled'
        | 'biometricEnabled'
      >
    >
  ) => Promise<void>;
  setPinLock: (pin: string | null) => Promise<ActionResult>;
  lockApp: () => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
  logout: () => void;
  addCustomer: (params: {
    name: string;
    phone: string;
    address: string;
    notes: string;
    openingBalance: number;
  }) => Promise<ActionResult<Customer>>;
  updateCustomer: (
    customerId: string,
    patch: { name: string; phone: string; address: string; notes: string; openingBalance: number }
  ) => Promise<ActionResult<Customer>>;
  archiveCustomer: (customerId: string) => Promise<ActionResult>;
  restoreCustomer: (customerId: string) => Promise<ActionResult>;
  recordTransaction: (params: {
    customerId: string;
    type: TransactionType;
    amount: number;
    paymentMethod: PaymentMethod;
    referenceNumber: string;
    date: string;
    time: string;
    notes: string;
    idempotencyKey?: string;
  }) => Promise<ActionResult<LedgerTransaction>>;
  editTransaction: (params: {
    txId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    referenceNumber: string;
    date: string;
    time: string;
    notes: string;
    reason: string;
  }) => Promise<ActionResult<LedgerTransaction>>;
  reverseTransaction: (txId: string, reason: string) => Promise<ActionResult>;
  correctTransaction: (params: {
    originalTxId: string;
    reason: string;
    type: TransactionType;
    amount: number;
    paymentMethod: PaymentMethod;
    referenceNumber: string;
    date: string;
    time: string;
    notes: string;
  }) => Promise<ActionResult<LedgerTransaction>>;
  addServiceRecord: (params: {
    customerId: string;
    type: ServiceRecordType;
    title: string;
    description: string;
    priority: ServicePriority;
  }) => Promise<ActionResult<ServiceRecord>>;
  updateServiceRecord: (
    recordId: string,
    patch: { status: ServiceStatus; resolutionNotes: string; priority?: ServicePriority }
  ) => Promise<ActionResult>;
  addReminder: (params: {
    customerId: string;
    title: string;
    notes: string;
    dueDate: string;
    dueTime: string;
  }) => Promise<ActionResult<Reminder>>;
  updateReminderStatus: (reminderId: string, status: ReminderStatus) => Promise<ActionResult>;
  logMessageIntent: (params: {
    customerId: string;
    channel: MessageChannel;
    recipientPhone: string;
    messageType: MessageLog['messageType'];
    messageBody: string;
  }) => Promise<void>;
  exportBackupJson: () => void;
  restoreFromBackup: (backup: NootBookBackupPayload, mode: 'merge' | 'replace') => Promise<ActionResult>;
  setLanguage: (lang: LanguageCode) => void;
  toggleTheme: () => void;
}

const NootBookContext = createContext<NootBookContextValue | null>(null);

const PREF_LANG_KEY = 'nootbook_pref_lang';
const PREF_THEME_KEY = 'nootbook_pref_theme';
const SESSION_OWNER_ID_KEY = 'nootbook_active_owner_id';
const SESSION_LOGGED_OUT_KEY = 'nootbook_logged_out';

function saveSessionOwner(ownerId: string | null) {
  try {
    if (ownerId) {
      window.localStorage.setItem(SESSION_OWNER_ID_KEY, ownerId);
      window.localStorage.setItem(SESSION_LOGGED_OUT_KEY, 'false');
    } else {
      window.localStorage.removeItem(SESSION_OWNER_ID_KEY);
      window.localStorage.setItem(SESSION_LOGGED_OUT_KEY, 'true');
    }
  } catch {
    // ignore storage errors
  }
}

export function NootBookProvider({ children }: { children: React.ReactNode }) {
  const [localLoaded, setLocalLoaded] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [cloudUid, setCloudUid] = useState<string | null>(null);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [authSetupNeeded, setAuthSetupNeeded] = useState(false);
  const ready = localLoaded && authReady;

  const [dbState, setDbState] = useState<DatabaseState>(() => createEmptyState());
  const dbRef = useRef<DatabaseState>(dbState);
  dbRef.current = dbState;

  const [activeOwnerId, setActiveOwnerId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(SESSION_OWNER_ID_KEY) || null;
    } catch {
      return null;
    }
  });
  const activeOwnerIdRef = useRef<string | null>(activeOwnerId);
  activeOwnerIdRef.current = activeOwnerId;

  const cloudUidRef = useRef<string | null>(cloudUid);
  cloudUidRef.current = cloudUid;

  const [isLocked, setIsLocked] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [fallbackLang, setFallbackLang] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem(PREF_LANG_KEY);
      if (saved === 'as' || saved === 'hi' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });
  const [fallbackTheme, setFallbackTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(PREF_THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimer = useRef<number | null>(null);

  const hasAnyAccount = dbState.users.length > 0;

  // Detect any legacy local-only pre-password owner so existing data is preserved safely
  const legacyOwner = useMemo(() => {
    if (cloudUid) return null;
    return dbState.users.find((u) => !u.passwordHash && !u.username) || null;
  }, [dbState.users, cloudUid]);

  const owner = useMemo(() => {
    if (!activeOwnerId) return null;
    const found = dbState.users.find((u) => u.id === activeOwnerId) || null;
    if (!found) return null;
    // Cloud-authenticated user (Firebase Auth manages password securely)
    if (cloudUid && found.id === cloudUid) return found;
    // Pre-cloud local user still requires local passwordHash & username
    if (!found.passwordHash || !found.username) return null;
    return found;
  }, [dbState.users, activeOwnerId, cloudUid]);

  const isCloudUser = Boolean(owner && cloudUid && owner.id === cloudUid);
  const isLoggedOut = !owner;

  // Count any pre-cloud local records that belong to a different local owner UUID on this device
  const unmigratedLocalCount = useMemo(() => {
    if (!cloudUid) return 0;
    const cCount = dbState.customers.filter((c) => c.ownerId !== cloudUid).length;
    const tCount = dbState.transactions.filter((t) => t.ownerId !== cloudUid).length;
    const sCount = dbState.service_records.filter((r) => r.ownerId !== cloudUid).length;
    return cCount + tCount + sCount;
  }, [dbState.customers, dbState.transactions, dbState.service_records, cloudUid]);

  const language: LanguageCode = owner?.language || fallbackLang;
  const theme: ThemeMode = owner?.theme || fallbackTheme;
  const t = useMemo(() => getTranslations(language), [language]);

  const showToast = useCallback((message: string, tone: ToastNotice['tone'] = 'success') => {
    setToast({ id: generateUuid(), message, tone });
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  // Helper returning strictly the active authenticated owner
  const getActiveOwner = useCallback((): OwnerUser | null => {
    const id = activeOwnerIdRef.current;
    if (!id) return null;
    return dbRef.current.users.find((u) => u.id === id) || null;
  }, []);

  const getActiveCloudUid = useCallback((): string | null => {
    const uid = cloudUidRef.current;
    if (uid && auth.currentUser?.uid === uid && activeOwnerIdRef.current === uid) {
      return uid;
    }
    return null;
  }, []);

  // Load persisted IndexedDB / localStorage snapshot on boot (never deletes local history)
  useEffect(() => {
    let active = true;
    loadAllData().then((loaded) => {
      if (!active) return;
      setDbState((prev) => {
        if (prev.users.length === 0 && loaded.users.length > 0) return loaded;
        // Merge any already-received cloud snapshot on top of local IndexedDB records
        return {
          users: Array.from(new Map([...loaded.users, ...prev.users].map((u) => [u.id, u])).values()),
          customers: Array.from(new Map([...loaded.customers, ...prev.customers].map((c) => [c.id, c])).values()),
          transactions: Array.from(new Map([...loaded.transactions, ...prev.transactions].map((x) => [x.id, x])).values()),
          service_records: Array.from(new Map([...loaded.service_records, ...prev.service_records].map((s) => [s.id, s])).values()),
          reminders: Array.from(new Map([...loaded.reminders, ...prev.reminders].map((r) => [r.id, r])).values()),
          message_logs: Array.from(new Map([...loaded.message_logs, ...prev.message_logs].map((m) => [m.id, m])).values()),
          audit_logs: Array.from(new Map([...loaded.audit_logs, ...prev.audit_logs].map((a) => [a.id, a])).values()),
        };
      });

      let storedOwnerId: string | null = null;
      let loggedOutFlag = false;
      try {
        storedOwnerId = window.localStorage.getItem(SESSION_OWNER_ID_KEY);
        loggedOutFlag = window.localStorage.getItem(SESSION_LOGGED_OUT_KEY) === 'true';
      } catch {
        // ignore
      }

      if (storedOwnerId && !loggedOutFlag && !cloudUidRef.current) {
        const matched = loaded.users.find((u) => u.id === storedOwnerId);
        if (matched && matched.passwordHash && matched.username) {
          setActiveOwnerId(matched.id);
          activeOwnerIdRef.current = matched.id;
          if (matched.pinEnabled && matched.pinHash) {
            setIsLocked(true);
          }
        }
      }

      setLocalLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Listen to Firebase Auth state for cross-device sessions
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCloudUid(user.uid);
        cloudUidRef.current = user.uid;
        setActiveOwnerId(user.uid);
        activeOwnerIdRef.current = user.uid;
        saveSessionOwner(user.uid);
        setAuthSetupNeeded(false);
      } else {
        setCloudUid(null);
        cloudUidRef.current = null;
        setCloudConnected(false);
        // Only clear activeOwnerId if it belonged to a previous cloud user (keep local-only session if active)
        const current = dbRef.current.users.find((u) => u.id === activeOwnerIdRef.current);
        if (!current || !current.passwordHash) {
          setActiveOwnerId(null);
          activeOwnerIdRef.current = null;
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe strictly to the signed-in Firebase user's isolated subcollections
  useEffect(() => {
    if (!cloudUid) return;

    const persistMirror = (next: DatabaseState) => {
      void persistFullState(next);
    };

    const unsub = subscribeOwnerCloudData(cloudUid, {
      onOwner: (cloudOwner) => {
        if (!cloudOwner) return;
        setCloudConnected(true);
        setDbState((prev) => {
          const next: DatabaseState = {
            ...prev,
            users: [...prev.users.filter((u) => u.id !== cloudUid), cloudOwner],
          };
          dbRef.current = next;
          persistMirror(next);
          return next;
        });
      },
      onCustomers: (items) => {
        setCloudConnected(true);
        setDbState((prev) => {
          const next: DatabaseState = {
            ...prev,
            customers: [...prev.customers.filter((c) => c.ownerId !== cloudUid), ...items],
          };
          dbRef.current = next;
          persistMirror(next);
          return next;
        });
      },
      onTransactions: (items) => {
        setCloudConnected(true);
        setDbState((prev) => {
          const next: DatabaseState = {
            ...prev,
            transactions: [...prev.transactions.filter((tx) => tx.ownerId !== cloudUid), ...items],
          };
          dbRef.current = next;
          persistMirror(next);
          return next;
        });
      },
      onServiceRecords: (items) => {
        setCloudConnected(true);
        setDbState((prev) => {
          const next: DatabaseState = {
            ...prev,
            service_records: [...prev.service_records.filter((s) => s.ownerId !== cloudUid), ...items],
          };
          dbRef.current = next;
          persistMirror(next);
          return next;
        });
      },
      onReminders: (items) => {
        setCloudConnected(true);
        setDbState((prev) => {
          const next: DatabaseState = {
            ...prev,
            reminders: [...prev.reminders.filter((r) => r.ownerId !== cloudUid), ...items],
          };
          dbRef.current = next;
          persistMirror(next);
          return next;
        });
      },
      onMessageLogs: (items) => {
        setCloudConnected(true);
        setDbState((prev) => {
          const next: DatabaseState = {
            ...prev,
            message_logs: [...prev.message_logs.filter((m) => m.ownerId !== cloudUid), ...items],
          };
          dbRef.current = next;
          persistMirror(next);
          return next;
        });
      },
      onAuditLogs: (items) => {
        setCloudConnected(true);
        setDbState((prev) => {
          const next: DatabaseState = {
            ...prev,
            audit_logs: [...prev.audit_logs.filter((a) => a.ownerId !== cloudUid), ...items],
          };
          dbRef.current = next;
          persistMirror(next);
          return next;
        });
      },
      onError: (err, path) => {
        console.error(`Cloud sync listener issue on ${path}:`, err);
        setCloudConnected(false);
      },
    });

    return () => unsub();
  }, [cloudUid]);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(PREF_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREF_LANG_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const commitState = useCallback(async (updater: (prev: DatabaseState) => DatabaseState) => {
    const next = updater(dbRef.current);
    dbRef.current = next;
    setDbState(next);
    await persistFullState(next);
  }, []);

  // STRICT OWNER DATA ISOLATION: expose only records belonging to the logged-in owner
  const ownerCustomers = useMemo(() => {
    if (!owner) return [];
    return dbState.customers.filter((c) => c.ownerId === owner.id);
  }, [dbState.customers, owner]);

  const ownerTransactions = useMemo(() => {
    if (!owner) return [];
    return dbState.transactions.filter((tx) => tx.ownerId === owner.id);
  }, [dbState.transactions, owner]);

  const ownerServiceRecords = useMemo(() => {
    if (!owner) return [];
    return dbState.service_records.filter((r) => r.ownerId === owner.id);
  }, [dbState.service_records, owner]);

  const ownerReminders = useMemo(() => {
    if (!owner) return [];
    return dbState.reminders.filter((r) => r.ownerId === owner.id);
  }, [dbState.reminders, owner]);

  const ownerMessageLogs = useMemo(() => {
    if (!owner) return [];
    return dbState.message_logs.filter((m) => m.ownerId === owner.id);
  }, [dbState.message_logs, owner]);

  const ownerAuditLogs = useMemo(() => {
    if (!owner) return [];
    return dbState.audit_logs.filter((a) => a.ownerId === owner.id);
  }, [dbState.audit_logs, owner]);

  const customerSummaries = useMemo(() => {
    const map = new Map<string, CustomerLedgerSummary>();
    for (const c of ownerCustomers) {
      map.set(c.id, calculateCustomerSummary(c, ownerTransactions));
    }
    return map;
  }, [ownerCustomers, ownerTransactions]);

  const createAccount: NootBookContextValue['createAccount'] = useCallback(
    async ({ ownerName, shopName, mobile, username, password, language: chosenLang }) => {
      const cleanName = ownerName.trim();
      const cleanShop = shopName.trim();
      const cleanMobile = normalizeMobile(mobile);
      const cleanUsername = normalizeUsername(username);

      if (!cleanName) return { ok: false, error: 'Owner name is required.' };
      if (!cleanShop) return { ok: false, error: 'Shop name is required.' };
      if (cleanMobile.length < 10) return { ok: false, error: 'Enter a valid 10-digit mobile number.' };
      if (cleanUsername.length < 3) {
        return { ok: false, error: 'Username must be at least 3 characters (letters, numbers, ., _, -).' };
      }
      if (password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters long.' };
      }

      const cloudRes = await registerCloudAccount({
        ownerName: cleanName,
        shopName: cleanShop,
        mobile: cleanMobile,
        username: cleanUsername,
        password,
        language: chosenLang,
        theme: fallbackTheme,
      });

      if (!cloudRes.ok || !cloudRes.data) {
        if (cloudRes.authSetupNeeded) {
          setAuthSetupNeeded(true);
        }
        return {
          ok: false,
          error: cloudRes.error || 'Could not create cloud account.',
          authSetupNeeded: cloudRes.authSetupNeeded,
          consoleUrl: cloudRes.consoleUrl,
        };
      }

      const newOwner = cloudRes.data.owner;
      const audit = buildAuditEntry({
        ownerId: newOwner.id,
        action: AuditAction.OWNER_CREATED,
        entityType: 'OWNER',
        entityId: newOwner.id,
        summary: `Created cross-device cloud account @${newOwner.username} for shop "${newOwner.shopName}"`,
        after: { username: newOwner.username, shopName: newOwner.shopName },
      });

      setAuthSetupNeeded(false);
      setCloudUid(newOwner.id);
      cloudUidRef.current = newOwner.id;
      setActiveOwnerId(newOwner.id);
      activeOwnerIdRef.current = newOwner.id;
      saveSessionOwner(newOwner.id);
      setIsLocked(false);

      await commitState((prev) => ({
        ...prev,
        users: [...prev.users.filter((u) => u.id !== newOwner.id), newOwner],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      void createCloudAuditLog(newOwner.id, audit).catch(() => {});

      showToast('Cloud account created! Sign in from any phone anytime.');
      return { ok: true, data: { owner: newOwner, cloudCreated: true } };
    },
    [commitState, fallbackTheme, showToast]
  );

  const upgradeLegacyOwner: NootBookContextValue['upgradeLegacyOwner'] = useCallback(
    async ({ ownerName, shopName, mobile, username, password }) => {
      const target = dbRef.current.users.find((u) => !u.passwordHash && !u.username);
      if (!target) return { ok: false, error: 'No existing account needs upgrading.' };

      const cleanName = ownerName.trim();
      const cleanShop = shopName.trim();
      const cleanMobile = normalizeMobile(mobile);
      const cleanUsername = normalizeUsername(username);

      if (!cleanName) return { ok: false, error: 'Owner name is required.' };
      if (!cleanShop) return { ok: false, error: 'Shop name is required.' };
      if (cleanMobile.length < 10) return { ok: false, error: 'Enter a valid 10-digit mobile number.' };
      if (cleanUsername.length < 3) return { ok: false, error: 'Username must be at least 3 characters.' };
      if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };

      // Create cloud account and safely migrate legacy records under the new owner UID
      const cloudRes = await registerCloudAccount({
        ownerName: cleanName,
        shopName: cleanShop,
        mobile: cleanMobile,
        username: cleanUsername,
        password,
        language: target.language || fallbackLang,
        theme: target.theme || fallbackTheme,
      });

      if (!cloudRes.ok || !cloudRes.data) {
        if (cloudRes.authSetupNeeded) setAuthSetupNeeded(true);
        return {
          ok: false,
          error: cloudRes.error || 'Could not upgrade account to cloud.',
          authSetupNeeded: cloudRes.authSetupNeeded,
          consoleUrl: cloudRes.consoleUrl,
        };
      }

      const upgraded = cloudRes.data.owner;
      const legacySlice = {
        customers: dbRef.current.customers
          .filter((c) => c.ownerId === target.id)
          .map((c) => ({ ...c, ownerId: upgraded.id })),
        transactions: dbRef.current.transactions
          .filter((t) => t.ownerId === target.id)
          .map((t) => ({ ...t, ownerId: upgraded.id })),
        service_records: dbRef.current.service_records
          .filter((r) => r.ownerId === target.id)
          .map((r) => ({ ...r, ownerId: upgraded.id })),
        reminders: dbRef.current.reminders
          .filter((r) => r.ownerId === target.id)
          .map((r) => ({ ...r, ownerId: upgraded.id })),
        message_logs: dbRef.current.message_logs
          .filter((m) => m.ownerId === target.id)
          .map((m) => ({ ...m, ownerId: upgraded.id })),
        audit_logs: dbRef.current.audit_logs
          .filter((a) => a.ownerId === target.id)
          .map((a) => ({ ...a, ownerId: upgraded.id })),
      };

      setCloudUid(upgraded.id);
      cloudUidRef.current = upgraded.id;
      setActiveOwnerId(upgraded.id);
      activeOwnerIdRef.current = upgraded.id;
      saveSessionOwner(upgraded.id);

      await commitState((prev) => ({
        users: [...prev.users.filter((u) => u.id !== target.id && u.id !== upgraded.id), upgraded],
        customers: [...prev.customers.filter((c) => c.ownerId !== target.id), ...legacySlice.customers],
        transactions: [...prev.transactions.filter((t) => t.ownerId !== target.id), ...legacySlice.transactions],
        service_records: [...prev.service_records.filter((r) => r.ownerId !== target.id), ...legacySlice.service_records],
        reminders: [...prev.reminders.filter((r) => r.ownerId !== target.id), ...legacySlice.reminders],
        message_logs: [...prev.message_logs.filter((m) => m.ownerId !== target.id), ...legacySlice.message_logs],
        audit_logs: [...prev.audit_logs.filter((a) => a.ownerId !== target.id), ...legacySlice.audit_logs],
      }));

      void batchUploadScopedRecords(upgraded.id, legacySlice).catch(() => {});
      showToast('Existing records migrated securely to your cloud account.');
      return { ok: true, data: { owner: upgraded, cloudCreated: true } };
    },
    [commitState, fallbackLang, fallbackTheme, showToast]
  );

  const loginWithCredentials: NootBookContextValue['loginWithCredentials'] = useCallback(
    async ({ identifier, password }) => {
      const rawId = identifier.trim();
      if (!rawId || !password) {
        return { ok: false, error: 'Enter your username or mobile number and password.' };
      }

      // 1) Primary cross-device authentication via Firebase Auth
      const cloudRes = await signInCloudAccount({ identifier: rawId, password });
      if (cloudRes.ok && cloudRes.data) {
        setAuthSetupNeeded(false);
        const uid = cloudRes.data.uid;
        setCloudUid(uid);
        cloudUidRef.current = uid;
        setActiveOwnerId(uid);
        activeOwnerIdRef.current = uid;
        saveSessionOwner(uid);
        setIsLocked(false);

        const audit = buildAuditEntry({
          ownerId: uid,
          action: AuditAction.OWNER_LOGIN,
          entityType: 'OWNER',
          entityId: uid,
          summary: `Owner signed in via cross-device cloud login`,
        });
        void createCloudAuditLog(uid, audit).catch(() => {});

        const known = dbRef.current.users.find((u) => u.id === uid);
        return { ok: true, data: known };
      }

      if (cloudRes.authSetupNeeded) {
        setAuthSetupNeeded(true);
        return {
          ok: false,
          error: cloudRes.error,
          authSetupNeeded: true,
          consoleUrl: cloudRes.consoleUrl,
        };
      }

      // 2) Graceful fallback strictly for pre-existing local-only accounts on this device
      const normUser = normalizeUsername(rawId);
      const normPhone = normalizeMobile(rawId);
      const matched = dbRef.current.users.find((u) => {
        if (!u.passwordHash || !u.passwordSalt) return false;
        const userMatch = normUser.length > 0 && normalizeUsername(u.username || '') === normUser;
        const phoneMatch = normPhone.length >= 10 && normalizeMobile(u.phone || '') === normPhone;
        return userMatch || phoneMatch;
      });

      if (matched && matched.passwordHash && matched.passwordSalt) {
        const candidateHash = await hashSecretPbkdf2(password, matched.passwordSalt);
        if (timingSafeEqualHex(candidateHash, matched.passwordHash)) {
          saveSessionOwner(matched.id);
          setActiveOwnerId(matched.id);
          activeOwnerIdRef.current = matched.id;
          setIsLocked(false);

          const audit = buildAuditEntry({
            ownerId: matched.id,
            action: AuditAction.OWNER_LOGIN,
            entityType: 'OWNER',
            entityId: matched.id,
            summary: `Owner @${matched.username} signed in (local device account)`,
          });
          await commitState((prev) => ({
            ...prev,
            audit_logs: [audit, ...prev.audit_logs],
          }));
          return { ok: true, data: matched };
        }
      }

      return { ok: false, error: cloudRes.error || 'Invalid username/mobile number or password.' };
    },
    [commitState]
  );

  const resetPasswordWithRecoveryKey: NootBookContextValue['resetPasswordWithRecoveryKey'] = useCallback(
    async ({ username, recoveryKey, newPassword }) => {
      const cleanUser = normalizeUsername(username);
      const cleanKey = normalizeRecoveryKey(recoveryKey);

      if (!cleanUser) return { ok: false, error: 'Enter your username.' };
      if (!cleanKey) return { ok: false, error: 'Enter your saved Recovery Key.' };
      if (newPassword.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };

      const matched = dbRef.current.users.find(
        (u) => normalizeUsername(u.username || '') === cleanUser && u.recoveryKeyHash && u.recoveryKeySalt
      );
      if (!matched || !matched.recoveryKeyHash || !matched.recoveryKeySalt) {
        return {
          ok: false,
          error:
            'No local recovery key matched. For cross-device cloud accounts, change your password inside Settings while signed in.',
        };
      }

      const keyHash = await hashSecretPbkdf2(cleanKey, matched.recoveryKeySalt);
      if (!timingSafeEqualHex(keyHash, matched.recoveryKeyHash)) {
        return { ok: false, error: 'Invalid username or recovery key.' };
      }

      const newPasswordSalt = generateSalt(16);
      const newPasswordHash = await hashSecretPbkdf2(newPassword, newPasswordSalt);
      const newRecoveryKey = generateRecoveryKey();
      const newRecoveryKeySalt = generateSalt(16);
      const newRecoveryKeyHash = await hashSecretPbkdf2(
        normalizeRecoveryKey(newRecoveryKey),
        newRecoveryKeySalt
      );

      const updated: OwnerUser = {
        ...matched,
        passwordSalt: newPasswordSalt,
        passwordHash: newPasswordHash,
        recoveryKeySalt: newRecoveryKeySalt,
        recoveryKeyHash: newRecoveryKeyHash,
        updatedAt: new Date().toISOString(),
        version: matched.version + 1,
      };

      const audit = buildAuditEntry({
        ownerId: matched.id,
        action: AuditAction.PASSWORD_RESET,
        entityType: 'OWNER',
        entityId: matched.id,
        summary: `Password reset via recovery key for @${matched.username}; recovery key rotated`,
      });

      await commitState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === matched.id ? updated : u)),
        audit_logs: [audit, ...prev.audit_logs],
      }));

      return { ok: true, data: { newRecoveryKey } };
    },
    [commitState]
  );

  const changePassword: NootBookContextValue['changePassword'] = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const uid = getActiveCloudUid();
      if (!uid) {
        return { ok: false, error: 'Password change requires an active cloud login session.' };
      }
      const res = await changeCloudPassword(currentPassword, newPassword);
      if (res.ok) {
        showToast('Password updated securely.');
      }
      return res;
    },
    [getActiveCloudUid, showToast]
  );

  const migrateLocalRecordsToCloud: NootBookContextValue['migrateLocalRecordsToCloud'] = useCallback(
    async () => {
      const uid = getActiveCloudUid();
      if (!uid) return { ok: false, error: 'Sign in with your cloud account first.' };

      const existingIds = {
        customers: new Set(dbRef.current.customers.filter((c) => c.ownerId === uid).map((c) => c.id)),
        transactions: new Set(dbRef.current.transactions.filter((t) => t.ownerId === uid).map((t) => t.id)),
        service_records: new Set(dbRef.current.service_records.filter((r) => r.ownerId === uid).map((r) => r.id)),
        reminders: new Set(dbRef.current.reminders.filter((r) => r.ownerId === uid).map((r) => r.id)),
        message_logs: new Set(dbRef.current.message_logs.filter((m) => m.ownerId === uid).map((m) => m.id)),
        audit_logs: new Set(dbRef.current.audit_logs.filter((a) => a.ownerId === uid).map((a) => a.id)),
      };

      const slice = {
        customers: dbRef.current.customers
          .filter((c) => c.ownerId !== uid)
          .map((c) => ({ ...c, ownerId: uid })),
        transactions: dbRef.current.transactions
          .filter((t) => t.ownerId !== uid)
          .map((t) => ({ ...t, ownerId: uid })),
        service_records: dbRef.current.service_records
          .filter((r) => r.ownerId !== uid)
          .map((r) => ({ ...r, ownerId: uid })),
        reminders: dbRef.current.reminders
          .filter((r) => r.ownerId !== uid)
          .map((r) => ({ ...r, ownerId: uid })),
        message_logs: dbRef.current.message_logs
          .filter((m) => m.ownerId !== uid)
          .map((m) => ({ ...m, ownerId: uid })),
        audit_logs: dbRef.current.audit_logs
          .filter((a) => a.ownerId !== uid)
          .map((a) => ({ ...a, ownerId: uid })),
      };

      const count = slice.customers.length + slice.transactions.length + slice.service_records.length;
      if (count === 0) return { ok: true, data: { count: 0 } };

      try {
        await batchUploadScopedRecords(uid, slice, existingIds);
        await commitState((prev) => ({
          ...prev,
          customers: [...prev.customers.filter((c) => c.ownerId === uid), ...slice.customers],
          transactions: [...prev.transactions.filter((t) => t.ownerId === uid), ...slice.transactions],
          service_records: [...prev.service_records.filter((r) => r.ownerId === uid), ...slice.service_records],
          reminders: [...prev.reminders.filter((r) => r.ownerId === uid), ...slice.reminders],
          message_logs: [...prev.message_logs.filter((m) => m.ownerId === uid), ...slice.message_logs],
          audit_logs: [...prev.audit_logs.filter((a) => a.ownerId === uid), ...slice.audit_logs],
        }));
        showToast(`Synced ${count} existing device record(s) to your cloud account.`);
        return { ok: true, data: { count } };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to sync local records.',
        };
      }
    },
    [commitState, getActiveCloudUid, showToast]
  );

  const updateOwnerSettings: NootBookContextValue['updateOwnerSettings'] = useCallback(
    async (patch) => {
      const current = getActiveOwner();
      if (!current) {
        if (patch.language) setFallbackLang(patch.language);
        if (patch.theme) setFallbackTheme(patch.theme);
        return;
      }
      const nextShopName =
        patch.shopName !== undefined ? patch.shopName.trim() : current.shopName || current.businessSubtitle;
      const nextPhone = patch.phone !== undefined ? normalizeMobile(patch.phone) : current.phone;
      const nextVersion = current.version + 1;
      const updated: OwnerUser = {
        ...current,
        ...patch,
        phone: nextPhone,
        shopName: nextShopName,
        businessSubtitle:
          patch.businessSubtitle !== undefined
            ? patch.businessSubtitle.trim()
            : nextShopName || current.businessSubtitle,
        updatedAt: new Date().toISOString(),
        version: nextVersion,
      };
      const audit = buildAuditEntry({
        ownerId: current.id,
        action: AuditAction.SETTINGS_UPDATED,
        entityType: 'SETTINGS',
        entityId: current.id,
        summary: 'Updated shop profile or app preferences',
        before: {
          displayName: current.displayName,
          shopName: current.shopName,
          phone: current.phone,
          language: current.language,
          theme: current.theme,
        },
        after: {
          displayName: updated.displayName,
          shopName: updated.shopName,
          phone: updated.phone,
          language: updated.language,
          theme: updated.theme,
        },
      });
      await commitState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === current.id ? updated : u)),
        audit_logs: [audit, ...prev.audit_logs],
      }));

      const uid = getActiveCloudUid();
      if (uid) {
        // Keep security fields separate from profile fields to satisfy Firestore rules
        const profilePatch: Record<string, unknown> = { version: nextVersion };
        if (patch.displayName !== undefined) profilePatch.displayName = updated.displayName;
        if (patch.shopName !== undefined) profilePatch.shopName = updated.shopName;
        if (patch.businessSubtitle !== undefined || patch.shopName !== undefined) {
          profilePatch.businessSubtitle = updated.businessSubtitle;
        }
        if (patch.shopAddress !== undefined) profilePatch.shopAddress = updated.shopAddress || '';
        if (patch.phone !== undefined) profilePatch.phone = nextPhone;
        if (patch.email !== undefined) profilePatch.email = updated.email || '';
        if (patch.smsSenderId !== undefined) profilePatch.smsSenderId = updated.smsSenderId || '';
        if (patch.currencySymbol !== undefined) profilePatch.currencySymbol = updated.currencySymbol;
        if (patch.language !== undefined) profilePatch.language = updated.language;
        if (patch.theme !== undefined) profilePatch.theme = updated.theme;
        if (patch.notificationsEnabled !== undefined) {
          profilePatch.notificationsEnabled = updated.notificationsEnabled;
        }
        try {
          await updateCloudOwnerProfile(
            uid,
            profilePatch,
            patch.phone !== undefined ? current.phone : undefined,
            patch.phone !== undefined ? nextPhone : undefined
          );
          void createCloudAuditLog(uid, audit).catch(() => {});
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Profile saved locally; cloud update pending.',
            'error'
          );
        }
      }
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setFallbackLang(lang);
      if (getActiveOwner()) {
        void updateOwnerSettings({ language: lang });
      }
    },
    [getActiveOwner, updateOwnerSettings]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setFallbackTheme(next);
    if (getActiveOwner()) {
      void updateOwnerSettings({ theme: next });
    }
  }, [theme, getActiveOwner, updateOwnerSettings]);

  const setPinLock: NootBookContextValue['setPinLock'] = useCallback(
    async (pin) => {
      const current = getActiveOwner();
      if (!current) return { ok: false, error: 'Sign in first.' };
      if (pin === null) {
        const nextVersion = current.version + 1;
        const updated: OwnerUser = {
          ...current,
          pinEnabled: false,
          pinHash: '',
          pinSalt: '',
          biometricEnabled: false,
          updatedAt: new Date().toISOString(),
          version: nextVersion,
        };
        const audit = buildAuditEntry({
          ownerId: current.id,
          action: AuditAction.PIN_UPDATED,
          entityType: 'SETTINGS',
          entityId: current.id,
          summary: 'Disabled app PIN lock',
        });
        await commitState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === current.id ? updated : u)),
          audit_logs: [audit, ...prev.audit_logs],
        }));
        const uid = getActiveCloudUid();
        if (uid) {
          void updateCloudOwnerProfile(uid, {
            pinEnabled: false,
            pinHash: '',
            pinSalt: '',
            biometricEnabled: false,
            version: nextVersion,
          }).catch(() => {});
          void createCloudAuditLog(uid, audit).catch(() => {});
        }
        setIsLocked(false);
        showToast('App PIN lock removed.');
        return { ok: true };
      }
      if (!/^\d{4}$/.test(pin)) {
        return { ok: false, error: 'PIN must be exactly 4 digits.' };
      }
      const salt = generateSalt();
      const hashed = await hashPin(pin, salt);
      const nextVersion = current.version + 1;
      const updated: OwnerUser = {
        ...current,
        pinEnabled: true,
        pinSalt: salt,
        pinHash: hashed,
        updatedAt: new Date().toISOString(),
        version: nextVersion,
      };
      const audit = buildAuditEntry({
        ownerId: current.id,
        action: AuditAction.PIN_UPDATED,
        entityType: 'SETTINGS',
        entityId: current.id,
        summary: 'Enabled or updated 4-digit app PIN lock',
      });
      await commitState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === current.id ? updated : u)),
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void updateCloudOwnerProfile(uid, {
          pinEnabled: true,
          pinSalt: salt,
          pinHash: hashed,
          version: nextVersion,
        }).catch(() => {});
        void createCloudAuditLog(uid, audit).catch(() => {});
      }
      showToast('App PIN lock saved securely.');
      return { ok: true };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const lockApp = useCallback(() => {
    if (getActiveOwner()?.pinEnabled) {
      setIsLocked(true);
    }
  }, [getActiveOwner]);

  const unlockWithPin = useCallback(
    async (pin: string) => {
      const current = getActiveOwner();
      if (!current || !current.pinEnabled) {
        setIsLocked(false);
        return true;
      }
      const candidate = await hashPin(pin, current.pinSalt);
      if (timingSafeEqualHex(candidate, current.pinHash)) {
        setIsLocked(false);
        return true;
      }
      return false;
    },
    [getActiveOwner]
  );

  const logout = useCallback(() => {
    // Only end the active session; NEVER clear IndexedDB, localStorage records, or backups.
    const current = getActiveOwner();
    const uid = getActiveCloudUid();
    if (current) {
      const audit = buildAuditEntry({
        ownerId: current.id,
        action: AuditAction.OWNER_LOGOUT,
        entityType: 'OWNER',
        entityId: current.id,
        summary: `Owner @${current.username || current.displayName} logged out`,
      });
      void commitState((prev) => ({
        ...prev,
        audit_logs: [audit, ...prev.audit_logs],
      }));
      if (uid) {
        void createCloudAuditLog(uid, audit).catch(() => {});
      }
    }
    void signOutCloud();
    saveSessionOwner(null);
    setCloudUid(null);
    cloudUidRef.current = null;
    setCloudConnected(false);
    setActiveOwnerId(null);
    activeOwnerIdRef.current = null;
    setIsLocked(false);
  }, [commitState, getActiveCloudUid, getActiveOwner]);

  const addCustomer: NootBookContextValue['addCustomer'] = useCallback(
    async ({ name, phone, address, notes, openingBalance }) => {
      const currentOwner = getActiveOwner();
      if (!currentOwner) return { ok: false, error: 'Sign in first.' };
      const cleanName = name.trim();
      const cleanPhone = phone.trim();
      if (!cleanName) return { ok: false, error: 'Customer name is required.' };
      if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 7) {
        return { ok: false, error: 'Enter a valid phone number.' };
      }
      if (!Number.isFinite(openingBalance)) {
        return { ok: false, error: 'Opening balance must be a valid number.' };
      }
      const now = new Date().toISOString();
      const customer: Customer = {
        id: generateUuid(),
        ownerId: currentOwner.id,
        name: cleanName,
        phone: cleanPhone,
        address: address.trim(),
        notes: notes.trim(),
        openingBalance: roundMoney(openingBalance),
        isArchived: false,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
        syncState: 'LOCAL_SAVED',
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.CUSTOMER_CREATED,
        entityType: 'CUSTOMER',
        entityId: customer.id,
        summary: `Added customer ${customer.name} (${customer.phone})`,
        after: { name: customer.name, phone: customer.phone, openingBalance: customer.openingBalance },
      });
      await commitState((prev) => ({
        ...prev,
        customers: [customer, ...prev.customers],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void createCloudCustomer(uid, customer, audit).catch(() => {});
      }
      showToast(`Customer "${customer.name}" added.`);
      return { ok: true, data: customer };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const updateCustomer: NootBookContextValue['updateCustomer'] = useCallback(
    async (customerId, patch) => {
      const currentOwner = getActiveOwner();
      const existing = dbRef.current.customers.find(
        (c) => c.id === customerId && c.ownerId === currentOwner?.id
      );
      if (!currentOwner || !existing) return { ok: false, error: 'Customer not found.' };
      const cleanName = patch.name.trim();
      const cleanPhone = patch.phone.trim();
      if (!cleanName) return { ok: false, error: 'Customer name is required.' };
      if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 7) {
        return { ok: false, error: 'Enter a valid phone number.' };
      }
      const updated: Customer = {
        ...existing,
        name: cleanName,
        phone: cleanPhone,
        address: patch.address.trim(),
        notes: patch.notes.trim(),
        openingBalance: roundMoney(patch.openingBalance),
        updatedAt: new Date().toISOString(),
        version: existing.version + 1,
        syncState: 'LOCAL_SAVED',
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.CUSTOMER_UPDATED,
        entityType: 'CUSTOMER',
        entityId: customerId,
        summary: `Updated profile for ${updated.name}`,
        before: { name: existing.name, phone: existing.phone, openingBalance: existing.openingBalance },
        after: { name: updated.name, phone: updated.phone, openingBalance: updated.openingBalance },
      });
      await commitState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === customerId ? updated : c)),
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void updateCloudCustomer(
          uid,
          customerId,
          {
            name: updated.name,
            phone: updated.phone,
            address: updated.address,
            notes: updated.notes,
            openingBalance: updated.openingBalance,
            version: updated.version,
          },
          audit
        ).catch(() => {});
      }
      showToast('Customer profile updated.');
      return { ok: true, data: updated };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const archiveCustomer = useCallback(
    async (customerId: string): Promise<ActionResult> => {
      const currentOwner = getActiveOwner();
      const existing = dbRef.current.customers.find(
        (c) => c.id === customerId && c.ownerId === currentOwner?.id
      );
      if (!currentOwner || !existing) return { ok: false, error: 'Customer not found.' };
      const now = new Date().toISOString();
      const updated: Customer = {
        ...existing,
        isArchived: true,
        archivedAt: now,
        updatedAt: now,
        version: existing.version + 1,
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.CUSTOMER_ARCHIVED,
        entityType: 'CUSTOMER',
        entityId: customerId,
        summary: `Archived customer ${existing.name}`,
      });
      await commitState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === customerId ? updated : c)),
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void updateCloudCustomer(
          uid,
          customerId,
          {
            isArchived: true,
            archivedAt: now,
            version: updated.version,
          },
          audit
        ).catch(() => {});
      }
      showToast(`"${existing.name}" archived.`, 'info');
      return { ok: true };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const restoreCustomer = useCallback(
    async (customerId: string): Promise<ActionResult> => {
      const currentOwner = getActiveOwner();
      const existing = dbRef.current.customers.find(
        (c) => c.id === customerId && c.ownerId === currentOwner?.id
      );
      if (!currentOwner || !existing) return { ok: false, error: 'Customer not found.' };
      const updated: Customer = {
        ...existing,
        isArchived: false,
        archivedAt: null,
        updatedAt: new Date().toISOString(),
        version: existing.version + 1,
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.CUSTOMER_RESTORED,
        entityType: 'CUSTOMER',
        entityId: customerId,
        summary: `Restored customer ${existing.name}`,
      });
      await commitState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === customerId ? updated : c)),
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void updateCloudCustomer(
          uid,
          customerId,
          {
            isArchived: false,
            archivedAt: null,
            version: updated.version,
          },
          audit
        ).catch(() => {});
      }
      showToast(`"${existing.name}" restored.`);
      return { ok: true };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const recordTransaction: NootBookContextValue['recordTransaction'] = useCallback(
    async (params) => {
      const currentOwner = getActiveOwner();
      if (!currentOwner) return { ok: false, error: 'Sign in first.' };
      const customer = dbRef.current.customers.find(
        (c) => c.id === params.customerId && c.ownerId === currentOwner.id
      );
      if (!customer) return { ok: false, error: 'Select a valid customer.' };
      const amount = roundMoney(params.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'Amount must be greater than zero.' };
      }

      const idemKey = params.idempotencyKey || generateUuid();
      if (
        dbRef.current.transactions.some(
          (tx) => tx.ownerId === currentOwner.id && tx.idempotencyKey === idemKey
        )
      ) {
        return { ok: false, error: 'Duplicate submission blocked. Transaction already recorded.' };
      }

      const now = new Date().toISOString();
      let receiptNumber = generateReceiptNumber(params.date);
      while (dbRef.current.transactions.some((tx) => tx.receiptNumber === receiptNumber)) {
        receiptNumber = generateReceiptNumber(params.date);
      }

      const tx: LedgerTransaction = {
        id: generateUuid(),
        ownerId: currentOwner.id,
        customerId: customer.id,
        type: params.type,
        amount,
        paymentMethod:
          params.type === TransactionType.CREDIT_ENTRY ||
          params.type === TransactionType.CHARGE ||
          params.type === TransactionType.ADJUSTMENT_ADD ||
          params.type === TransactionType.ADJUSTMENT_SUB
            ? PaymentMethod.NONE
            : params.paymentMethod,
        referenceNumber: params.referenceNumber.trim(),
        receiptNumber,
        date: params.date,
        time: params.time,
        notes: params.notes.trim(),
        idempotencyKey: idemKey,
        isReversed: false,
        reversedById: null,
        reversalOfId: null,
        reversalReason: '',
        createdAt: now,
        updatedAt: now,
        version: 1,
        syncState: 'LOCAL_SAVED',
      };

      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.TRANSACTION_CREATED,
        entityType: 'TRANSACTION',
        entityId: tx.id,
        summary: `Recorded ${tx.type} of ${currentOwner.currencySymbol}${tx.amount} for ${customer.name} (${tx.receiptNumber})`,
        after: { receiptNumber: tx.receiptNumber, type: tx.type, amount: tx.amount, customerId: customer.id },
      });

      await commitState((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void createCloudTransaction(uid, tx, audit).catch(() => {});
      }
      showToast(`Saved ${tx.receiptNumber}.`);
      return { ok: true, data: tx };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const editTransaction: NootBookContextValue['editTransaction'] = useCallback(
    async (params) => {
      const currentOwner = getActiveOwner();
      const existing = dbRef.current.transactions.find(
        (t) => t.id === params.txId && t.ownerId === currentOwner?.id
      );
      if (!currentOwner || !existing) return { ok: false, error: 'Entry not found.' };
      if (existing.isReversed || existing.type === TransactionType.REVERSAL) {
        return { ok: false, error: 'Reversed entries cannot be edited.' };
      }
      const cleanAmount = roundMoney(params.amount);
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
        return { ok: false, error: 'Amount must be greater than zero.' };
      }
      const cleanReason = params.reason.trim() || 'Edited entry details';
      const now = new Date().toISOString();
      const updated: LedgerTransaction = {
        ...existing,
        amount: cleanAmount,
        paymentMethod:
          existing.type === TransactionType.CREDIT_ENTRY ||
          existing.type === TransactionType.CHARGE ||
          existing.type === TransactionType.ADJUSTMENT_ADD ||
          existing.type === TransactionType.ADJUSTMENT_SUB
            ? PaymentMethod.NONE
            : params.paymentMethod,
        referenceNumber: params.referenceNumber.trim(),
        date: params.date,
        time: params.time,
        notes: params.notes.trim(),
        updatedAt: now,
        version: existing.version + 1,
      };
      const customer = dbRef.current.customers.find(
        (c) => c.id === existing.customerId && c.ownerId === currentOwner.id
      );
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.TRANSACTION_EDITED,
        entityType: 'TRANSACTION',
        entityId: updated.id,
        summary: `Edited ${existing.receiptNumber} (${customer?.name || 'Customer'})`,
        reason: cleanReason,
        before: {
          amount: existing.amount,
          date: existing.date,
          time: existing.time,
          paymentMethod: existing.paymentMethod,
          notes: existing.notes,
        },
        after: {
          amount: updated.amount,
          date: updated.date,
          time: updated.time,
          paymentMethod: updated.paymentMethod,
          notes: updated.notes,
        },
      });
      await commitState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === existing.id ? updated : t)),
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void updateCloudTransaction(
          uid,
          existing.id,
          {
            amount: updated.amount,
            paymentMethod: updated.paymentMethod,
            referenceNumber: updated.referenceNumber,
            date: updated.date,
            time: updated.time,
            notes: updated.notes,
            version: updated.version,
          },
          audit
        ).catch(() => {});
      }
      showToast(`Updated ${existing.receiptNumber}.`);
      return { ok: true, data: updated };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const reverseTransaction = useCallback(
    async (txId: string, reason: string): Promise<ActionResult> => {
      const currentOwner = getActiveOwner();
      const original = dbRef.current.transactions.find(
        (t) => t.id === txId && t.ownerId === currentOwner?.id
      );
      if (!currentOwner || !original) return { ok: false, error: 'Transaction not found.' };
      if (original.isReversed) return { ok: false, error: 'This transaction is already reversed.' };
      if (original.type === TransactionType.REVERSAL) {
        return { ok: false, error: 'Cannot reverse a reversal entry.' };
      }
      const cleanReason = reason.trim();
      if (cleanReason.length < 3) {
        return { ok: false, error: 'Please provide a brief reason for reversal.' };
      }

      const now = new Date().toISOString();
      const reversalId = generateUuid();
      const reversalTx: LedgerTransaction = {
        id: reversalId,
        ownerId: currentOwner.id,
        customerId: original.customerId,
        type: TransactionType.REVERSAL,
        amount: original.amount,
        paymentMethod: PaymentMethod.NONE,
        referenceNumber: original.receiptNumber,
        receiptNumber: generateReceiptNumber(now.slice(0, 10)),
        date: now.slice(0, 10),
        time: now.slice(11, 16),
        notes: `Reversal of ${original.receiptNumber}: ${cleanReason}`,
        idempotencyKey: `REV-${original.id}`,
        isReversed: false,
        reversedById: null,
        reversalOfId: original.id,
        reversalReason: cleanReason,
        createdAt: now,
        updatedAt: now,
        version: 1,
        syncState: 'LOCAL_SAVED',
      };

      const updatedOriginal: LedgerTransaction = {
        ...original,
        isReversed: true,
        reversedById: reversalId,
        reversalReason: cleanReason,
        updatedAt: now,
        version: original.version + 1,
      };

      const customer = dbRef.current.customers.find(
        (c) => c.id === original.customerId && c.ownerId === currentOwner.id
      );
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.TRANSACTION_REVERSED,
        entityType: 'TRANSACTION',
        entityId: original.id,
        summary: `Reversed ${original.receiptNumber} (${customer?.name || 'Customer'}) via ${reversalTx.receiptNumber}`,
        reason: cleanReason,
        before: { receiptNumber: original.receiptNumber, amount: original.amount, type: original.type },
        after: { reversalReceipt: reversalTx.receiptNumber, isReversed: true },
      });

      await commitState((prev) => ({
        ...prev,
        transactions: [
          reversalTx,
          ...prev.transactions.map((t) => (t.id === original.id ? updatedOriginal : t)),
        ],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void reverseCloudTransaction(
          uid,
          original.id,
          {
            isReversed: true,
            reversedById: reversalId,
            reversalReason: cleanReason,
            version: updatedOriginal.version,
          },
          reversalTx,
          undefined,
          audit
        ).catch(() => {});
      }
      showToast(`Reversed ${original.receiptNumber}.`, 'info');
      return { ok: true };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const correctTransaction: NootBookContextValue['correctTransaction'] = useCallback(
    async (params) => {
      const currentOwner = getActiveOwner();
      const original = dbRef.current.transactions.find(
        (t) => t.id === params.originalTxId && t.ownerId === currentOwner?.id
      );
      if (!currentOwner || !original) return { ok: false, error: 'Original transaction not found.' };
      if (original.isReversed || original.type === TransactionType.REVERSAL) {
        return { ok: false, error: 'Only active transactions can be corrected.' };
      }
      const cleanReason = params.reason.trim();
      if (cleanReason.length < 3) {
        return { ok: false, error: 'Please explain the correction reason.' };
      }
      const newAmount = roundMoney(params.amount);
      if (!Number.isFinite(newAmount) || newAmount <= 0) {
        return { ok: false, error: 'Corrected amount must be greater than zero.' };
      }

      const now = new Date().toISOString();
      const reversalId = generateUuid();
      const reversalTx: LedgerTransaction = {
        id: reversalId,
        ownerId: currentOwner.id,
        customerId: original.customerId,
        type: TransactionType.REVERSAL,
        amount: original.amount,
        paymentMethod: PaymentMethod.NONE,
        referenceNumber: original.receiptNumber,
        receiptNumber: generateReceiptNumber(now.slice(0, 10)),
        date: now.slice(0, 10),
        time: now.slice(11, 16),
        notes: `Correction reversal of ${original.receiptNumber}: ${cleanReason}`,
        idempotencyKey: `CORR-REV-${original.id}`,
        isReversed: false,
        reversedById: null,
        reversalOfId: original.id,
        reversalReason: cleanReason,
        createdAt: now,
        updatedAt: now,
        version: 1,
        syncState: 'LOCAL_SAVED',
      };

      const replacementTx: LedgerTransaction = {
        id: generateUuid(),
        ownerId: currentOwner.id,
        customerId: original.customerId,
        type: params.type,
        amount: newAmount,
        paymentMethod:
          params.type === TransactionType.CHARGE ||
          params.type === TransactionType.ADJUSTMENT_ADD ||
          params.type === TransactionType.ADJUSTMENT_SUB
            ? PaymentMethod.NONE
            : params.paymentMethod,
        referenceNumber: params.referenceNumber.trim(),
        receiptNumber: generateReceiptNumber(params.date),
        date: params.date,
        time: params.time,
        notes: params.notes.trim() || `Corrected from ${original.receiptNumber}`,
        idempotencyKey: generateUuid(),
        isReversed: false,
        reversedById: null,
        reversalOfId: null,
        reversalReason: '',
        createdAt: now,
        updatedAt: now,
        version: 1,
        syncState: 'LOCAL_SAVED',
      };

      const updatedOriginal: LedgerTransaction = {
        ...original,
        isReversed: true,
        reversedById: reversalId,
        reversalReason: `Corrected via ${replacementTx.receiptNumber}: ${cleanReason}`,
        updatedAt: now,
        version: original.version + 1,
      };

      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.TRANSACTION_CORRECTED,
        entityType: 'TRANSACTION',
        entityId: replacementTx.id,
        summary: `Corrected ${original.receiptNumber} → ${replacementTx.receiptNumber}`,
        reason: cleanReason,
        before: { receipt: original.receiptNumber, amount: original.amount, type: original.type },
        after: { receipt: replacementTx.receiptNumber, amount: replacementTx.amount, type: replacementTx.type },
      });

      await commitState((prev) => ({
        ...prev,
        transactions: [
          replacementTx,
          reversalTx,
          ...prev.transactions.map((t) => (t.id === original.id ? updatedOriginal : t)),
        ],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void reverseCloudTransaction(
          uid,
          original.id,
          {
            isReversed: true,
            reversedById: reversalId,
            reversalReason: updatedOriginal.reversalReason,
            version: updatedOriginal.version,
          },
          reversalTx,
          replacementTx,
          audit
        ).catch(() => {});
      }
      showToast(`Corrected via new receipt ${replacementTx.receiptNumber}.`);
      return { ok: true, data: replacementTx };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const addServiceRecord: NootBookContextValue['addServiceRecord'] = useCallback(
    async ({ customerId, type, title, description, priority }) => {
      const currentOwner = getActiveOwner();
      if (!currentOwner) return { ok: false, error: 'Sign in first.' };
      if (!title.trim()) return { ok: false, error: 'Title is required.' };
      const customerExists = dbRef.current.customers.some(
        (c) => c.id === customerId && c.ownerId === currentOwner.id
      );
      if (!customerExists) return { ok: false, error: 'Customer not found.' };
      const now = new Date().toISOString();
      const record: ServiceRecord = {
        id: generateUuid(),
        ownerId: currentOwner.id,
        customerId,
        type,
        title: title.trim(),
        description: description.trim(),
        priority,
        status: ServiceStatus.OPEN,
        resolutionNotes: '',
        createdAt: now,
        updatedAt: now,
        resolvedAt: null,
        version: 1,
        syncState: 'LOCAL_SAVED',
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.SERVICE_CREATED,
        entityType: 'SERVICE_RECORD',
        entityId: record.id,
        summary: `Logged ${type}: ${record.title}`,
      });
      await commitState((prev) => ({
        ...prev,
        service_records: [record, ...prev.service_records],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void createCloudServiceRecord(uid, record, audit).catch(() => {});
      }
      showToast('Service record saved.');
      return { ok: true, data: record };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const updateServiceRecord: NootBookContextValue['updateServiceRecord'] = useCallback(
    async (recordId, patch) => {
      const currentOwner = getActiveOwner();
      const existing = dbRef.current.service_records.find(
        (r) => r.id === recordId && r.ownerId === currentOwner?.id
      );
      if (!currentOwner || !existing) return { ok: false, error: 'Service record not found.' };
      const now = new Date().toISOString();
      const updated: ServiceRecord = {
        ...existing,
        status: patch.status,
        priority: patch.priority || existing.priority,
        resolutionNotes: patch.resolutionNotes.trim(),
        resolvedAt: patch.status === ServiceStatus.RESOLVED ? now : null,
        updatedAt: now,
        version: existing.version + 1,
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.SERVICE_UPDATED,
        entityType: 'SERVICE_RECORD',
        entityId: recordId,
        summary: `Updated service record "${existing.title}" to ${patch.status}`,
      });
      await commitState((prev) => ({
        ...prev,
        service_records: prev.service_records.map((r) => (r.id === recordId ? updated : r)),
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void updateCloudServiceRecord(
          uid,
          recordId,
          {
            status: updated.status,
            priority: updated.priority,
            resolutionNotes: updated.resolutionNotes,
            resolvedAt: updated.resolvedAt,
            version: updated.version,
          },
          audit
        ).catch(() => {});
      }
      showToast('Service record updated.');
      return { ok: true };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const addReminder: NootBookContextValue['addReminder'] = useCallback(
    async ({ customerId, title, notes, dueDate, dueTime }) => {
      const currentOwner = getActiveOwner();
      if (!currentOwner) return { ok: false, error: 'Sign in first.' };
      if (!title.trim()) return { ok: false, error: 'Reminder title is required.' };
      if (!dueDate) return { ok: false, error: 'Select a due date.' };
      const customerExists = dbRef.current.customers.some(
        (c) => c.id === customerId && c.ownerId === currentOwner.id
      );
      if (!customerExists) return { ok: false, error: 'Customer not found.' };
      const now = new Date().toISOString();
      const reminder: Reminder = {
        id: generateUuid(),
        ownerId: currentOwner.id,
        customerId,
        title: title.trim(),
        notes: notes.trim(),
        dueDate,
        dueTime: dueTime || '10:00',
        status: ReminderStatus.PENDING,
        createdAt: now,
        updatedAt: now,
        version: 1,
        syncState: 'LOCAL_SAVED',
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.REMINDER_CREATED,
        entityType: 'REMINDER',
        entityId: reminder.id,
        summary: `Added reminder "${reminder.title}" for ${dueDate}`,
      });
      await commitState((prev) => ({
        ...prev,
        reminders: [reminder, ...prev.reminders],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void createCloudReminder(uid, reminder, audit).catch(() => {});
      }
      showToast('Reminder scheduled.');
      return { ok: true, data: reminder };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const updateReminderStatus: NootBookContextValue['updateReminderStatus'] = useCallback(
    async (reminderId, status) => {
      const currentOwner = getActiveOwner();
      const existing = dbRef.current.reminders.find(
        (r) => r.id === reminderId && r.ownerId === currentOwner?.id
      );
      if (!currentOwner || !existing) return { ok: false, error: 'Reminder not found.' };
      const updated: Reminder = {
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
        version: existing.version + 1,
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.REMINDER_UPDATED,
        entityType: 'REMINDER',
        entityId: reminderId,
        summary: `Marked reminder "${existing.title}" as ${status}`,
      });
      await commitState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) => (r.id === reminderId ? updated : r)),
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void updateCloudReminder(
          uid,
          reminderId,
          {
            status: updated.status,
            title: updated.title,
            notes: updated.notes,
            dueDate: updated.dueDate,
            dueTime: updated.dueTime,
            version: updated.version,
          },
          audit
        ).catch(() => {});
      }
      showToast(`Reminder marked ${status.toLowerCase()}.`, 'info');
      return { ok: true };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const logMessageIntent: NootBookContextValue['logMessageIntent'] = useCallback(
    async ({ customerId, channel, recipientPhone, messageType, messageBody }) => {
      const currentOwner = getActiveOwner();
      if (!currentOwner) return;
      const entry: MessageLog = {
        id: generateUuid(),
        ownerId: currentOwner.id,
        customerId,
        channel,
        recipientPhone,
        messageType,
        messageBody,
        language,
        sentAt: new Date().toISOString(),
        version: 1,
        syncState: 'LOCAL_SAVED',
      };
      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.MESSAGE_LOGGED,
        entityType: 'MESSAGE',
        entityId: entry.id,
        summary: `Opened ${channel} message composer for ${recipientPhone}`,
      });
      await commitState((prev) => ({
        ...prev,
        message_logs: [entry, ...prev.message_logs],
        audit_logs: [audit, ...prev.audit_logs],
      }));
      const uid = getActiveCloudUid();
      if (uid) {
        void createCloudMessageLog(uid, entry, audit).catch(() => {});
      }
    },
    [commitState, getActiveCloudUid, getActiveOwner, language]
  );

  const exportBackupJson = useCallback(() => {
    const currentOwner = getActiveOwner();
    if (!currentOwner) return;
    // Export ONLY the logged-in owner's isolated records
    const scopedState: DatabaseState = {
      users: [currentOwner],
      customers: dbRef.current.customers.filter((c) => c.ownerId === currentOwner.id),
      transactions: dbRef.current.transactions.filter((tx) => tx.ownerId === currentOwner.id),
      service_records: dbRef.current.service_records.filter((r) => r.ownerId === currentOwner.id),
      reminders: dbRef.current.reminders.filter((r) => r.ownerId === currentOwner.id),
      message_logs: dbRef.current.message_logs.filter((m) => m.ownerId === currentOwner.id),
      audit_logs: dbRef.current.audit_logs.filter((a) => a.ownerId === currentOwner.id),
    };
    const payload = createBackupPayload(scopedState);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeShop = (currentOwner.username || 'owner').replace(/[^a-z0-9_-]/gi, '_');
    a.download = `NOOT_BOOK_${safeShop}_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    const audit = buildAuditEntry({
      ownerId: currentOwner.id,
      action: AuditAction.BACKUP_EXPORTED,
      entityType: 'BACKUP',
      entityId: generateUuid(),
      summary: `Exported isolated backup (${payload.customers.length} customers, ${payload.transactions.length} transactions)`,
    });
    void commitState((prev) => ({
      ...prev,
      audit_logs: [audit, ...prev.audit_logs],
    }));
    showToast('Account backup JSON downloaded.');
  }, [commitState, getActiveOwner, showToast]);

  const restoreFromBackup = useCallback(
    async (backup: NootBookBackupPayload, mode: 'merge' | 'replace'): Promise<ActionResult> => {
      const currentOwner = getActiveOwner();
      if (!currentOwner) return { ok: false, error: 'Sign in first to restore your backup.' };

      // Scope restored records strictly to the current owner so accounts never mix
      const scopedIncoming: NootBookBackupPayload = {
        ...backup,
        users: [currentOwner],
        customers: backup.customers.map((c) => ({ ...c, ownerId: currentOwner.id })),
        transactions: backup.transactions.map((tx) => ({ ...tx, ownerId: currentOwner.id })),
        service_records: backup.service_records.map((r) => ({ ...r, ownerId: currentOwner.id })),
        reminders: backup.reminders.map((r) => ({ ...r, ownerId: currentOwner.id })),
        message_logs: backup.message_logs.map((m) => ({ ...m, ownerId: currentOwner.id })),
        audit_logs: backup.audit_logs.map((a) => ({ ...a, ownerId: currentOwner.id })),
      };

      const ownerCurrentSlice: DatabaseState = {
        users: [currentOwner],
        customers: dbRef.current.customers.filter((c) => c.ownerId === currentOwner.id),
        transactions: dbRef.current.transactions.filter((tx) => tx.ownerId === currentOwner.id),
        service_records: dbRef.current.service_records.filter((r) => r.ownerId === currentOwner.id),
        reminders: dbRef.current.reminders.filter((r) => r.ownerId === currentOwner.id),
        message_logs: dbRef.current.message_logs.filter((m) => m.ownerId === currentOwner.id),
        audit_logs: dbRef.current.audit_logs.filter((a) => a.ownerId === currentOwner.id),
      };

      const mergedOwnerSlice = mergeBackupState(ownerCurrentSlice, scopedIncoming, mode);

      const audit = buildAuditEntry({
        ownerId: currentOwner.id,
        action: AuditAction.BACKUP_RESTORED,
        entityType: 'BACKUP',
        entityId: generateUuid(),
        summary: `Restored backup for @${currentOwner.username} in ${mode} mode (${scopedIncoming.customers.length} customers, ${scopedIncoming.transactions.length} transactions)`,
      });

      // Preserve ALL other owners and their records on this device completely untouched
      await commitState((prev) => ({
        users: prev.users,
        customers: [
          ...prev.customers.filter((c) => c.ownerId !== currentOwner.id),
          ...mergedOwnerSlice.customers,
        ],
        transactions: [
          ...prev.transactions.filter((tx) => tx.ownerId !== currentOwner.id),
          ...mergedOwnerSlice.transactions,
        ],
        service_records: [
          ...prev.service_records.filter((r) => r.ownerId !== currentOwner.id),
          ...mergedOwnerSlice.service_records,
        ],
        reminders: [
          ...prev.reminders.filter((r) => r.ownerId !== currentOwner.id),
          ...mergedOwnerSlice.reminders,
        ],
        message_logs: [
          ...prev.message_logs.filter((m) => m.ownerId !== currentOwner.id),
          ...mergedOwnerSlice.message_logs,
        ],
        audit_logs: [
          audit,
          ...prev.audit_logs.filter((a) => a.ownerId !== currentOwner.id),
          ...mergedOwnerSlice.audit_logs,
        ],
      }));

      // Also push restored records to the signed-in owner's isolated cloud subcollections
      const uid = getActiveCloudUid();
      if (uid) {
        void batchUploadScopedRecords(uid, {
          customers: mergedOwnerSlice.customers.map((c) => ({ ...c, ownerId: uid })),
          transactions: mergedOwnerSlice.transactions.map((t) => ({ ...t, ownerId: uid })),
          service_records: mergedOwnerSlice.service_records.map((r) => ({ ...r, ownerId: uid })),
          reminders: mergedOwnerSlice.reminders.map((r) => ({ ...r, ownerId: uid })),
          message_logs: mergedOwnerSlice.message_logs.map((m) => ({ ...m, ownerId: uid })),
          audit_logs: [audit, ...mergedOwnerSlice.audit_logs.map((a) => ({ ...a, ownerId: uid }))],
        }).catch(() => {});
      }

      showToast(`Backup restored safely (${mode}).`);
      return { ok: true };
    },
    [commitState, getActiveCloudUid, getActiveOwner, showToast]
  );

  const value: NootBookContextValue = {
    ready,
    owner,
    hasAnyAccount,
    legacyOwner,
    isLocked,
    isLoggedOut,
    isOnline,
    isCloudUser,
    cloudConnected,
    authSetupNeeded,
    firebaseConsoleAuthUrl: FIREBASE_CONSOLE_AUTH_URL,
    unmigratedLocalCount,
    language,
    theme,
    t,
    customers: ownerCustomers,
    transactions: ownerTransactions,
    serviceRecords: ownerServiceRecords,
    reminders: ownerReminders,
    messageLogs: ownerMessageLogs,
    auditLogs: ownerAuditLogs,
    customerSummaries,
    toast,
    clearToast,
    showToast,
    createAccount,
    upgradeLegacyOwner,
    loginWithCredentials,
    resetPasswordWithRecoveryKey,
    changePassword,
    migrateLocalRecordsToCloud,
    updateOwnerSettings,
    setPinLock,
    lockApp,
    unlockWithPin,
    logout,
    addCustomer,
    updateCustomer,
    archiveCustomer,
    restoreCustomer,
    recordTransaction,
    editTransaction,
    reverseTransaction,
    correctTransaction,
    addServiceRecord,
    updateServiceRecord,
    addReminder,
    updateReminderStatus,
    logMessageIntent,
    exportBackupJson,
    restoreFromBackup,
    setLanguage,
    toggleTheme,
  };

  return <NootBookContext.Provider value={value}>{children}</NootBookContext.Provider>;
}

export function useNootBook(): NootBookContextValue {
  const ctx = useContext(NootBookContext);
  if (!ctx) {
    throw new Error('useNootBook must be used inside NootBookProvider');
  }
  return ctx;
}
