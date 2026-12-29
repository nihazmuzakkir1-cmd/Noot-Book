import {
  AuditAction,
  AuditLog,
  Customer,
  LedgerTransaction,
  MessageLog,
  NootBookBackupPayload,
  OwnerUser,
  Reminder,
  ServiceRecord,
} from '../types/nootbook';
import { generateUuid } from './security';

const DB_NAME = 'nootbook_offline_db';
const DB_VERSION = 1;
const FALLBACK_KEY = 'nootbook_offline_snapshot_v1';

export type StoreName =
  | 'users'
  | 'customers'
  | 'transactions'
  | 'service_records'
  | 'reminders'
  | 'message_logs'
  | 'audit_logs';

const ALL_STORES: StoreName[] = [
  'users',
  'customers',
  'transactions',
  'service_records',
  'reminders',
  'message_logs',
  'audit_logs',
];

export interface DatabaseState {
  users: OwnerUser[];
  customers: Customer[];
  transactions: LedgerTransaction[];
  service_records: ServiceRecord[];
  reminders: Reminder[];
  message_logs: MessageLog[];
  audit_logs: AuditLog[];
}

export function createEmptyState(): DatabaseState {
  return {
    users: [],
    customers: [],
    transactions: [],
    service_records: [],
    reminders: [],
    message_logs: [],
    audit_logs: [],
  };
}

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;

function openIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (cachedDbPromise) {
    return cachedDbPromise;
  }
  cachedDbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const store of ALL_STORES) {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store, { keyPath: 'id' });
          }
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return cachedDbPromise;
}

function saveFallbackSnapshot(state: DatabaseState): void {
  try {
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function loadFallbackSnapshot(): DatabaseState {
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      service_records: Array.isArray(parsed.service_records) ? parsed.service_records : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      message_logs: Array.isArray(parsed.message_logs) ? parsed.message_logs : [],
      audit_logs: Array.isArray(parsed.audit_logs) ? parsed.audit_logs : [],
    };
  } catch {
    return createEmptyState();
  }
}

export async function loadAllData(): Promise<DatabaseState> {
  const db = await openIndexedDb();
  if (!db) {
    return loadFallbackSnapshot();
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ALL_STORES, 'readonly');
      const result = createEmptyState();
      let remaining = ALL_STORES.length;

      for (const storeName of ALL_STORES) {
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          // Safe indexed assignment across known stores
          (result as unknown as Record<StoreName, unknown[]>)[storeName] = rows;
          remaining -= 1;
          if (remaining === 0) {
            // Mirror safety copy check if IDB empty but localStorage has data
            const totalRows = ALL_STORES.reduce(
              (acc, k) => acc + ((result as unknown as Record<StoreName, unknown[]>)[k]?.length || 0),
              0
            );
            if (totalRows === 0) {
              resolve(loadFallbackSnapshot());
            } else {
              resolve(result);
            }
          }
        };
        req.onerror = () => {
          remaining -= 1;
          if (remaining === 0) resolve(loadFallbackSnapshot());
        };
      }
    } catch {
      resolve(loadFallbackSnapshot());
    }
  });
}

export async function persistFullState(state: DatabaseState): Promise<void> {
  saveFallbackSnapshot(state);
  const db = await openIndexedDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ALL_STORES, 'readwrite');
      for (const storeName of ALL_STORES) {
        const store = tx.objectStore(storeName);
        store.clear();
        const rows = (state as unknown as Record<StoreName, { id: string }[]>)[storeName];
        for (const item of rows) {
          store.put(item);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function putRecord<K extends StoreName>(
  storeName: K,
  record: DatabaseState[K][number]
): Promise<void> {
  const db = await openIndexedDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([storeName], 'readwrite');
        tx.objectStore(storeName).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

export function buildAuditEntry(params: {
  ownerId: string;
  action: AuditAction;
  entityType: AuditLog['entityType'];
  entityId: string;
  summary: string;
  reason?: string;
  before?: unknown;
  after?: unknown;
}): AuditLog {
  return {
    id: generateUuid(),
    ownerId: params.ownerId,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    summary: params.summary,
    reason: params.reason || '',
    beforeSnapshot: params.before ? JSON.stringify(params.before) : null,
    afterSnapshot: params.after ? JSON.stringify(params.after) : null,
    timestamp: new Date().toISOString(),
  };
}

export function createBackupPayload(state: DatabaseState): NootBookBackupPayload {
  return {
    schemaVersion: 1,
    appName: 'NOOT BOOK',
    exportedAt: new Date().toISOString(),
    users: state.users,
    customers: state.customers,
    transactions: state.transactions,
    service_records: state.service_records,
    reminders: state.reminders,
    message_logs: state.message_logs,
    audit_logs: state.audit_logs,
  };
}

export function validateBackupJson(rawText: string): {
  valid: boolean;
  error?: string;
  payload?: NootBookBackupPayload;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<NootBookBackupPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup file is not a valid JSON object.' };
    }
    if (parsed.appName !== 'NOOT BOOK' || parsed.schemaVersion !== 1) {
      return {
        valid: false,
        error: 'Invalid backup header. Expected a NOOT BOOK schema v1 backup file.',
      };
    }
    for (const key of ALL_STORES) {
      if (!Array.isArray(parsed[key])) {
        return { valid: false, error: `Missing or invalid "${key}" collection in backup.` };
      }
    }
    return { valid: true, payload: parsed as NootBookBackupPayload };
  } catch {
    return { valid: false, error: 'Could not parse JSON. Ensure the backup file is uncorrupted.' };
  }
}

/**
 * Conflict-safe version merge: preserves newer record based on version & updatedAt timestamp.
 */
function mergeVersionedList<T extends { id: string; updatedAt?: string; version?: number }>(
  existing: T[],
  incoming: T[]
): T[] {
  const map = new Map<string, T>(existing.map((item) => [item.id, item]));
  for (const item of incoming) {
    if (!item || !item.id) continue;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      continue;
    }
    const prevVer = prev.version || 0;
    const nextVer = item.version || 0;
    const prevTime = prev.updatedAt || '';
    const nextTime = item.updatedAt || '';
    if (nextVer > prevVer || (nextVer === prevVer && nextTime > prevTime)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function mergeBackupState(
  current: DatabaseState,
  backup: NootBookBackupPayload,
  mode: 'merge' | 'replace'
): DatabaseState {
  if (mode === 'replace') {
    return {
      users: backup.users,
      customers: backup.customers,
      transactions: backup.transactions,
      service_records: backup.service_records,
      reminders: backup.reminders,
      message_logs: backup.message_logs,
      audit_logs: backup.audit_logs,
    };
  }

  return {
    users: current.users.length > 0 ? current.users : backup.users,
    customers: mergeVersionedList(current.customers, backup.customers),
    transactions: mergeVersionedList(current.transactions, backup.transactions),
    service_records: mergeVersionedList(current.service_records, backup.service_records),
    reminders: mergeVersionedList(current.reminders, backup.reminders),
    message_logs: mergeVersionedList(current.message_logs, backup.message_logs),
    audit_logs: Array.from(
      new Map([...current.audit_logs, ...backup.audit_logs].map((a) => [a.id, a])).values()
    ).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
  };
}
