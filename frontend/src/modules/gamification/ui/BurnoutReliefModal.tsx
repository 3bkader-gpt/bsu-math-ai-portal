'use client';

import { Lightbulb, X } from 'lucide-react';

/**
 * Non-blocking compact assistance toast shown when the student gets
 * stuck on consecutive wrong answers. Never dims the screen or interrupts
 * active exam flow.
 */
export default function BurnoutReliefModal({
  isGirls = false,
  questionHint,
  onClose,
  onOpenHint,
}: {
  isGirls?: boolean;
  questionHint: string | null;
  onClose: () => void;
  /** Opens the hint for the stuck question. */
  onOpenHint: () => void;
}) {
  const accent = isGirls ? '#F43F5E' : '#0D9488';

  return (
    <div
      className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:right-5 sm:max-w-sm z-[60] animate-in slide-in-from-bottom-4 fade-in duration-200 pointer-events-none"
      role="status"
      aria-live="polite"
      dir="rtl"
    >
      <div
        className="pointer-events-auto flex items-center gap-3 rounded-2xl border px-3.5 py-3 shadow-lg"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-prominent)',
          boxShadow: 'var(--card-shadow-hover)',
        }}
      >
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${accent}18`, color: accent }}
        >
          <Lightbulb className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
            السؤال محتاج تلميح سريع؟
          </p>
          <p className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>
            اتحفظ تلقائياً في دفتر الأخطاء للمراجعة.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {questionHint && (
            <button
              type="button"
              onClick={onOpenHint}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-90"
              style={{ backgroundColor: accent, color: '#ffffff' }}
            >
              تلميح
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-muted)' }}
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
