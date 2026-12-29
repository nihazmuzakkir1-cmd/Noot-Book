export type LanguageCode = 'en' | 'as' | 'hi';
export type ThemeMode = 'light' | 'dark';

export enum TransactionType {
  CASH_ENTRY = 'CASH_ENTRY',
  CREDIT_ENTRY = 'CREDIT_ENTRY',
  PAYMENT = 'PAYMENT',
  // Legacy types preserved strictly so existing stored history is never deleted
  CHARGE = 'CHARGE',
  ADVANCE_PAYMENT = 'ADVANCE_PAYMENT',
  ADJUSTMENT_ADD = 'ADJUSTMENT_ADD',
  ADJUSTMENT_SUB = 'ADJUSTMENT_SUB',
  REVERSAL = 'REVERSAL',
}

export enum PaymentMethod {
  CASH = 'CASH',
  UPI = 'UPI',
  BANK = 'BANK',
  NONE = 'NONE',
}

export enum ServiceRecordType {
  COMPLAINT = 'COMPLAINT',
  SERVICE_NOTE = 'SERVICE_NOTE',
  FOLLOW_UP = 'FOLLOW_UP',
}

export enum ServiceStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
}

export enum ServicePriority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
}

export enum ReminderStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  DISMISSED = 'DISMISSED',
}

export enum MessageChannel {
  WHATSAPP = 'WHATSAPP',
  SMS = 'SMS',
  SHARE = 'SHARE',
}

export enum AuditAction {
  OWNER_CREATED = 'OWNER_CREATED',
  CUSTOMER_CREATED = 'CUSTOMER_CREATED',
  CUSTOMER_UPDATED = 'CUSTOMER_UPDATED',
  CUSTOMER_ARCHIVED = 'CUSTOMER_ARCHIVED',
  CUSTOMER_RESTORED = 'CUSTOMER_RESTORED',
  TRANSACTION_CREATED = 'TRANSACTION_CREATED',
  TRANSACTION_EDITED = 'TRANSACTION_EDITED',
  TRANSACTION_REVERSED = 'TRANSACTION_REVERSED',
  TRANSACTION_CORRECTED = 'TRANSACTION_CORRECTED',
  SERVICE_CREATED = 'SERVICE_CREATED',
  SERVICE_UPDATED = 'SERVICE_UPDATED',
  REMINDER_CREATED = 'REMINDER_CREATED',
  REMINDER_UPDATED = 'REMINDER_UPDATED',
  MESSAGE_LOGGED = 'MESSAGE_LOGGED',
  BACKUP_EXPORTED = 'BACKUP_EXPORTED',
  BACKUP_RESTORED = 'BACKUP_RESTORED',
  SETTINGS_UPDATED = 'SETTINGS_UPDATED',
  PIN_UPDATED = 'PIN_UPDATED',
  OWNER_LOGIN = 'OWNER_LOGIN',
  OWNER_LOGOUT = 'OWNER_LOGOUT',
  PASSWORD_RESET = 'PASSWORD_RESET',
}

export type SyncState = 'LOCAL_SAVED' | 'PENDING_SYNC' | 'SYNCED';

export interface OwnerUser {
  id: string;
  displayName: string;
  businessSubtitle: string;
  shopName?: string;
  shopAddress?: string;
  username?: string;
  phone: string;
  email: string;
  passwordHash?: string;
  passwordSalt?: string;
  recoveryKeyHash?: string;
  recoveryKeySalt?: string;
  smsSenderId?: string;
  currencySymbol: string;
  language: LanguageCode;
  theme: ThemeMode;
  pinEnabled: boolean;
  pinHash: string;
  pinSalt: string;
  biometricEnabled: boolean;
  notificationsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface Customer {
  id: string; // UUID v4
  ownerId: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  openingBalance: number; // Positive = customer owes owner; Negative = advance credit
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  syncState: SyncState;
}

export interface LedgerTransaction {
  id: string; // UUID v4
  ownerId: string;
  customerId: string; // Foreign key -> Customer.id
  type: TransactionType;
  amount: number; // Always positive magnitude (> 0)
  paymentMethod: PaymentMethod;
  referenceNumber: string; // Optional UPI / Bank UTR ref
  receiptNumber: string; // Unique NB-YYYYMMDD-XXXXXX
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  notes: string;
  idempotencyKey: string; // Prevents duplicate submissions
  isReversed: boolean;
  reversedById: string | null;
  reversalOfId: string | null;
  reversalReason: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  syncState: SyncState;
}

export interface ServiceRecord {
  id: string;
  ownerId: string;
  customerId: string;
  type: ServiceRecordType;
  title: string;
  description: string;
  priority: ServicePriority;
  status: ServiceStatus;
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  version: number;
  syncState: SyncState;
}

export interface Reminder {
  id: string;
  ownerId: string;
  customerId: string;
  title: string;
  notes: string;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm
  status: ReminderStatus;
  createdAt: string;
  updatedAt: string;
  version: number;
  syncState: SyncState;
}

export interface MessageLog {
  id: string;
  ownerId: string;
  customerId: string;
  channel: MessageChannel;
  recipientPhone: string;
  messageType: 'STATEMENT' | 'DUE_REMINDER' | 'PAYMENT_RECEIPT' | 'CUSTOM';
  messageBody: string;
  language: LanguageCode;
  sentAt: string;
  version: number;
  syncState: SyncState;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  action: AuditAction;
  entityType: 'OWNER' | 'CUSTOMER' | 'TRANSACTION' | 'SERVICE_RECORD' | 'REMINDER' | 'MESSAGE' | 'BACKUP' | 'SETTINGS';
  entityId: string;
  summary: string;
  reason: string;
  beforeSnapshot: string | null;
  afterSnapshot: string | null;
  timestamp: string;
}

export interface CustomerLedgerSummary {
  customerId: string;
  openingBalance: number;
  totalCash: number; // Strictly excluded from credit due calculation
  cashCount: number;
  totalCredit: number; // Credit entries (+ legacy opening/charges)
  totalCharges: number; // Legacy alias matching totalCredit
  totalPayments: number; // Payments received against credit
  totalAdjustments: number; // Legacy adjustments (kept for zero data loss)
  remainingDue: number; // Remaining Due = Total Credit - Total Payments
  netBalance: number; // Alias of remainingDue
  creditCount: number;
  paymentCount: number;
  transactionCount: number;
  lastTransactionAt: string | null;
}

export interface NootBookBackupPayload {
  schemaVersion: 1;
  appName: 'NOOT BOOK';
  exportedAt: string;
  users: OwnerUser[];
  customers: Customer[];
  transactions: LedgerTransaction[];
  service_records: ServiceRecord[];
  reminders: Reminder[];
  message_logs: MessageLog[];
  audit_logs: AuditLog[];
}

export interface IntegrityCheckResult {
  passed: boolean;
  checkedAt: string;
  checks: {
    name: string;
    passed: boolean;
    details: string;
  }[];
}

export type AppRoute =
  | 'dashboard'
  | 'customers'
  | 'due_list'
  | 'customer_detail'
  | 'payments'
  | 'service'
  | 'reports'
  | 'settings';
