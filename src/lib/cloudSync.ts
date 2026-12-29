import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import {
  AuditLog,
  Customer,
  LanguageCode,
  LedgerTransaction,
  MessageLog,
  OwnerUser,
  Reminder,
  ServiceRecord,
  ThemeMode,
} from '../types/nootbook';
import {
  FIREBASE_CONSOLE_AUTH_URL,
  OperationType,
  auth,
  computeLoginHash,
  db,
  generateOpaqueAuthEmail,
  handleFirestoreError,
  isEmailPasswordDisabledError,
} from './firebase';
import { normalizeMobile, normalizeUsername } from './security';

function toIso(value: unknown, fallback = new Date().toISOString()): string {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return fallback;
}

function toOptIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return toIso(value);
}

function clip(value: string | null | undefined, maxLen: number): string {
  if (!value) return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function clipOpt(value: string | null | undefined, maxLen: number): string | null {
  if (value === null || value === undefined) return null;
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function toOwnerCloudDoc(owner: OwnerUser, isCreate: boolean): Record<string, unknown> {
  const cleanUsername = normalizeUsername(owner.username || 'owner');
  const base: Record<string, unknown> = {
    id: owner.id,
    displayName: clip(owner.displayName.trim() || 'Owner', 120),
    businessSubtitle: clip((owner.businessSubtitle || owner.shopName || 'NOOT BOOK').trim(), 160),
    shopName: clip((owner.shopName || owner.businessSubtitle || 'NOOT BOOK').trim(), 120),
    shopAddress: clip(owner.shopAddress || '', 400),
    username: cleanUsername.length >= 3 ? cleanUsername.slice(0, 64) : `nb_${cleanUsername}`.slice(0, 64),
    phone: clip(normalizeMobile(owner.phone || ''), 20),
    email: clip(owner.email || '', 160),
    smsSenderId: clip((owner.smsSenderId || '').toUpperCase().replace(/[^A-Z0-9-]/g, ''), 16),
    currencySymbol: clip(owner.currencySymbol || '₹', 8),
    language: owner.language === 'as' || owner.language === 'hi' ? owner.language : 'en',
    theme: owner.theme === 'dark' ? 'dark' : 'light',
    pinEnabled: Boolean(owner.pinEnabled),
    pinHash: clip(owner.pinHash || '', 128),
    pinSalt: clip(owner.pinSalt || '', 128),
    biometricEnabled: Boolean(owner.biometricEnabled),
    notificationsEnabled: Boolean(owner.notificationsEnabled),
    version: Math.max(1, Number(owner.version || 1)),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

function fromOwnerCloudDoc(uid: string, raw: Record<string, unknown>): OwnerUser {
  return {
    id: uid,
    displayName: String(raw.displayName || 'Owner'),
    businessSubtitle: String(raw.businessSubtitle || raw.shopName || 'NOOT BOOK'),
    shopName: String(raw.shopName || raw.businessSubtitle || 'NOOT BOOK'),
    shopAddress: String(raw.shopAddress || ''),
    username: String(raw.username || ''),
    phone: String(raw.phone || ''),
    email: String(raw.email || ''),
    smsSenderId: String(raw.smsSenderId || ''),
    currencySymbol: String(raw.currencySymbol || '₹'),
    language: raw.language === 'as' || raw.language === 'hi' ? raw.language : 'en',
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    pinEnabled: Boolean(raw.pinEnabled),
    pinHash: String(raw.pinHash || ''),
    pinSalt: String(raw.pinSalt || ''),
    biometricEnabled: Boolean(raw.biometricEnabled),
    notificationsEnabled: Boolean(raw.notificationsEnabled),
    version: Number(raw.version || 1),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function toCustomerCloudDoc(uid: string, c: Customer, isCreate: boolean): Record<string, unknown> {
  const cleanPhone = clip(c.phone.trim(), 25);
  const validPhone = cleanPhone.length >= 7 ? cleanPhone : cleanPhone.padEnd(7, '0');
  const docData: Record<string, unknown> = {
    id: c.id,
    ownerId: uid,
    name: clip(c.name.trim() || 'Customer', 120),
    phone: validPhone,
    address: clip(c.address || '', 400),
    notes: clip(c.notes || '', 1000),
    openingBalance: Number.isFinite(c.openingBalance) ? c.openingBalance : 0,
    isArchived: Boolean(c.isArchived),
    archivedAt: c.archivedAt ? clipOpt(c.archivedAt, 64) : null,
    version: Math.max(1, Number(c.version || 1)),
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    docData.createdAt = serverTimestamp();
  }
  return docData;
}

function fromCustomerCloudDoc(raw: Record<string, unknown>): Customer {
  return {
    id: String(raw.id),
    ownerId: String(raw.ownerId),
    name: String(raw.name || ''),
    phone: String(raw.phone || ''),
    address: String(raw.address || ''),
    notes: String(raw.notes || ''),
    openingBalance: Number(raw.openingBalance || 0),
    isArchived: Boolean(raw.isArchived),
    archivedAt: toOptIso(raw.archivedAt),
    version: Number(raw.version || 1),
    syncState: 'SYNCED',
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function toTransactionCloudDoc(
  uid: string,
  tx: LedgerTransaction,
  isCreate: boolean
): Record<string, unknown> {
  const cleanDate = tx.date && tx.date.length === 10 ? tx.date : new Date().toISOString().slice(0, 10);
  const cleanTime = tx.time && tx.time.length >= 4 && tx.time.length <= 8 ? tx.time : '00:00';
  const cleanReceipt =
    tx.receiptNumber && tx.receiptNumber.length >= 4 ? clip(tx.receiptNumber, 64) : `NB-${cleanDate.replace(/-/g, '')}-0000`;
  const docData: Record<string, unknown> = {
    id: tx.id,
    ownerId: uid,
    customerId: tx.customerId,
    type: tx.type,
    amount: Math.max(0.01, Number(tx.amount)),
    paymentMethod: tx.paymentMethod,
    referenceNumber: clip(tx.referenceNumber || '', 120),
    receiptNumber: cleanReceipt,
    date: cleanDate,
    time: cleanTime,
    notes: clip(tx.notes || '', 1000),
    idempotencyKey: clip(tx.idempotencyKey || tx.id, 128),
    isReversed: Boolean(tx.isReversed),
    reversedById: clipOpt(tx.reversedById, 128),
    reversalOfId: clipOpt(tx.reversalOfId, 128),
    reversalReason: clip(tx.reversalReason || '', 500),
    version: Math.max(1, Number(tx.version || 1)),
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    docData.createdAt = serverTimestamp();
  }
  return docData;
}

function fromTransactionCloudDoc(raw: Record<string, unknown>): LedgerTransaction {
  return {
    id: String(raw.id),
    ownerId: String(raw.ownerId),
    customerId: String(raw.customerId),
    type: raw.type as LedgerTransaction['type'],
    amount: Number(raw.amount || 0),
    paymentMethod: raw.paymentMethod as LedgerTransaction['paymentMethod'],
    referenceNumber: String(raw.referenceNumber || ''),
    receiptNumber: String(raw.receiptNumber || ''),
    date: String(raw.date || ''),
    time: String(raw.time || ''),
    notes: String(raw.notes || ''),
    idempotencyKey: String(raw.idempotencyKey || raw.id),
    isReversed: Boolean(raw.isReversed),
    reversedById: raw.reversedById ? String(raw.reversedById) : null,
    reversalOfId: raw.reversalOfId ? String(raw.reversalOfId) : null,
    reversalReason: String(raw.reversalReason || ''),
    version: Number(raw.version || 1),
    syncState: 'SYNCED',
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function toServiceCloudDoc(
  uid: string,
  r: ServiceRecord,
  isCreate: boolean
): Record<string, unknown> {
  const docData: Record<string, unknown> = {
    id: r.id,
    ownerId: uid,
    customerId: r.customerId,
    type: r.type,
    title: clip(r.title.trim() || 'Service Note', 200),
    description: clip(r.description || '', 1500),
    priority: r.priority,
    status: r.status,
    resolutionNotes: clip(r.resolutionNotes || '', 1000),
    resolvedAt: clipOpt(r.resolvedAt, 64),
    version: Math.max(1, Number(r.version || 1)),
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    docData.createdAt = serverTimestamp();
  }
  return docData;
}

function fromServiceCloudDoc(raw: Record<string, unknown>): ServiceRecord {
  return {
    id: String(raw.id),
    ownerId: String(raw.ownerId),
    customerId: String(raw.customerId),
    type: raw.type as ServiceRecord['type'],
    title: String(raw.title || ''),
    description: String(raw.description || ''),
    priority: raw.priority as ServiceRecord['priority'],
    status: raw.status as ServiceRecord['status'],
    resolutionNotes: String(raw.resolutionNotes || ''),
    resolvedAt: toOptIso(raw.resolvedAt),
    version: Number(raw.version || 1),
    syncState: 'SYNCED',
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function toReminderCloudDoc(
  uid: string,
  r: Reminder,
  isCreate: boolean
): Record<string, unknown> {
  const cleanDate = r.dueDate && r.dueDate.length === 10 ? r.dueDate : new Date().toISOString().slice(0, 10);
  const cleanTime = r.dueTime && r.dueTime.length >= 4 && r.dueTime.length <= 8 ? r.dueTime : '10:00';
  const docData: Record<string, unknown> = {
    id: r.id,
    ownerId: uid,
    customerId: r.customerId,
    title: clip(r.title.trim() || 'Follow up', 200),
    notes: clip(r.notes || '', 1000),
    dueDate: cleanDate,
    dueTime: cleanTime,
    status: r.status,
    version: Math.max(1, Number(r.version || 1)),
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    docData.createdAt = serverTimestamp();
  }
  return docData;
}

function fromReminderCloudDoc(raw: Record<string, unknown>): Reminder {
  return {
    id: String(raw.id),
    ownerId: String(raw.ownerId),
    customerId: String(raw.customerId),
    title: String(raw.title || ''),
    notes: String(raw.notes || ''),
    dueDate: String(raw.dueDate || ''),
    dueTime: String(raw.dueTime || '10:00'),
    status: raw.status as Reminder['status'],
    version: Number(raw.version || 1),
    syncState: 'SYNCED',
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function toMessageLogCloudDoc(uid: string, m: MessageLog): Record<string, unknown> {
  return {
    id: m.id,
    ownerId: uid,
    customerId: m.customerId,
    channel: m.channel,
    recipientPhone: clip(m.recipientPhone || '', 25),
    messageType: m.messageType,
    messageBody: clip(m.messageBody || '', 3000),
    language: m.language === 'as' || m.language === 'hi' ? m.language : 'en',
    sentAt: clip(m.sentAt || new Date().toISOString(), 64),
    version: Math.max(1, Number(m.version || 1)),
    syncState: 'SYNCED',
    createdAt: serverTimestamp(),
  };
}

function fromMessageLogCloudDoc(raw: Record<string, unknown>): MessageLog {
  return {
    id: String(raw.id),
    ownerId: String(raw.ownerId),
    customerId: String(raw.customerId),
    channel: raw.channel as MessageLog['channel'],
    recipientPhone: String(raw.recipientPhone || ''),
    messageType: raw.messageType as MessageLog['messageType'],
    messageBody: String(raw.messageBody || ''),
    language: raw.language === 'as' || raw.language === 'hi' ? raw.language : 'en',
    sentAt: toIso(raw.sentAt),
    version: Number(raw.version || 1),
    syncState: 'SYNCED',
  };
}

function toAuditLogCloudDoc(uid: string, a: AuditLog): Record<string, unknown> {
  return {
    id: a.id,
    ownerId: uid,
    action: clip(a.action, 64),
    entityType: a.entityType,
    entityId: clip(a.entityId || '', 128),
    summary: clip(a.summary || '', 500),
    reason: clip(a.reason || '', 500),
    beforeSnapshot: clipOpt(a.beforeSnapshot, 3950),
    afterSnapshot: clipOpt(a.afterSnapshot, 3950),
    timestamp: clip(a.timestamp || new Date().toISOString(), 64),
    createdAt: serverTimestamp(),
  };
}

function fromAuditLogCloudDoc(raw: Record<string, unknown>): AuditLog {
  return {
    id: String(raw.id),
    ownerId: String(raw.ownerId),
    action: raw.action as AuditLog['action'],
    entityType: raw.entityType as AuditLog['entityType'],
    entityId: String(raw.entityId || ''),
    summary: String(raw.summary || ''),
    reason: String(raw.reason || ''),
    beforeSnapshot: raw.beforeSnapshot ? String(raw.beforeSnapshot) : null,
    afterSnapshot: raw.afterSnapshot ? String(raw.afterSnapshot) : null,
    timestamp: toIso(raw.timestamp),
  };
}

export interface LookupResult {
  found: boolean;
  authKey?: string;
  uid?: string;
}

export async function lookupAuthEmailByIdentifier(identifier: string): Promise<LookupResult> {
  const raw = identifier.trim();
  const normUser = normalizeUsername(raw);
  const normPhone = normalizeMobile(raw);

  const hashesToTry: string[] = [];
  if (normPhone.length >= 10) {
    hashesToTry.push(await computeLoginHash('m', normPhone));
  }
  if (normUser.length >= 3) {
    hashesToTry.push(await computeLoginHash('u', normUser));
  }

  for (const hashId of hashesToTry) {
    const path = `login_index/${hashId}`;
    try {
      const snap = await getDoc(doc(db, 'login_index', hashId));
      if (snap.exists()) {
        const data = snap.data() as { authKey?: string; uid?: string };
        if (data.authKey && data.uid) {
          return { found: true, authKey: data.authKey, uid: data.uid };
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }
  return { found: false };
}

export interface CloudAuthResult<T = void> {
  ok: boolean;
  error?: string;
  authSetupNeeded?: boolean;
  consoleUrl?: string;
  data?: T;
}

export async function registerCloudAccount(params: {
  ownerName: string;
  shopName: string;
  mobile: string;
  username: string;
  password: string;
  language: LanguageCode;
  theme: ThemeMode;
}): Promise<CloudAuthResult<{ owner: OwnerUser }>> {
  const cleanUser = normalizeUsername(params.username);
  const cleanMobile = normalizeMobile(params.mobile);
  const userHash = await computeLoginHash('u', cleanUser);
  const mobileHash = await computeLoginHash('m', cleanMobile);

  // Pre-check uniqueness before creating auth user
  try {
    const [existingUser, existingMobile] = await Promise.all([
      getDoc(doc(db, 'login_index', userHash)),
      getDoc(doc(db, 'login_index', mobileHash)),
    ]);
    if (existingUser.exists()) {
      return { ok: false, error: 'This username is already taken. Choose another username or log in.' };
    }
    if (existingMobile.exists()) {
      return { ok: false, error: 'An account with this mobile number already exists. Please log in instead.' };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      return { ok: false, error: 'Connect to the internet to create a cross-device cloud account.' };
    }
    handleFirestoreError(error, OperationType.GET, `login_index/${userHash}`);
  }

  const authKey = generateOpaqueAuthEmail();
  let createdCred;
  try {
    createdCred = await createUserWithEmailAndPassword(auth, authKey, params.password);
  } catch (error) {
    if (isEmailPasswordDisabledError(error)) {
      return {
        ok: false,
        authSetupNeeded: true,
        consoleUrl: FIREBASE_CONSOLE_AUTH_URL,
        error: 'Enable Email/Password sign-in in Firebase Console to activate cross-device login.',
      };
    }
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/weak-password') {
      return { ok: false, error: 'Password must be at least 6 characters long.' };
    }
    if (code === 'auth/network-request-failed') {
      return { ok: false, error: 'Network error. Check your internet connection and try again.' };
    }
    return { ok: false, error: error instanceof Error ? error.message : 'Unable to create cloud account.' };
  }

  const uid = createdCred.user.uid;
  const nowIso = new Date().toISOString();
  const owner: OwnerUser = {
    id: uid,
    displayName: params.ownerName.trim(),
    shopName: params.shopName.trim(),
    shopAddress: '',
    businessSubtitle: params.shopName.trim(),
    username: cleanUser,
    phone: cleanMobile,
    email: '',
    smsSenderId: '',
    currencySymbol: '₹',
    language: params.language,
    theme: params.theme,
    pinEnabled: false,
    pinHash: '',
    pinSalt: '',
    biometricEnabled: false,
    notificationsEnabled: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    version: 1,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'login_index', userHash), {
      uid,
      authKey,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'login_index', mobileHash), {
      uid,
      authKey,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid), toOwnerCloudDoc(owner, true));
    await batch.commit();
    return { ok: true, data: { owner } };
  } catch (error) {
    // Roll back orphan auth account if Firestore write fails
    try {
      await deleteUser(createdCred.user);
    } catch {
      // ignore cleanup error
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function signInCloudAccount(params: {
  identifier: string;
  password: string;
}): Promise<CloudAuthResult<{ uid: string }>> {
  let lookup: LookupResult;
  try {
    lookup = await lookupAuthEmailByIdentifier(params.identifier);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('unavailable')) {
      return { ok: false, error: 'Internet required to sign in to a cloud account on a new device.' };
    }
    return { ok: false, error: 'Unable to reach account directory. Please try again.' };
  }

  if (!lookup.found || !lookup.authKey) {
    return { ok: false, error: 'Invalid username/mobile number or password.' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, lookup.authKey, params.password);
    return { ok: true, data: { uid: cred.user.uid } };
  } catch (error) {
    if (isEmailPasswordDisabledError(error)) {
      return {
        ok: false,
        authSetupNeeded: true,
        consoleUrl: FIREBASE_CONSOLE_AUTH_URL,
        error: 'Enable Email/Password sign-in in Firebase Console to activate cross-device login.',
      };
    }
    const code = (error as { code?: string })?.code || '';
    if (
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/user-not-found'
    ) {
      return { ok: false, error: 'Invalid username/mobile number or password.' };
    }
    if (code === 'auth/too-many-requests') {
      return { ok: false, error: 'Too many failed attempts. Please wait a minute and try again.' };
    }
    if (code === 'auth/network-request-failed') {
      return { ok: false, error: 'Network error. Check your internet connection and try again.' };
    }
    return { ok: false, error: 'Unable to sign in. Please verify your details.' };
  }
}

export async function signOutCloud(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore signOut failure
  }
}

export async function changeCloudPassword(
  currentPassword: string,
  newPassword: string
): Promise<CloudAuthResult> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    return { ok: false, error: 'Sign in with your cloud account first.' };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters long.' };
  }
  try {
    const cred = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, newPassword);
    return { ok: true };
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    return { ok: false, error: 'Could not update password. Try again.' };
  }
}

export interface CloudSyncCallbacks {
  onOwner: (owner: OwnerUser | null) => void;
  onCustomers: (items: Customer[]) => void;
  onTransactions: (items: LedgerTransaction[]) => void;
  onServiceRecords: (items: ServiceRecord[]) => void;
  onReminders: (items: Reminder[]) => void;
  onMessageLogs: (items: MessageLog[]) => void;
  onAuditLogs: (items: AuditLog[]) => void;
  onError: (err: unknown, path: string) => void;
}

export function subscribeOwnerCloudData(uid: string, cb: CloudSyncCallbacks): () => void {
  const unsubs: (() => void)[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          cb.onOwner(null);
          return;
        }
        cb.onOwner(fromOwnerCloudDoc(uid, snap.data() as Record<string, unknown>));
      },
      (err) => {
        cb.onError(err, `users/${uid}`);
      }
    )
  );

  const customersPath = `users/${uid}/customers`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'customers'), where('ownerId', '==', uid), limit(1000)),
      (snap) => {
        const items = snap.docs
          .map((d) => fromCustomerCloudDoc(d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        cb.onCustomers(items);
      },
      (err) => cb.onError(err, customersPath)
    )
  );

  const txPath = `users/${uid}/transactions`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'transactions'), where('ownerId', '==', uid), limit(2000)),
      (snap) => {
        const items = snap.docs
          .map((d) => fromTransactionCloudDoc(d.data() as Record<string, unknown>))
          .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
        cb.onTransactions(items);
      },
      (err) => cb.onError(err, txPath)
    )
  );

  const servicePath = `users/${uid}/service_records`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'service_records'), where('ownerId', '==', uid), limit(1000)),
      (snap) => {
        const items = snap.docs
          .map((d) => fromServiceCloudDoc(d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        cb.onServiceRecords(items);
      },
      (err) => cb.onError(err, servicePath)
    )
  );

  const remindersPath = `users/${uid}/reminders`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'reminders'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const items = snap.docs
          .map((d) => fromReminderCloudDoc(d.data() as Record<string, unknown>))
          .sort((a, b) => `${a.dueDate}T${a.dueTime}`.localeCompare(`${b.dueDate}T${b.dueTime}`));
        cb.onReminders(items);
      },
      (err) => cb.onError(err, remindersPath)
    )
  );

  const msgPath = `users/${uid}/message_logs`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'message_logs'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const items = snap.docs
          .map((d) => fromMessageLogCloudDoc(d.data() as Record<string, unknown>))
          .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
        cb.onMessageLogs(items);
      },
      (err) => cb.onError(err, msgPath)
    )
  );

  const auditPath = `users/${uid}/audit_logs`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'audit_logs'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const items = snap.docs
          .map((d) => fromAuditLogCloudDoc(d.data() as Record<string, unknown>))
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        cb.onAuditLogs(items);
      },
      (err) => cb.onError(err, auditPath)
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export async function updateCloudOwnerProfile(
  uid: string,
  patch: Record<string, unknown>,
  oldMobile?: string,
  newMobile?: string
): Promise<void> {
  const cleanPatch: Record<string, unknown> = {
    ...patch,
    updatedAt: serverTimestamp(),
  };
  // Never store local password/recovery hashes in Firestore
  delete cleanPatch.passwordHash;
  delete cleanPatch.passwordSalt;
  delete cleanPatch.recoveryKeyHash;
  delete cleanPatch.recoveryKeySalt;
  delete cleanPatch.id;
  delete cleanPatch.username;
  delete cleanPatch.createdAt;

  // Update mobile login index safely if changed
  const normOld = normalizeMobile(oldMobile || '');
  const normNew = normalizeMobile(newMobile || '');
  if (newMobile !== undefined && normNew.length >= 10 && normNew !== normOld) {
    const user = auth.currentUser;
    if (user?.email) {
      const newHash = await computeLoginHash('m', normNew);
      const existingSnap = await getDoc(doc(db, 'login_index', newHash));
      if (existingSnap.exists() && (existingSnap.data() as { uid?: string }).uid !== uid) {
        throw new Error('This mobile number is already linked to another NOOT BOOK account.');
      }
      await setDoc(doc(db, 'login_index', newHash), {
        uid,
        authKey: user.email,
        createdAt: serverTimestamp(),
      });
      if (normOld.length >= 10) {
        const oldHash = await computeLoginHash('m', normOld);
        const oldSnap = await getDoc(doc(db, 'login_index', oldHash));
        if (oldSnap.exists() && (oldSnap.data() as { uid?: string }).uid === uid) {
          await deleteDoc(doc(db, 'login_index', oldHash));
        }
      }
    }
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudCustomer(uid: string, customer: Customer, audit?: AuditLog): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'customers', customer.id), toCustomerCloudDoc(uid, customer, true));
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/customers/${customer.id}`);
  }
}

export async function updateCloudCustomer(
  uid: string,
  customerId: string,
  patch: Record<string, unknown>,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'customers', customerId), {
    ...patch,
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  });
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/customers/${customerId}`);
  }
}

