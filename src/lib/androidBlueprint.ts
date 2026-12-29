export const ANDROID_ARCHITECTURE_DOC = `# NOOT BOOK — Native Android Architecture & Project Blueprint

**Brand:** NOOT BOOK (Customer Service, Ledger & Payment Management)
**Palette:** Royal Blue (\`#0B2B7E\`), White (\`#FFFFFF\`), Subtle Gold (\`#F5B82E\`)
**Architecture:** Kotlin · Jetpack Compose · MVVM · Repository Pattern · Clean Architecture
**Storage:** Room Database (Local-First Offline) + Firebase Auth + Cloud Firestore + WorkManager

---

## 1. Gradle Module Structure
\`\`\`
nootbook-android/
├── build.gradle.kts
├── settings.gradle.kts
└── app/
    ├── build.gradle.kts
    └── src/main/
        ├── AndroidManifest.xml
        ├── res/
        │   ├── values/strings.xml        (English)
        │   ├── values-as/strings.xml     (Assamese - অসমীয়া)
        │   └── values-hi/strings.xml     (Hindi - हिन्दी)
        └── java/com/nootbook/app/
            ├── NootBookApp.kt            (Hilt Application + WorkManager init)
            ├── MainActivity.kt           (BiometricPrompt + Compose Host)
            ├── core/
            │   ├── theme/Theme.kt        (Royal Blue, White, Gold Light/Dark)
            │   ├── security/PinManager.kt (EncryptedSharedPreferences + SHA-256)
            │   └── util/ReceiptGenerator.kt
            ├── data/
            │   ├── local/
            │   │   ├── NootBookDatabase.kt
            │   │   ├── entity/           (7 Room tables)
            │   │   └── dao/              (7 typed DAOs with Flow)
            │   ├── remote/
            │   │   └── FirestoreSyncService.kt
            │   ├── sync/
            │   │   └── SyncWorker.kt     (WorkManager exponential backoff)
            │   └── repository/
            │       └── LedgerRepositoryImpl.kt
            ├── domain/
            │   ├── model/
            │   └── usecase/CalculateBalanceUseCase.kt
            └── ui/
                ├── navigation/NootBookNavHost.kt
                ├── screens/
                │   ├── onboarding/
                │   ├── dashboard/
                │   ├── customers/
                │   ├── customerdetail/
                │   ├── payment/
                │   ├── service/
                │   ├── messaging/
                │   ├── reports/
                │   └── settings/
                └── components/
\`\`\`

## 2. Database Schema (7 Separate Tables / Collections)
1. \`users\` — Owner profile, language (\`en\`/\`as\`/\`hi\`), theme, PIN hash/salt, biometric flag
2. \`customers\` — \`id (UUID)\`, \`ownerId\`, \`name\`, \`phone\`, \`address\`, \`openingBalance\`, \`isArchived\`, \`version\`, \`updatedAt\`, \`syncState\`
3. \`transactions\` — \`id (UUID)\`, \`customerId (FK -> customers.id)\`, \`type\`, \`amount\`, \`paymentMethod (CASH|UPI|BANK)\`, \`receiptNumber (unique)\`, \`idempotencyKey (unique)\`, \`isReversed\`, \`reversalOfId\`, \`reversedById\`, \`date\`, \`time\`, \`notes\`
4. \`service_records\` — Complaints, service notes, priority, status (\`OPEN\`|\`IN_PROGRESS\`|\`RESOLVED\`), resolution notes
5. \`reminders\` — Due reminders and follow-ups linked to customer UUID
6. \`message_logs\` — User-confirmed WhatsApp/SMS share logs (never silent sends)
7. \`audit_logs\` — Immutable before/after snapshots for every create, archive, reversal, correction, backup & restore

### Balance Formula (Deterministic & Immutable History)
\`\`\`kotlin
fun calculateBalance(openingBalance: Double, transactions: List<TransactionEntity>): Double {
    var charges = 0.0
    var payments = 0.0
    var adjustments = 0.0
    transactions.filter { !it.isReversed }.forEach { tx ->
        when (tx.type) {
            "CHARGE" -> charges += tx.amount
            "PAYMENT", "ADVANCE_PAYMENT" -> payments += tx.amount
            "ADJUSTMENT_ADD" -> adjustments += tx.amount
            "ADJUSTMENT_SUB" -> adjustments -= tx.amount
        }
    }
    return openingBalance + charges - payments + adjustments
}
\`\`\`

## 3. Room Entity Sample (Customer + Transaction)
\`\`\`kotlin
@Entity(
    tableName = "transactions",
    foreignKeys = [ForeignKey(
        entity = CustomerEntity::class,
        parentColumns = ["id"],
        childColumns = ["customerId"],
        onDelete = ForeignKey.RESTRICT
    )],
    indices = [
        Index(value = ["customerId"]),
        Index(value = ["receiptNumber"], unique = true),
        Index(value = ["idempotencyKey"], unique = true)
    ]
)
data class TransactionEntity(
    @PrimaryKey val id: String,
    val ownerId: String,
    val customerId: String,
    val type: String,
    val amount: Double,
    val paymentMethod: String,
    val referenceNumber: String,
    val receiptNumber: String,
    val date: String,
    val time: String,
    val notes: String,
    val idempotencyKey: String,
    val isReversed: Boolean = false,
    val reversedById: String? = null,
    val reversalOfId: String? = null,
    val reversalReason: String = "",
    val version: Int = 1,
    val updatedAt: Long = System.currentTimeMillis(),
    val syncState: String = "PENDING_SYNC"
)
\`\`\`

## 4. WorkManager Conflict-Safe Sync Worker
\`\`\`kotlin
@HiltWorker
class SyncWorker @AssistedInject constructor(
    @Assisted context: Context,
    @Assisted params: WorkerParameters,
    private val repository: LedgerRepository
) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        return try {
            repository.pushPendingChangesWithIdempotency()
            repository.pullRemoteUpdatesByVersion()
            Result.success()
        } catch (e: IOException) {
            Result.retry()
        } catch (e: Exception) {
            Result.failure()
        }
    }
}
\`\`\`

## 5. Hardened Firestore Security Rules
\`\`\`javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} { allow read, write: if false; }

    function isSignedIn() { return request.auth != null && request.auth.token.email_verified == true; }
    function isOwner(ownerId) { return isSignedIn() && request.auth.uid == ownerId; }

    match /owners/{ownerId}/customers/{customerId} {
      allow read, write: if isOwner(ownerId);
    }
    match /owners/{ownerId}/transactions/{txId} {
      allow read: if isOwner(ownerId);
      allow create: if isOwner(ownerId)
        && exists(/databases/$(database)/documents/owners/$(ownerId)/customers/$(request.resource.data.customerId))
        && request.resource.data.amount > 0;
      allow update: if isOwner(ownerId)
        && request.resource.data.customerId == resource.data.customerId
        && request.resource.data.amount == resource.data.amount
        && request.resource.data.receiptNumber == resource.data.receiptNumber;
      allow delete: if false; // Preserve immutable financial history
    }
  }
}
\`\`\`
`;

export function downloadAndroidBlueprint(): void {
  const blob = new Blob([ANDROID_ARCHITECTURE_DOC], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'NOOT_BOOK_Android_Architecture_Blueprint.md';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
