import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { useNootBook } from '../context/NootBookContext';
import { BrandMark } from './BrandMark';

export function PinLockScreen() {
  const { unlockWithPin, t, owner } = useNootBook();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');

  const handlePress = async (num: string) => {
    if (digits.length >= 4) return;
    setError('');
    const next = digits + num;
    setDigits(next);
    if (next.length === 4) {
      const ok = await unlockWithPin(next);
      if (!ok) {
        setError(t.wrongPin);
        setDigits('');
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  };

  return (
    <div className="min-h-screen w-full bg-[#F7F9FC] dark:bg-slate-950 flex flex-col">
      {/* Classic Solid Royal Blue Header with Gold Accent */}
      <header className="w-full bg-[#0B2B7E] border-b-2 border-[#E6A817] text-white">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-center gap-2.5">
          <BrandMark size={30} />
          <span className="text-base font-bold tracking-tight whitespace-nowrap">
            NOOT <span className="text-[#F5B82E]">BOOK</span>
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-xs nb-card p-6 flex flex-col items-center">
          <div className="h-12 w-12 rounded-xl bg-[#0B2B7E] flex items-center justify-center text-[#F5B82E]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {t.unlockApp}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {owner?.displayName || 'NOOT BOOK'}
          </p>
          <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
            {t.enterPin}
          </p>

          <div className="mt-4 flex items-center gap-3.5">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-3.5 w-3.5 rounded-full border-2 transition-colors ${
                  digits.length > idx
                    ? 'bg-[#0B2B7E] border-[#0B2B7E] dark:bg-[#F5B82E] dark:border-[#F5B82E]'
                    : 'border-slate-300 dark:border-slate-600 bg-transparent'
                }`}
              />
            ))}
          </div>

          {error && (
            <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400 text-center" role="alert">
              {error}
            </p>
          )}

          <div className="mt-6 grid grid-cols-3 gap-2.5 w-full">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => void handlePress(n)}
                className="h-12 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white active:scale-95 text-lg font-semibold font-mono tabular-nums transition-all cursor-pointer"
              >
                {n}
              </button>
            ))}
            <div />
            <button
              type="button"
              onClick={() => void handlePress('0')}
              className="h-12 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white active:scale-95 text-lg font-semibold font-mono tabular-nums transition-all cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Delete digit"
              className="h-12 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 active:scale-95 flex items-center justify-center transition-all cursor-pointer"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
