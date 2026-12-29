import { LanguageCode } from '../types/nootbook';

export interface Translations {
  brandName: string;
  tagline: string;
  navHome: string;
  navCustomers: string;
  navDueList: string;
  navPayments: string;
  navService: string;
  navReports: string;
  navSettings: string;
  startNow: string;
  welcomeHeadline: string;
  welcomeSub: string;
  trackPayments: string;
  manageCustomers: string;
  secureOffline: string;
  ownerNameLabel: string;
  businessSubLabel: string;
  totalCustomers: string;
  totalCashTransactions: string;
  totalCredit: string;
  totalReceived: string;
  outstandingBalance: string;
  todayCollection: string;
  thisMonth: string;
  quickActions: string;
  addCustomer: string;
  cashEntry: string;
  creditEntry: string;
  receivePayment: string;
  addPayment: string;
  addCharge: string;
  paymentHistory: string;
  cashHistory: string;
  creditHistory: string;
  sendUpdate: string;
  reports: string;
  settings: string;
  searchCustomer: string;
  all: string;
  due: string;
  settled: string;
  archived: string;
  advance: string;
  noCustomersTitle: string;
  noCustomersDesc: string;
  customerDetails: string;
  openingBalance: string;
  totalCharges: string;
  totalPaid: string;
  adjustments: string;
  currentBalance: string;
  remainingDue: string;
  ledgerHistory: string;
  serviceComplaints: string;
  reminders: string;
  messageLog: string;
  paymentMethod: string;
  cash: string;
  upi: string;
  bank: string;
  amount: string;
  date: string;
  time: string;
  notes: string;
  save: string;
  cancel: string;
  edit: string;
  archive: string;
  restore: string;
  reverse: string;
  correct: string;
  exportPdf: string;
  exportExcel: string;
  sendWhatsApp: string;
  sendSms: string;
  copyMessage: string;
  neverSilentNote: string;
  cashExcludedNote: string;
  daily: string;
  weekly: string;
  monthly: string;
  custom: string;
  appLock: string;
  backupRestore: string;
  language: string;
  appearance: string;
  lightMode: string;
  darkMode: string;
  notifications: string;
  auditLogs: string;
  integrityCheck: string;
  androidBlueprint: string;
  receiptNo: string;
  reversedLabel: string;
  advanceCreditLabel: string;
  dueLabel: string;
  settledLabel: string;
  exportBackup: string;
  restoreBackup: string;
  addServiceRecord: string;
  addReminder: string;
  unlockApp: string;
  enterPin: string;
  wrongPin: string;
  lockNow: string;
  logout: string;
  login: string;
  logoutConfirmMessage: string;
  logoutDataSafeNote: string;
  welcomeBack: string;
  loginPromptPin: string;
  loginPromptReady: string;
}

