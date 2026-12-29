import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserPlus,
} from 'lucide-react';
import { useNootBook } from '../context/NootBookContext';
import { LanguageCode } from '../types/nootbook';
import { BrandMark } from './BrandMark';

type AuthMode = 'login' | 'signup' | 'forgot';

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="w-full h-10 pl-3 pr-10 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
        />
        <button
          type="button"
          onClick={() => setShow((prev) => !prev)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function AuthScreen() {
  const {
    hasAnyAccount,
    legacyOwner,
    authSetupNeeded,
    firebaseConsoleAuthUrl,
    language,
    setLanguage,
    createAccount,
    upgradeLegacyOwner,
    loginWithCredentials,
    resetPasswordWithRecoveryKey,
    showToast,
  } = useNootBook();

  const [mode, setMode] = useState<AuthMode>(hasAnyAccount && !legacyOwner ? 'login' : 'signup');

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Create Account / Legacy Upgrade fields
  const [ownerName, setOwnerName] = useState(legacyOwner?.displayName || '');
  const [shopName, setShopName] = useState(legacyOwner?.shopName || legacyOwner?.businessSubtitle || '');
  const [mobile, setMobile] = useState(legacyOwner?.phone || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Forgot Password fields
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotKey, setForgotKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // One-time Recovery Key screen
  const [issuedKey, setIssuedKey] = useState<{
    key: string;
    username: string;
    title: string;
    subtitle: string;
    autoLoginPassword?: string;
  } | null>(null);
  const [keyCopied, setKeyCopied] = useState(false);
  const [keyAcknowledged, setKeyAcknowledged] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetFormError = () => setError('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFormError();
    setSubmitting(true);
    const res = await loginWithCredentials({
      identifier: loginIdentifier,
      password: loginPassword,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Unable to sign in.');
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFormError();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = legacyOwner
      ? await upgradeLegacyOwner({
          ownerName,
          shopName,
          mobile,
          username,
          password,
        })
      : await createAccount({
          ownerName,
          shopName,
          mobile,
          username,
          password,
          language,
        });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Could not create account.');
      return;
    }

    if (res.data.cloudCreated || !res.data.recoveryKey) {
      // Cloud account signed in immediately; no offline recovery key screen needed
      return;
    }

    setKeyCopied(false);
    setKeyAcknowledged(false);
    setIssuedKey({
      key: res.data.recoveryKey,
      username: res.data.owner.username || username.trim().toLowerCase(),
      title: legacyOwner ? 'Account Secured!' : 'Account Created!',
      subtitle:
        'Save this one-time Recovery Key somewhere safe. It is the only way to reset your password offline.',
      autoLoginPassword: password,
    });
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFormError();
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = await resetPasswordWithRecoveryKey({
      username: forgotUsername,
      recoveryKey: forgotKey,
      newPassword,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Could not reset password.');
      return;
    }

    setKeyCopied(false);
    setKeyAcknowledged(false);
    setIssuedKey({
      key: res.data.newRecoveryKey,
      username: forgotUsername.trim().toLowerCase(),
      title: 'Password Updated!',
      subtitle:
        'Your old Recovery Key has been retired. Save this new Recovery Key in a safe place.',
      autoLoginPassword: newPassword,
    });
  };

  const handleCopyKey = async () => {
    if (!issuedKey) return;
    try {
      await navigator.clipboard.writeText(issuedKey.key);
      setKeyCopied(true);
      showToast('Recovery Key copied.');
      setTimeout(() => setKeyCopied(false), 2000);
    } catch {
      showToast('Select the Recovery Key and copy manually.', 'info');
    }
  };

  const handleContinueAfterKey = async () => {
    if (!issuedKey) return;
    setSubmitting(true);
    const res = await loginWithCredentials({
      identifier: issuedKey.username,
      password: issuedKey.autoLoginPassword || '',
    });
    setSubmitting(false);
    if (!res.ok) {
      setIssuedKey(null);
      setMode('login');
      setLoginIdentifier(issuedKey.username);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F7F9FC] dark:bg-slate-950 flex flex-col">
      {/* Classic Solid Royal Blue Header with subtle Gold rule */}
      <header className="w-full bg-[#0B2B7E] border-b-2 border-[#E6A817] text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <span className="text-base font-bold tracking-tight whitespace-nowrap">
              NOOT <span className="text-[#F5B82E]">BOOK</span>
            </span>
          </div>

          <div className="flex items-center gap-1 bg-white/10 p-0.5 rounded-lg">
            {([
              { code: 'en', label: 'EN' },
              { code: 'as', label: 'অসমীয়া' },
              { code: 'hi', label: 'हिन्दी' },
            ] as { code: LanguageCode; label: string }[]).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLanguage(item.code)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  language === item.code
                    ? 'bg-[#E6A817] text-[#061746]'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        {issuedKey ? (
          /* One-Time Recovery Key Display */
          <div className="w-full max-w-md nb-card overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  {issuedKey.title}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Account: <span className="font-mono font-semibold">@{issuedKey.username}</span>
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {issuedKey.subtitle}
              </p>

              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 p-4 text-center space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-[#F5B82E]">
                  Your Recovery Key
                </p>
                <p className="text-lg sm:text-xl font-bold font-mono tracking-wider text-slate-900 dark:text-white select-all">
                  {issuedKey.key}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyKey()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-amber-900 dark:text-[#F5B82E] cursor-pointer"
                >
                  {keyCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{keyCopied ? 'Copied' : 'Copy Recovery Key'}</span>
                </button>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 px-3 py-2.5 text-[11px] text-[#0B2B7E] dark:text-blue-200">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  This key is never stored in plain text and cannot be viewed again after leaving this screen.
                </span>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keyAcknowledged}
                  onChange={(e) => setKeyAcknowledged(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#0B2B7E] focus:ring-[#0B2B7E]"
                />
                <span>I have saved my Recovery Key in a safe place.</span>
              </label>

              <button
                type="button"
                disabled={!keyAcknowledged || submitting}
                onClick={() => void handleContinueAfterKey()}
                className="w-full h-10 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>Open NOOT BOOK</span>
                <ArrowRight className="h-4 w-4 text-[#F5B82E]" />
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md nb-card overflow-hidden">
            {/* Brand Title + Tabs */}
            <div className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <BrandMark size={40} />
                <div className="min-w-0">
                  <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                    {legacyOwner
                      ? 'Secure Your Existing Account'
                      : mode === 'login'
                        ? 'Owner Login'
                        : mode === 'signup'
                          ? 'Create Account'
                          : 'Reset Password'}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {legacyOwner
                      ? 'All existing customers and records will stay safely attached.'
                      : 'Simple Customer Service, Ledger & Payments'}
                  </p>
                </div>
              </div>

              {!legacyOwner && mode !== 'forgot' && (
                <div className="mt-4 grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetFormError();
                    }}
                    className={`h-8 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[#0B2B7E] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      resetFormError();
                    }}
                    className={`h-8 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-[#0B2B7E] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}
            </div>

            <div className="p-6">
              {authSetupNeeded && (
                <div className="mb-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                  <p className="font-semibold flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>One-time setup required for Cross-Device Login</span>
                  </p>
                  <p className="leading-relaxed">
                    Open Firebase Console, go to <strong>Authentication → Sign-in method → Email/Password</strong>, toggle it <strong>Enable</strong>, and save. Then try logging in or creating your account again.
                  </p>
                  <a
                    href={firebaseConsoleAuthUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0B2B7E] text-white text-xs font-semibold hover:bg-[#1139A3]"
                  >
                    <span>Enable in Firebase Console</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#F5B82E]" />
                  </a>
                </div>
              )}

              {mode === 'login' && !legacyOwner && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Mobile Number or Username *
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="Enter username or 10-digit mobile"
                      autoComplete="username"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
                    />
                  </div>

                  <PasswordInput
                    id="login-password"
                    label="Password *"
                    value={loginPassword}
                    onChange={setLoginPassword}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                  />

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setForgotUsername(loginIdentifier);
                        resetFormError();
                      }}
                      className="text-xs font-semibold text-[#0B2B7E] dark:text-[#F5B82E] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {error && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-10 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4 text-[#F5B82E]" />
                    <span>{submitting ? 'Signing in...' : 'Login'}</span>
                  </button>

                  {!hasAnyAccount && (
                    <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                      New to NOOT BOOK?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup');
                          resetFormError();
                        }}
                        className="font-semibold text-[#0B2B7E] dark:text-[#F5B82E] hover:underline cursor-pointer"
                      >
                        Create Account
                      </button>
                    </p>
                  )}
                </form>
              )}

              {(mode === 'signup' || legacyOwner) && (
                <form onSubmit={handleSignupSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="signup-owner"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Owner Name *
                      </label>
                      <input
                        id="signup-owner"
                        type="text"
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="Full name"
                        className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="signup-mobile"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Mobile Number *
                      </label>
                      <input
                        id="signup-mobile"
                        type="tel"
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-shop"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Shop Name *
                    </label>
                    <div className="relative">
                      <Store className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        id="signup-shop"
                        type="text"
                        required
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="Your shop or service name"
                        className="w-full h-10 pl-9 pr-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-username"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Username *
                    </label>
                    <input
                      id="signup-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. rahul_ledger"
                      autoComplete="username"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <PasswordInput
                      id="signup-password"
                      label="Password *"
                      value={password}
                      onChange={setPassword}
                      placeholder="Min 6 characters"
                      autoComplete="new-password"
                    />
                    <PasswordInput
                      id="signup-confirm-password"
                      label="Confirm Password *"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                    />
                  </div>

                  {error && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-10 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <UserPlus className="h-4 w-4 text-[#F5B82E]" />
                    <span>
                      {submitting
                        ? 'Saving...'
                        : legacyOwner
                          ? 'Secure Account & Continue'
                          : 'Create Account'}
                    </span>
                  </button>
                </form>
              )}

              {mode === 'forgot' && !legacyOwner && (
                <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                  <div className="flex items-start gap-2 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 px-3 py-2 text-[11px] text-[#0B2B7E] dark:text-blue-200">
                    <KeyRound className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>
                      For cross-device cloud accounts, update your password inside <strong>Settings → Change Password</strong> while signed in. Phone numbers alone cannot reset accounts. Pre-cloud local accounts can still reset using a saved Recovery Key below.
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="forgot-username"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Username *
                    </label>
                    <input
                      id="forgot-username"
                      type="text"
                      required
                      value={forgotUsername}
                      onChange={(e) => setForgotUsername(e.target.value)}
                      placeholder="Your account username"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="forgot-key"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Recovery Key *
                    </label>
                    <input
                      id="forgot-key"
                      type="text"
                      required
                      value={forgotKey}
                      onChange={(e) => setForgotKey(e.target.value.toUpperCase())}
                      placeholder="NB-XXXX-XXXX-XXXX-XXXX"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2B7E] dark:focus:ring-[#F5B82E]"
                    />
                  </div>

                  <PasswordInput
                    id="forgot-new-password"
                    label="New Password *"
                    value={newPassword}
                    onChange={setNewPassword}
                    placeholder="Min 6 characters"
                    autoComplete="new-password"
                  />

                  <PasswordInput
                    id="forgot-confirm-password"
                    label="Confirm New Password *"
                    value={confirmNewPassword}
                    onChange={setConfirmNewPassword}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                  />

                  {error && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-10 rounded-lg bg-[#0B2B7E] hover:bg-[#1139A3] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="h-4 w-4 text-[#F5B82E]" />
                    <span>{submitting ? 'Resetting...' : 'Reset Password'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetFormError();
                    }}
                    className="w-full h-9 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B2B7E] dark:hover:text-[#F5B82E] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Login</span>
                  </button>
                </form>
              )}

              {/* Honest cloud cross-device sync notice */}
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  No OTP required. Sign in to the same account from any mobile phone using your Username or Mobile Number and Password. Every user&apos;s Customers, Payments, Dues, Service Notes, and Reports stay strictly isolated and saved safely.
                </span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