export async function createCloudTransaction(
  uid: string,
  tx: LedgerTransaction,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'transactions', tx.id), toTransactionCloudDoc(uid, tx, true));
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${tx.id}`);
  }
}

export async function updateCloudTransaction(
  uid: string,
  txId: string,
  patch: Record<string, unknown>,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'transactions', txId), {
    ...patch,
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  });
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/transactions/${txId}`);
  }
}

export async function reverseCloudTransaction(
  uid: string,
  originalId: string,
  originalPatch: Record<string, unknown>,
  reversalTx: LedgerTransaction,
  replacementTx?: LedgerTransaction,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'transactions', originalId), {
    ...originalPatch,
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', uid, 'transactions', reversalTx.id), toTransactionCloudDoc(uid, reversalTx, true));
  if (replacementTx) {
    batch.set(
      doc(db, 'users', uid, 'transactions', replacementTx.id),
      toTransactionCloudDoc(uid, replacementTx, true)
    );
  }
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${originalId}`);
  }
}

export async function createCloudServiceRecord(
  uid: string,
  record: ServiceRecord,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'service_records', record.id), toServiceCloudDoc(uid, record, true));
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/service_records/${record.id}`);
  }
}

export async function updateCloudServiceRecord(
  uid: string,
  recordId: string,
  patch: Record<string, unknown>,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'service_records', recordId), {
    ...patch,
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  });
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/service_records/${recordId}`);
  }
}

export async function createCloudReminder(
  uid: string,
  reminder: Reminder,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'reminders', reminder.id), toReminderCloudDoc(uid, reminder, true));
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/reminders/${reminder.id}`);
  }
}