const en: Translations = {
  brandName: 'NOOT BOOK',
  tagline: 'Simple Customer Accounting',
  navHome: 'Home',
  navCustomers: 'Customers',
  navDueList: 'Due List',
  navPayments: 'History',
  navService: 'Service',
  navReports: 'Reports',
  navSettings: 'Settings',
  startNow: 'Start Now',
  welcomeHeadline: 'Simple Customer Cash, Credit & Due Tracking',
  welcomeSub: 'Record cash entries, credit entries, and payments received with zero clutter.',
  trackPayments: 'Cash Entry stays separate from Credit Due',
  manageCustomers: 'Remaining Due = Total Credit - Total Payments',
  secureOffline: 'Offline-first storage with audit history & PIN lock',
  ownerNameLabel: 'Owner Name',
  businessSubLabel: 'Service Desk Label (Optional)',
  totalCustomers: 'Total Customers',
  totalCashTransactions: 'Cash Transactions',
  totalCredit: 'Total Credit',
  totalReceived: 'Payments Received',
  outstandingBalance: 'Total Outstanding Due',
  todayCollection: "Today's Collection",
  thisMonth: 'This Month',
  quickActions: 'Quick Actions',
  addCustomer: 'Add Customer',
  cashEntry: 'Cash Entry',
  creditEntry: 'Credit Entry',
  receivePayment: 'Receive Payment',
  addPayment: 'Receive Payment',
  addCharge: 'Credit Entry',
  paymentHistory: 'Payment History',
  cashHistory: 'Cash History',
  creditHistory: 'Credit History',
  sendUpdate: 'Send Update',
  reports: 'Reports',
  settings: 'Settings',
  searchCustomer: 'Search customer by name or phone...',
  all: 'All',
  due: 'Due',
  settled: 'Settled',
  archived: 'Archived',
  advance: 'Overpaid',
  noCustomersTitle: 'No customers added yet',
  noCustomersDesc: 'Add your first customer to start recording cash entries, credit entries, and payments.',
  customerDetails: 'Customer Ledger',
  openingBalance: 'Opening Balance',
  totalCharges: 'Total Credit',
  totalPaid: 'Total Paid',
  adjustments: 'Legacy Adj.',
  currentBalance: 'Remaining Due',
  remainingDue: 'Remaining Due',
  ledgerHistory: 'Ledger History',
  serviceComplaints: 'Service Notes',
  reminders: 'Reminders',
  messageLog: 'Message Log',
  paymentMethod: 'Payment Method',
  cash: 'Cash',
  upi: 'UPI',
  bank: 'Bank',
  amount: 'Amount',
  date: 'Date',
  time: 'Time',
  notes: 'Notes',
  save: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  archive: 'Archive',
  restore: 'Restore',
  reverse: 'Reverse',
  correct: 'Edit',
  exportPdf: 'Export PDF',
  exportExcel: 'Export Excel',
  sendWhatsApp: 'Open WhatsApp',
  sendSms: 'Open SMS',
  copyMessage: 'Copy Message',
  neverSilentNote: 'NOOT BOOK never sends messages silently. You always review and send directly.',
  cashExcludedNote: 'Paid in full. Saved in history only — never added to due balance.',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  custom: 'Custom',
  appLock: 'App Lock (PIN)',
  backupRestore: 'Backup & Restore',
  language: 'Language',
  appearance: 'Appearance',
  lightMode: 'Light Mode',
  darkMode: 'Dark Mode',
  notifications: 'Due Reminders & Alerts',
  auditLogs: 'Audit Logs',
  integrityCheck: 'Data Integrity Check',
  androidBlueprint: 'Android Architecture & Code',
  receiptNo: 'Receipt',
  reversedLabel: 'Reversed',
  advanceCreditLabel: 'Credit Balance',
  dueLabel: 'Due',
  settledLabel: 'Paid',
  exportBackup: 'Download Backup JSON',
  restoreBackup: 'Restore from JSON',
  addServiceRecord: 'Log Service / Complaint',
  addReminder: 'Add Reminder',
  unlockApp: 'Unlock NOOT BOOK',
  enterPin: 'Enter your 4-digit PIN',
  wrongPin: 'Incorrect PIN. Please try again.',
  lockNow: 'Lock App',
  logout: 'Logout',
  login: 'Login',
  logoutConfirmMessage: 'Are you sure you want to log out?',
  logoutDataSafeNote: 'All customers, cash entries, credit entries, payments, and backups remain safely saved on this device.',
  welcomeBack: 'Welcome back',
  loginPromptPin: 'Enter your 4-digit PIN to sign in to your workspace.',
  loginPromptReady: 'Your offline ledger is safe and ready. Sign in to continue.',
};

