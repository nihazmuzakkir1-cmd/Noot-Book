import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageSquare, ShieldAlert } from 'lucide-react';
import { Customer, MessageChannel, MessageLog } from '../../types/nootbook';
import { useNootBook } from '../../context/NootBookContext';
import { buildCustomerMessage } from '../../lib/i18n';
import { formatCurrency } from '../../lib/ledger';
import { buildSmsUrl, buildWhatsAppUrl } from '../../lib/security';
import { Modal } from '../Modal';

interface SendMessageModalProps {
  open: boolean;
  onClose: () => void;
  defaultCustomer?: Customer | null;
  defaultType?: MessageLog['messageType'];
  lastAmount?: number;
  receiptNumber?: string;
}

export function SendMessageModal({
  open,
  onClose,
  defaultCustomer,
  defaultType = 'DUE_REMINDER',
  lastAmount,
  receiptNumber,
}: SendMessageModalProps) {
  const {
    customers,
    customerSummaries,
    owner,
    language,
    t,
    logMessageIntent,
    showToast,
  } = useNootBook();

  const symbol = owner?.currencySymbol || '₹';
  const [customerId, setCustomerId] = useState('');
  const [msgType, setMsgType] = useState<MessageLog['messageType']>(defaultType);
  const [customNote, setCustomNote] = useState('');
  const [editedBody, setEditedBody] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustomerId(defaultCustomer?.id || customers.find((c) => !c.isArchived)?.id || '');
    setMsgType(defaultType);
    setCustomNote('');
    setCopied(false);
  }, [open, defaultCustomer, defaultType, customers]);

  const customer = customers.find((c) => c.id === customerId) || null;
  const summary = customer ? customerSummaries.get(customer.id) : undefined;

  const activeShopName = owner?.shopName || owner?.businessSubtitle || 'NOOT BOOK';

  const generatedMessage = useMemo(() => {
    if (!customer || !summary) return '';
    return buildCustomerMessage({
      language,
      type: msgType,
      shopName: activeShopName,
      customerName: customer.name,
      balanceFormatted: formatCurrency(Math.abs(summary.netBalance), symbol),
      isAdvance: summary.netBalance < 0,
      lastAmountFormatted: lastAmount ? formatCurrency(lastAmount, symbol) : undefined,
      receiptNumber,
      totalChargesFormatted: formatCurrency(summary.totalCredit, symbol),
      totalPaidFormatted: formatCurrency(summary.totalPayments, symbol),
      customNote,
    });
  }, [customer, summary, language, msgType, activeShopName, symbol, lastAmount, receiptNumber, customNote]);

  useEffect(() => {
    setEditedBody(generatedMessage);
  }, [generatedMessage]);

  const handleCopy = async () => {
    if (!editedBody || !customer) return;
    try {
      await navigator.clipboard.writeText(editedBody);
      setCopied(true);
      await logMessageIntent({
        customerId: customer.id,
        channel: MessageChannel.SHARE,
        recipientPhone: customer.phone,
        messageType: msgType,
        messageBody: editedBody,
      });
      showToast('Message copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Unable to copy automatically. Select text and copy manually.', 'error');
    }
  };

  const handleOpenLink = (channel: MessageChannel) => {
    if (!customer) return;
    void logMessageIntent({
      customerId: customer.id,
      channel,
      recipientPhone: customer.phone,
      messageType: msgType,
      messageBody: editedBody,
    });
    showToast(`${channel === MessageChannel.WHATSAPP ? 'WhatsApp' : 'SMS'} composer opened.`, 'info');
  };

  const waHref = customer ? buildWhatsAppUrl(customer.phone, editedBody) : '#';
  const smsHref = customer ? buildSmsUrl(customer.phone, editedBody) : '#';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.sendUpdate}
      subtitle="Review and confirm your customer statement or payment reminder before sending."
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 px-3.5 py-2.5 text-xs text-[#0B2B7E] dark:text-blue-200">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p>{t.neverSilentNote}</p>
            <p className="text-[11px] opacity-90">
              Signature: <strong>{activeShopName}</strong>
              {owner?.smsSenderId ? ` · Registered Sender ID: ${owner.smsSenderId} (gateway pending)` : ''}
            </p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Customer
          </label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.phone}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            Template Type
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {([
              { id: 'DUE_REMINDER', label: 'Due Reminder' },
              { id: 'STATEMENT', label: 'Statement' },
              { id: 'PAYMENT_RECEIPT', label: 'Receipt' },
              { id: 'CUSTOM', label: 'Custom' },
            ] as { id: MessageLog['messageType']; label: string }[]).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMsgType(item.id)}
                className={`px-2 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  msgType === item.id
                    ? 'bg-[#0B2B7E] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Additional Note (Optional)
          </label>
          <input
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Add a personal line..."
            className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Message Preview ({language.toUpperCase()})
          </label>
          <textarea
            rows={6}
            value={editedBody}
            onChange={(e) => setEditedBody(e.target.value)}
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
          />
        </div>

        {customer ? (
          <div className="space-y-2.5 pt-1">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleOpenLink(MessageChannel.WHATSAPP)}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <MessageSquare className="h-4 w-4" />
              <span>{t.sendWhatsApp}</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={smsHref}
                onClick={() => handleOpenLink(MessageChannel.SMS)}
                className="h-11 rounded-xl bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>{t.sendSms}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copied' : t.copyMessage}</span>
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add a customer first to compose WhatsApp or SMS statements.
          </p>
        )}
      </div>
    </Modal>
  );
}