export async function updateCloudReminder(
  uid: string,
  reminderId: string,
  patch: Record<string, unknown>,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid, 'reminders', reminderId), {
    ...patch,
    syncState: 'SYNCED',
    updatedAt: serverTimestamp(),
  });
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/reminders/${reminderId}`);
  }
}

export async function createCloudMessageLog(
  uid: string,
  entry: MessageLog,
  audit?: AuditLog
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'message_logs', entry.id), toMessageLogCloudDoc(uid, entry));
  if (audit) {
    batch.set(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/message_logs/${entry.id}`);
  }
}

export async function createCloudAuditLog(uid: string, audit: AuditLog): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'audit_logs', audit.id), toAuditLogCloudDoc(uid, { ...audit, ownerId: uid }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/audit_logs/${audit.id}`);
  }
}

/**
 * Safely uploads local records (e.g., from backup restore or pre-cloud migration)
 * strictly scoped to uid in batches of up to 400 writes.
 */
export async function batchUploadScopedRecords(
  uid: string,
  slice: {
    customers: Customer[];
    transactions: LedgerTransaction[];
    service_records: ServiceRecord[];
    reminders: Reminder[];
    message_logs: MessageLog[];
    audit_logs: AuditLog[];
  },
  existingIds?: {
    customers?: Set<string>;
    transactions?: Set<string>;
    service_records?: Set<string>;
    reminders?: Set<string>;
    message_logs?: Set<string>;
    audit_logs?: Set<string>;
  }
): Promise<void> {
  const ops: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];

  for (const c of slice.customers) {
    if (existingIds?.customers?.has(c.id)) continue;
    ops.push({ col: 'customers', id: c.id, data: toCustomerCloudDoc(uid, c, true) });
  }
  for (const t of slice.transactions) {
    if (existingIds?.transactions?.has(t.id)) continue;
    ops.push({ col: 'transactions', id: t.id, data: toTransactionCloudDoc(uid, t, true) });
  }
  for (const s of slice.service_records) {
    if (existingIds?.service_records?.has(s.id)) continue;
    ops.push({ col: 'service_records', id: s.id, data: toServiceCloudDoc(uid, s, true) });
  }
  for (const r of slice.reminders) {
    if (existingIds?.reminders?.has(r.id)) continue;
    ops.push({ col: 'reminders', id: r.id, data: toReminderCloudDoc(uid, r, true) });
  }
  for (const m of slice.message_logs) {
    if (existingIds?.message_logs?.has(m.id)) continue;
    ops.push({ col: 'message_logs', id: m.id, data: toMessageLogCloudDoc(uid, m) });
  }
  for (const a of slice.audit_logs) {
    if (existingIds?.audit_logs?.has(a.id)) continue;
    ops.push({ col: 'audit_logs', id: a.id, data: toAuditLogCloudDoc(uid, a) });
  }

  const CHUNK_SIZE = 380;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + CHUNK_SIZE)) {
      batch.set(doc(db, 'users', uid, op.col, op.id), op.data);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }
}