const asDict: Translations = {
  brandName: 'NOOT BOOK',
  tagline: 'সহজ গ্ৰাহক হিচাপ',
  navHome: 'হোম',
  navCustomers: 'গ্ৰাহক',
  navDueList: 'বাকী তালিকা',
  navPayments: 'ইতিহাস',
  navService: 'সেৱা',
  navReports: 'ৰিপৰ্ট',
  navSettings: 'ছেটিংছ',
  startNow: 'এতিয়াই আৰম্ভ কৰক',
  welcomeHeadline: 'সহজ নগদ, ক্ৰেডিট আৰু বাকী হিচাপ',
  welcomeSub: 'নগদ এণ্ট্ৰি, ক্ৰেডিট এণ্ট্ৰি আৰু পৰিশোধ সহজে সংৰক্ষণ কৰক।',
  trackPayments: 'নগদ এণ্ট্ৰি বাকী হিচাপত যোগ নহয়',
  manageCustomers: 'বাকী = মুঠ ক্ৰেডিট - মুঠ পৰিশোধ',
  secureOffline: 'অডিট ইতিহাস আৰু PIN লক সহ অফলাইন সুৰক্ষা',
  ownerNameLabel: 'স্বত্বাধিকাৰীৰ নাম',
  businessSubLabel: 'সেৱা কেন্দ্ৰৰ নাম (ঐচ্ছিক)',
  totalCustomers: 'মুঠ গ্ৰাহক',
  totalCashTransactions: 'নগদ লেনদেন',
  totalCredit: 'মুঠ ক্ৰেডিট',
  totalReceived: 'পৰিশোধ গ্ৰহণ',
  outstandingBalance: 'মুঠ বাকী ধন',
  todayCollection: 'আজিৰ সংগ্ৰহ',
  thisMonth: 'এই মাহৰ সংগ্ৰহ',
  quickActions: 'দ্ৰুত কাৰ্য',
  addCustomer: 'গ্ৰাহক যোগ কৰক',
  cashEntry: 'নগদ এণ্ট্ৰি',
  creditEntry: 'ক্ৰেডিট এণ্ট্ৰি',
  receivePayment: 'পৰিশোধ গ্ৰহণ',
  addPayment: 'পৰিশোধ গ্ৰহণ',
  addCharge: 'ক্ৰেডিট এণ্ট্ৰি',
  paymentHistory: 'পৰিশোধ ইতিহাস',
  cashHistory: 'নগদ ইতিহাস',
  creditHistory: 'ক্ৰেডিট ইতিহাস',
  sendUpdate: 'আপডেট পঠিয়াওক',
  reports: 'ৰিপৰ্ট',
  settings: 'ছেটিংছ',
  searchCustomer: 'নাম বা ফোন নম্বৰেৰে বিচাৰক...',
  all: 'সকলো',
  due: 'বাকী',
  settled: 'পৰিশোধিত',
  archived: 'আৰ্কাইভ',
  advance: 'অতিৰিক্ত',
  noCustomersTitle: 'এতিয়ালৈকে কোনো গ্ৰাহক যোগ কৰা হোৱা নাই',
  noCustomersDesc: 'নগদ, ক্ৰেডিট আৰু পৰিশোধৰ হিচাপ ৰাখিবলৈ প্ৰথম গ্ৰাহক যোগ কৰক।',
  customerDetails: 'গ্ৰাহকৰ লেজাৰ',
  openingBalance: 'আৰম্ভণি বাকী',
  totalCharges: 'মুঠ ক্ৰেডিট',
  totalPaid: 'মুঠ পৰিশোধ',
  adjustments: 'পূৰ্বৰ সমাযোজন',
  currentBalance: 'বাকী ধন',
  remainingDue: 'বাকী ধন',
  ledgerHistory: 'লেজাৰ ইতিহাস',
  serviceComplaints: 'সেৱা টোকা',
  reminders: 'সোঁৱৰণি',
  messageLog: 'বাৰ্তা লগ',
  paymentMethod: 'পৰিশোধৰ পদ্ধতি',
  cash: 'নগদ',
  upi: 'UPI',
  bank: 'বেংক',
  amount: 'পৰিমাণ',
  date: 'তাৰিখ',
  time: 'সময়',
  notes: 'টোকা',
  save: 'সংৰক্ষণ কৰক',
  cancel: 'বাতিল কৰক',
  edit: 'সম্পাদনা',
  archive: 'আৰ্কাইভ',
  restore: 'পুনৰুদ্ধাৰ',
  reverse: 'ৰিভাৰ্ছ',
  correct: 'সম্পাদনা',
  exportPdf: 'PDF ৰপ্তানি',
  exportExcel: 'Excel ৰপ্তানি',
  sendWhatsApp: 'WhatsApp খোলক',
  sendSms: 'SMS খোলক',
  copyMessage: 'বাৰ্তা কপি কৰক',
  neverSilentNote: 'NOOT BOOK-এ কেতিয়াও গোপনে বাৰ্তা নপঠিয়ায়। আপুনি সদায় নিজে পঠিয়াব লাগিব।',
  cashExcludedNote: 'সম্পূৰ্ণ নগদ পৰিশোধ। কেৱল ইতিহাসত থাকে — বাকী হিচাপত যোগ নহয়।',
  daily: 'দৈনিক',
  weekly: 'সাপ্তাহিক',
  monthly: 'মাহিলী',
  custom: 'কাষ্টম',
  appLock: 'এপ লক (PIN)',
  backupRestore: 'বেকআপ আৰু পুনৰুদ্ধাৰ',
  language: 'ভাষা',
  appearance: 'দৃশ্যমানতা',
  lightMode: 'লাইট মোড',
  darkMode: 'ডাৰ্ক মোড',
  notifications: 'বাকী সোঁৱৰণি আৰু সতৰ্কবাণী',
  auditLogs: 'অডিট লগ',
  integrityCheck: 'তথ্য অখণ্ডতা পৰীক্ষা',
  androidBlueprint: 'Android আৰ্কিটেকচাৰ আৰু কোড',
  receiptNo: 'ৰচিদ',
  reversedLabel: 'ৰিভাৰ্ছ',
  advanceCreditLabel: 'জমা',
  dueLabel: 'বাকী',
  settledLabel: 'পৰিশোধিত',
  exportBackup: 'বেকআপ JSON ডাউনলোড কৰক',
  restoreBackup: 'JSON ৰ পৰা পুনৰুদ্ধাৰ',
  addServiceRecord: 'সেৱা / অভিযোগ লিখক',
  addReminder: 'সোঁৱৰণি যোগ কৰক',
  unlockApp: 'NOOT BOOK আনলক কৰক',
  enterPin: 'আপোনাৰ ৪-অংকৰ PIN দিয়ক',
  wrongPin: 'ভুল PIN। পুনৰ চেষ্টা কৰক।',
  lockNow: 'এপ লক কৰক',
  logout: 'লগআউট',
  login: 'লগইন',
  logoutConfirmMessage: 'আপুনি নিশ্চিতনে যে আপুনি লগআউট কৰিব বিচাৰে?',
  logoutDataSafeNote: 'সকলো গ্ৰাহক, নগদ এণ্ট্ৰি, ক্ৰেডিট এণ্ট্ৰি, পৰিশোধ আৰু বেকআপ এই ডিভাইচত সুৰক্ষিতভাৱে সংৰক্ষিত থাকিব।',
  welcomeBack: 'পুনৰ স্বাগতম',
  loginPromptPin: 'আপোনাৰ ৱৰ্কস্পেচত প্ৰৱেশ কৰিবলৈ ৪-অংকৰ PIN দিয়ক।',
  loginPromptReady: 'আপোনাৰ অফলাইন লেজাৰ সুৰক্ষিত আৰু সাজু আছে। আগবাঢ়িবলৈ লগইন কৰক।',
};

