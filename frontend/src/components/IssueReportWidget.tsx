'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Flag, X, Send, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import {
  ISSUE_CATEGORIES,
  IssueReportCategory,
  MAX_ISSUE_DESCRIPTION_CHARS,
  createClientReportId,
  extractIssueReportContext,
  getBasicDeviceSummary,
  submitIssueReport,
} from '@/lib/issue-report';

const APP_REVISION =
  (process.env.NEXT_PUBLIC_GIT_SHA || process.env.NEXT_PUBLIC_CF_PAGES_COMMIT_SHA || '').slice(0, 12);

export function IssueReportWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<IssueReportCategory>('video_broken');
  const [description, setDescription] = useState('');
  const [reportId, setReportId] = useState<string>(() => createClientReportId());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);

  // Hide on admin-only routes
  const isAdminRoute = Boolean(pathname && pathname.startsWith('/admin'));

  // Close on Escape and manage initial focus cleanly
  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (prevActive && typeof prevActive.focus === 'function') {
        prevActive.focus();
      } else {
        triggerBtnRef.current?.focus();
      }
    };
  }, [open, submitting]);

  if (isAdminRoute) return null;

  const activeCategoryMeta =
    ISSUE_CATEGORIES.find((c) => c.id === category) || ISSUE_CATEGORIES[0];

  const handleOpen = () => {
    setErrorMsg(null);
    if (submitted) {
      setSubmitted(false);
      setDescription('');
      setReportId(createClientReportId());
    }
    // Pre-select the most relevant category based on current route/tab
    if (!description.trim()) {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const ctx = extractIssueReportContext(pathname || '/', search);
      if (ctx.page_type === 'quiz') {
        setCategory('quiz_error');
      } else if (ctx.page_type === 'watch' || ctx.page_type === 'lecture') {
        setCategory('video_broken');
      }
    }
    setOpen(true);
  };

  const handleCategoryChange = (nextCat: IssueReportCategory) => {
    setCategory(nextCat);
    setErrorMsg(null);
    // Fresh idempotency key if the user changes the report content before retrying
    setReportId(createClientReportId());
  };

  const handleDescriptionChange = (val: string) => {
    setDescription(val.slice(0, MAX_ISSUE_DESCRIPTION_CHARS));
    if (errorMsg) setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const ctx = extractIssueReportContext(pathname || '/', search);
      const res = await submitIssueReport({
        category,
        description: description.trim(),
        ...ctx,
        device_summary: getBasicDeviceSummary(),
        app_revision: APP_REVISION || undefined,
        client_report_id: reportId,
        website: '',
      });

      if (res.delivered) {
        setSubmitted(true);
        setDescription('');
        setReportId(createClientReportId());
      }
    } catch (err) {
      // Keep category, description, and reportId intact for safe duplicate-free retry
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'تعذّر إرسال البلاغ مؤقتاً — تم الاحتفاظ بكلامك، جرّب الإرسال تاني.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="bg-[var(--bg-canvas)] pb-[calc(env(safe-area-inset-bottom)+1rem)] min-[1600px]:p-0">
        {/* Float only when the outer margin can hold the entire control. */}
      <button
        id="issue-report-trigger"
        ref={triggerBtnRef}
        type="button"
        onClick={handleOpen}
        aria-label="بلّغ عن مشكلة"
        data-testid="issue-report-trigger"
        dir="rtl"
        className="flex mx-auto min-[1600px]:fixed min-[1600px]:left-5 min-[1600px]:bottom-[calc(env(safe-area-inset-bottom)+14px)] min-[1600px]:z-40 items-center gap-1.5 min-h-[44px] px-3 sm:px-3.5 rounded-full border hover:underline text-xs sm:text-[13px] font-bold transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        <Flag className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
        <span>بلّغ عن مشكلة</span>
      </button>
      </div>

      {/* Compact RTL Bottom-Sheet (mobile) / Modal Card (desktop) */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          style={{ backgroundColor: 'rgba(11, 15, 20, 0.55)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="issue-report-title"
            dir="rtl"
            data-testid="issue-report-dialog"
            className="w-full max-h-[95dvh] overflow-y-auto overscroll-contain sm:max-w-md rounded-t-2xl sm:rounded-2xl border shadow-2xl p-4 sm:p-5 pb-[calc(env(safe-area-inset-bottom)+16px)] sm:pb-5 space-y-4 animate-in slide-in-from-bottom-4 sm:zoom-in-95"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: 'var(--bg-inset)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent)',
                  }}
                >
                  <Flag className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 id="issue-report-title" className="text-sm sm:text-base font-extrabold leading-tight">
                    بلّغ عن مشكلة
                  </h2>
                  <p className="text-[11.5px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                    بلاغك بيوصلنا فوراً من غير تسجيل دخول ولا مقاطعة لمذاكرتك
                  </p>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => !submitting && setOpen(false)}
                aria-label="إغلاق"
                className="w-10 h-10 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-inset)',
                  color: 'var(--text-secondary)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submitted ? (
              <div
                data-testid="issue-report-success"
                className="py-5 px-3 text-center space-y-3"
              >
                <div
                  className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                  style={{ backgroundColor: 'rgba(16, 185, 129, 0.14)', color: 'var(--accent-emerald)' }}
                >
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    تم إرسال البلاغ
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    شكراً ليك! وصلنا البلاغ وهنراجعه ونصلّحه في أسرع وقت.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-full min-h-[44px] rounded-xl font-bold text-sm cursor-pointer transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  رجوع للمذاكرة
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* Category chips */}
                <fieldset className="space-y-2">
                  <legend className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                    نوع المشكلة
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {ISSUE_CATEGORIES.map((item) => {
                      const active = category === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleCategoryChange(item.id)}
                          className="min-h-[44px] px-3 py-2 rounded-xl border text-right text-xs sm:text-[13px] font-bold transition-all cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-inset)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Optional short description */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="issue-report-desc"
                      className="text-xs font-bold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      تفاصيل إضافية <span style={{ color: 'var(--text-muted)' }}>(اختياري)</span>
                    </label>
                    <span
                      dir="ltr"
                      className="text-[11px] tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {description.length}/{MAX_ISSUE_DESCRIPTION_CHARS}
                    </span>
                  </div>
                  <textarea
                    id="issue-report-desc"
                    rows={3}
                    maxLength={MAX_ISSUE_DESCRIPTION_CHARS}
                    value={description}
                    onChange={(e) => handleDescriptionChange(e.target.value)}
                    placeholder={activeCategoryMeta.placeholder}
                    disabled={submitting}
                    className="w-full rounded-xl border px-3 py-2.5 text-base leading-relaxed resize-none"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                {/* Error banner (retains user input for safe retry) */}
                {errorMsg && (
                  <div
                    role="alert"
                    data-testid="issue-report-error"
                    className="flex items-start gap-2 px-3 py-2.5 rounded-xl border text-xs sm:text-[13px] font-bold leading-snug"
                    style={{
                      backgroundColor: 'rgba(244, 63, 94, 0.10)',
                      borderColor: 'var(--accent-rose)',
                      color: 'var(--accent-rose)',
                    }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="issue-report-submit"
                  className="w-full min-h-[46px] rounded-xl font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed hover:opacity-95"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري الإرسال...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>إرسال</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