const hi: Translations = {
  brandName: 'NOOT BOOK',
  tagline: 'सरल ग्राहक हिसाब',
  navHome: 'होम',
  navCustomers: 'ग्राहक',
  navDueList: 'बकाया सूची',
  navPayments: 'इतिहास',
  navService: 'सेवा',
  navReports: 'रिपोर्ट',
  navSettings: 'सेटिंग्स',
  startNow: 'अभी शुरू करें',
  welcomeHeadline: 'सरल नकद, उधार और बकाया हिसाब',
  welcomeSub: 'नकद एंट्री, उधार (क्रेडिट) एंट्री और भुगतान बिना किसी झंझट के रखें।',
  trackPayments: 'नकद एंट्री कभी बकाया में नहीं जुड़ती',
  manageCustomers: 'शेष बकाया = कुल क्रेडिट - कुल भुगतान',
  secureOffline: 'ऑडिट इतिहास और PIN लॉक के साथ ऑफलाइन सुरक्षा',
  ownerNameLabel: 'मालिक का नाम',
  businessSubLabel: 'सेवा केंद्र का नाम (वैकल्पिक)',
  totalCustomers: 'कुल ग्राहक',
  totalCashTransactions: 'नकद लेनदेन',
  totalCredit: 'कुल क्रेडिट',
  totalReceived: 'भुगतान प्राप्त',
  outstandingBalance: 'कुल शेष बकाया',
  todayCollection: 'आज का संग्रह',
  thisMonth: 'इस महीने का संग्रह',
  quickActions: 'त्वरित कार्य',
  addCustomer: 'ग्राहक जोड़ें',
  cashEntry: 'नकद एंट्री',
  creditEntry: 'क्रेडिट एंट्री',
  receivePayment: 'भुगतान लें',
  addPayment: 'भुगतान लें',
  addCharge: 'क्रेडिट एंट्री',
  paymentHistory: 'भुगतान इतिहास',
  cashHistory: 'नकद इतिहास',
  creditHistory: 'क्रेडिट इतिहास',
  sendUpdate: 'अपडेट भेजें',
  reports: 'रिपोर्ट',
  settings: 'सेटिंग्स',
  searchCustomer: 'नाम या फोन नंबर से खोजें...',
  all: 'सभी',
  due: 'बकाया',
  settled: 'चुकता',
  archived: 'संग्रहित',
  advance: 'अतिरिक्त',
  noCustomersTitle: 'अभी कोई ग्राहक नहीं जोड़ा गया है',
  noCustomersDesc: 'नकद, क्रेडिट और भुगतान रिकॉर्ड शुरू करने के लिए अपना पहला ग्राहक जोड़ें।',
  customerDetails: 'ग्राहक खाता',
  openingBalance: 'प्रारंभिक शेष',
  totalCharges: 'कुल क्रेडिट',
  totalPaid: 'कुल भुगतान',
  adjustments: 'पुराना समायोजन',
  currentBalance: 'शेष बकाया',
  remainingDue: 'शेष बकाया',
  ledgerHistory: 'लेजर इतिहास',
  serviceComplaints: 'सेवा नोट्स',
  reminders: 'रिमाइंडर',
  messageLog: 'संदेश लॉग',
  paymentMethod: 'भुगतान का तरीका',
  cash: 'नकद',
  upi: 'UPI',
  bank: 'बैंक',
  amount: 'राशि',
  date: 'दिनांक',
  time: 'समय',
  notes: 'टिप्पणी',
  save: 'सहेजें',
  cancel: 'रद्द करें',
  edit: 'संपादित करें',
  archive: 'संग्रहित करें',
  restore: 'पुनर्स्थापित करें',
  reverse: 'रिवर्स करें',
  correct: 'संपादित करें',
  exportPdf: 'PDF निर्यात',
  exportExcel: 'Excel निर्यात',
  sendWhatsApp: 'WhatsApp खोलें',
  sendSms: 'SMS खोलें',
  copyMessage: 'संदेश कॉपी करें',
  neverSilentNote: 'NOOT BOOK कभी चुपचाप संदेश नहीं भेजता। आप हमेशा समीक्षा करके स्वयं भेजते हैं।',
  cashExcludedNote: 'पूरा नकद भुगतान। केवल इतिहास में सेव होता है — बकाया में नहीं जुड़ता।',
  daily: 'दैनिक',
  weekly: 'साप्ताहिक',
  monthly: 'मासिक',
  custom: 'कस्टम',
  appLock: 'ऐप लॉक (PIN)',
  backupRestore: 'बैकअप और रिस्टोर',
  language: 'भाषा',
  appearance: 'थीम',
  lightMode: 'लाइट मोड',
  darkMode: 'डार्क मोड',
  notifications: 'बकाया रिमाइंडर और अलर्ट',
  auditLogs: 'ऑडिट लॉग',
  integrityCheck: 'डेटा अखंडता जांच',
  androidBlueprint: 'Android आर्किटेक्चर और कोड',
  receiptNo: 'रसीद',
  reversedLabel: 'रिवर्स किया गया',
  advanceCreditLabel: 'जमा राशि',
  dueLabel: 'बकाया',
  settledLabel: 'चुकता',
  exportBackup: 'बैकअप JSON डाउनलोड करें',
  restoreBackup: 'JSON से रिस्टोर करें',
  addServiceRecord: 'सेवा / शिकायत दर्ज करें',
  addReminder: 'रिमाइंडर जोड़ें',
  unlockApp: 'NOOT BOOK अनलॉक करें',
  enterPin: 'अपना 4-अंकों का PIN दर्ज करें',
  wrongPin: 'गलत PIN। कृपया पुनः प्रयास करें।',
  lockNow: 'ऐप लॉक करें',
  logout: 'लॉगआउट',
  login: 'लॉगिन',
  logoutConfirmMessage: 'क्या आप वाकई लॉगआउट करना चाहते हैं?',
  logoutDataSafeNote: 'सभी ग्राहक, नकद एंट्री, क्रेडिट एंट्री, भुगतान और बैकअप इस डिवाइस पर सुरक्षित रहेंगे।',
  welcomeBack: 'वापसी पर स्वागत है',
  loginPromptPin: 'अपने वर्कस्पेस में साइन इन करने के लिए अपना 4-अंकों का PIN दर्ज करें।',
  loginPromptReady: 'आपका ऑफलाइन लेजर सुरक्षित और तैयार है। जारी रखने के लिए लॉगिन करें।',
};

const DICTIONARIES: Record<LanguageCode, Translations> = {
  en,
  as: asDict,
  hi,
};

export function getTranslations(lang: LanguageCode): Translations {
  return DICTIONARIES[lang] || en;
}

export function buildCustomerMessage(params: {
  language: LanguageCode;
  type: 'STATEMENT' | 'DUE_REMINDER' | 'PAYMENT_RECEIPT' | 'CUSTOM';
  shopName?: string;
  customerName: string;
  balanceFormatted: string;
  isAdvance: boolean;
  lastAmountFormatted?: string;
  receiptNumber?: string;
  totalChargesFormatted?: string;
  totalPaidFormatted?: string;
  customNote?: string;
}): string {
  const {
    language,
    type,
    shopName,
    customerName,
    balanceFormatted,
    isAdvance,
    lastAmountFormatted,
    receiptNumber,
    totalChargesFormatted,
    totalPaidFormatted,
    customNote,
  } = params;

  const cleanShop = shopName?.trim() || 'NOOT BOOK';
  const extra = customNote?.trim() ? `\n\n${customNote.trim()}` : '';

  if (language === 'as') {
    if (type === 'PAYMENT_RECEIPT') {
      return `নমস্কাৰ ${customerName},\n[${cleanShop}]\nআপোনাৰ ${lastAmountFormatted || ''} পৰিশোধ গ্ৰহণ কৰা হ'ল${receiptNumber ? ` (ৰচিদ: ${receiptNumber})` : ''}।\nমুঠ ক্ৰেডিট: ${totalChargesFormatted || '₹0'}\nমুঠ পৰিশোধ: ${totalPaidFormatted || '₹0'}\n${isAdvance ? 'জমা' : 'বাকী ধন'}: ${balanceFormatted}।\nধন্যবাদ!\n— ${cleanShop}${extra}`;
    }
    if (type === 'DUE_REMINDER') {
      return `নমস্কাৰ ${customerName},\n[${cleanShop}]\nআপোনাৰ বাকী ধন ${balanceFormatted}।${totalChargesFormatted ? ` (মুঠ ক্ৰেডিট: ${totalChargesFormatted}, পৰিশোধ: ${totalPaidFormatted || '₹0'})` : ''}\nঅনুগ্ৰহ কৰি সুবিধাজনক সময়ত পৰিশোধ কৰিব।\nধন্যবাদ!\n— ${cleanShop}${extra}`;
    }
    if (type === 'STATEMENT') {
      return `নমস্কাৰ ${customerName},\n[${cleanShop}] হিচাপ বিৱৰণ:\nমুঠ ক্ৰেডিট: ${totalChargesFormatted || '₹0'}\nমুঠ পৰিশোধ: ${totalPaidFormatted || '₹0'}\n${isAdvance ? 'জমা' : 'বাকী ধন'}: ${balanceFormatted}।\nধন্যবাদ!\n— ${cleanShop}${extra}`;
    }
    return `নমস্কাৰ ${customerName},\n[${cleanShop}]${extra || '\nআপোনাৰ হিচাপ সম্পৰ্কীয় আপডেট।'}\n— ${cleanShop}`;
  }

  if (language === 'hi') {
    if (type === 'PAYMENT_RECEIPT') {
      return `नमस्ते ${customerName},\n[${cleanShop}]\nआपका ${lastAmountFormatted || ''} का भुगतान प्राप्त हुआ${receiptNumber ? ` (रसीद: ${receiptNumber})` : ''}।\nकुल क्रेडिट: ${totalChargesFormatted || '₹0'}\nकुल भुगतान: ${totalPaidFormatted || '₹0'}\n${isAdvance ? 'जमा राशि' : 'शेष बकाया'}: ${balanceFormatted}।\nधन्यवाद!\n— ${cleanShop}${extra}`;
    }
    if (type === 'DUE_REMINDER') {
      return `नमस्ते ${customerName},\n[${cleanShop}]\nआपका शेष बकाया ${balanceFormatted} है।${totalChargesFormatted ? ` (कुल क्रेडिट: ${totalChargesFormatted}, भुगतान: ${totalPaidFormatted || '₹0'})` : ''}\nकृपया सुविधाजनक समय पर भुगतान करें।\nधन्यवाद!\n— ${cleanShop}${extra}`;
    }
    if (type === 'STATEMENT') {
      return `नमस्ते ${customerName},\n[${cleanShop}] खाता विवरण:\nकुल क्रेडिट: ${totalChargesFormatted || '₹0'}\nकुल भुगतान: ${totalPaidFormatted || '₹0'}\n${isAdvance ? 'जमा राशि' : 'शेष बकाया'}: ${balanceFormatted}।\nधन्यवाद!\n— ${cleanShop}${extra}`;
    }
    return `नमस्ते ${customerName},\n[${cleanShop}]${extra || '\nआपके खाते से जुड़ा अपडेट।'}\n— ${cleanShop}`;
  }

  if (type === 'PAYMENT_RECEIPT') {
    return `Dear ${customerName},\n[${cleanShop}]\nPayment received: ${lastAmountFormatted || ''}${receiptNumber ? ` (Receipt: ${receiptNumber})` : ''}.\nTotal Credit: ${totalChargesFormatted || '₹0'}\nTotal Paid: ${totalPaidFormatted || '₹0'}\n${isAdvance ? 'Credit Balance' : 'Remaining Due'}: ${balanceFormatted}.\nThank you!\n— ${cleanShop}${extra}`;
  }
  if (type === 'DUE_REMINDER') {
    return `Dear ${customerName},\n[${cleanShop}]\nFriendly reminder: your remaining due is ${balanceFormatted}.${totalChargesFormatted ? ` (Total Credit: ${totalChargesFormatted}, Paid: ${totalPaidFormatted || '₹0'})` : ''}\nPlease settle at your convenience.\nThank you!\n— ${cleanShop}${extra}`;
  }
  if (type === 'STATEMENT') {
    return `Dear ${customerName},\n[${cleanShop}] Account Summary:\nTotal Credit: ${totalChargesFormatted || '₹0'}\nTotal Paid: ${totalPaidFormatted || '₹0'}\n${isAdvance ? 'Credit Balance' : 'Remaining Due'}: ${balanceFormatted}.\nThank you!\n— ${cleanShop}${extra}`;
  }
  return `Dear ${customerName},\n[${cleanShop}]${extra || '\nUpdate regarding your account.'}\n— ${cleanShop}`;
}
