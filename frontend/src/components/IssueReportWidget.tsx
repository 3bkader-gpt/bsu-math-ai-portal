'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  Flag,
  X,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MessageSquareText,
  RefreshCw,
} from 'lucide-react';
import { getApiUrl } from '@/lib/api';
import {
  ISSUE_CATEGORIES,
  IssueReportCategory,
  IssueReportStatus,
  MAX_ISSUE_CONTACT_CHARS,
  MAX_ISSUE_DESCRIPTION_CHARS,
  SavedIssueReportRef,
  TrackedIssueReport,
  createClientReportId,
  extractIssueReportContext,
  getBasicDeviceSummary,
  loadSavedIssueReports,
  saveIssueReportRef,
  submitIssueReport,
  trackIssueReports,
} from '@/lib/issue-report';

const APP_REVISION =
  (process.env.NEXT_PUBLIC_GIT_SHA || process.env.NEXT_PUBLIC_CF_PAGES_COMMIT_SHA || '').slice(0, 12);

interface SubjectOption {
  id: number;
  name: string;
}

interface LectureOption {
  id: number;
  lecture_num: number;
  title: string;
}

const STATUS_STYLE: Record<IssueReportStatus, { bg: string; color: string; border: string }> = {
  new: {
    bg: 'rgba(59, 130, 246, 0.12)',
    color: '#3b82f6',
    border: 'rgba(59, 130, 246, 0.35)',
  },
  reviewing: {
    bg: 'rgba(245, 158, 11, 0.14)',
    color: '#d97706',
    border: 'rgba(245, 158, 11, 0.40)',
  },
  resolved: {
    bg: 'rgba(16, 185, 129, 0.14)',
    color: 'var(--accent-emerald)',
    border: 'rgba(16, 185, 129, 0.40)',
  },
  dismissed: {
    bg: 'var(--bg-inset)',
    color: 'var(--text-muted)',
    border: 'var(--border-subtle)',
  },
};

function formatReportDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function IssueReportWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'new' | 'mine'>('new');

  // New report form state
  const [category, setCategory] = useState<IssueReportCategory>('video_broken');
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState('');
  const [reportId, setReportId] = useState<string>(() => createClientReportId());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [lastReportCode, setLastReportCode] = useState<string | null>(null);

  // Optional context override state (subject / lecture)
  const [overrideTarget, setOverrideTarget] = useState(false);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [lectures, setLectures] = useState<LectureOption[]>([]);
  const [overrideSubjectId, setOverrideSubjectId] = useState<number | ''>('');
  const [overrideLectureId, setOverrideLectureId] = useState<number | ''>('');
  const [loadingTargets, setLoadingTargets] = useState(false);

  // Saved & tracked reports state
  const [savedRefs, setSavedRefs] = useState<SavedIssueReportRef[]>([]);
  const [trackedReports, setTrackedReports] = useState<TrackedIssueReport[]>([]);
  const [loadingTracked, setLoadingTracked] = useState(false);
  const [trackedError, setTrackedError] = useState<string | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);

  // Hide on admin-only routes
  const isAdminRoute = Boolean(pathname && pathname.startsWith('/admin'));

  // Load saved refs once on mount
  useEffect(() => {
    setSavedRefs(loadSavedIssueReports());
  }, []);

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

  const refreshTracked = useCallback(async (refsToCheck: SavedIssueReportRef[]) => {
    if (!refsToCheck.length) {
      setTrackedReports([]);
      setTrackedError(null);
      return;
    }
    setLoadingTracked(true);
    setTrackedError(null);
    try {
      const items = await trackIssueReports(refsToCheck);
      setTrackedReports(items);
    } catch (err) {
      setTrackedError(
        err instanceof Error ? err.message : 'تعذّر تحميل حالة البلاغات حالياً.'
      );
    } finally {
      setLoadingTracked(false);
    }
  }, []);

  // Lazily load subjects when the user toggles target override
  useEffect(() => {
    if (!open || !overrideTarget || subjects.length > 0) return;
    let cancelled = false;
    setLoadingTargets(true);
    fetch(getApiUrl('/api/subjects'))
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setSubjects(
          list
            .filter((s) => s && typeof s.id === 'number' && typeof s.name === 'string')
            .map((s) => ({ id: s.id, name: s.name }))
        );
      })
      .catch(() => {
        // Ignore silently — student can still submit without override
      })
      .finally(() => {
        if (!cancelled) setLoadingTargets(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, overrideTarget, subjects.length]);

  // Lazily load lectures when an override subject is selected
  useEffect(() => {
    if (!overrideTarget || !overrideSubjectId) {
      setLectures([]);
      return;
    }
    let cancelled = false;
    fetch(getApiUrl(`/api/subjects/${overrideSubjectId}/lectures`))
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setLectures(
          list
            .filter((l) => l && typeof l.id === 'number' && typeof l.title === 'string')
            .map((l) => ({
              id: l.id,
              lecture_num: Number(l.lecture_num) || 0,
              title: l.title,
            }))
        );
      })
      .catch(() => {
        if (!cancelled) setLectures([]);
      });
    return () => {
      cancelled = true;
    };
  }, [overrideTarget, overrideSubjectId]);

  if (isAdminRoute) return null;

  const activeCategoryMeta =
    ISSUE_CATEGORIES.find((c) => c.id === category) || ISSUE_CATEGORIES[0];

  const handleOpen = () => {
    setErrorMsg(null);
    const refs = loadSavedIssueReports();
    setSavedRefs(refs);
    setActiveTab('new');
    if (submitted) {
      setSubmitted(false);
      setDescription('');
      setContact('');
      setLastReportCode(null);
      setOverrideTarget(false);
      setOverrideSubjectId('');
      setOverrideLectureId('');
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

  const handleSwitchTab = (tab: 'new' | 'mine') => {
    setActiveTab(tab);
    if (tab === 'mine') {
      const refs = loadSavedIssueReports();
      setSavedRefs(refs);
      void refreshTracked(refs);
    }
  };

  const handleCategoryChange = (nextCat: IssueReportCategory) => {
    setCategory(nextCat);
    setErrorMsg(null);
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
      const finalSubjectId =
        overrideTarget && typeof overrideSubjectId === 'number'
          ? overrideSubjectId
          : ctx.subject_id;
      const finalLectureId =
        overrideTarget && typeof overrideLectureId === 'number'
          ? overrideLectureId
          : overrideTarget && typeof overrideSubjectId === 'number'
          ? undefined
          : ctx.lecture_id;

      const res = await submitIssueReport({
        category,
        description: description.trim(),
        contact: contact.trim() || undefined,
        ...ctx,
        subject_id: finalSubjectId,
        lecture_id: finalLectureId,
        device_summary: getBasicDeviceSummary(),
        app_revision: APP_REVISION || undefined,
        client_report_id: reportId,
        website: '',
      });

      if (res.delivered) {
        if (res.report_code && res.claim_token) {
          const nextRefs = saveIssueReportRef({
            report_code: res.report_code,
            claim_token: res.claim_token,
            created_at: new Date().toISOString(),
          });
          setSavedRefs(nextRefs);
          setLastReportCode(res.report_code);
        } else {
          setLastReportCode(null);
        }
        setSubmitted(true);
        setDescription('');
        setContact('');
        setOverrideTarget(false);
        setOverrideSubjectId('');
        setOverrideLectureId('');
        setReportId(createClientReportId());
      }
    } catch (err) {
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
      {/* Keep the trigger in flow at every zoom level. The study menu also opens it. */}
      <div className="bg-[var(--bg-canvas)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <button
          id="issue-report-trigger"
          ref={triggerBtnRef}
          type="button"
          onClick={handleOpen}
          aria-label="بلّغ عن مشكلة"
          data-testid="issue-report-trigger"
          dir="rtl"
          className="flex mx-auto items-center gap-1.5 min-h-[44px] px-3 sm:px-3.5 rounded-full border hover:underline text-xs sm:text-[13px] font-bold transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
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
            <div
              className="flex items-center justify-between gap-2 pb-2.5 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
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
                    بلاغك بيوصلنا فوراً من غير تسجيل دخول وتقدر تتابع الرد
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

            {/* Mode tabs: new report / track my reports */}
            <div
              className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => handleSwitchTab('new')}
                className="min-h-[38px] rounded-lg text-xs font-extrabold transition-all cursor-pointer"
                style={{
                  backgroundColor: activeTab === 'new' ? 'var(--bg-surface)' : 'transparent',
                  color: activeTab === 'new' ? 'var(--accent)' : 'var(--text-secondary)',
                  boxShadow: activeTab === 'new' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                إرسال بلاغ
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTab('mine')}
                data-testid="issue-report-tab-mine"
                className="min-h-[38px] rounded-lg text-xs font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: activeTab === 'mine' ? 'var(--bg-surface)' : 'transparent',
                  color: activeTab === 'mine' ? 'var(--accent)' : 'var(--text-secondary)',
                  boxShadow: activeTab === 'mine' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                <span>بلاغاتي</span>
                {savedRefs.length > 0 && (
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[10px] tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {savedRefs.length}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'mine' ? (
              <div className="space-y-3" data-testid="issue-report-my-list">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                    متابعة بلاغاتك من هذا الجهاز (مجهول تماماً)
                  </p>
                  {savedRefs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void refreshTracked(savedRefs)}
                      disabled={loadingTracked}
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border cursor-pointer disabled:opacity-50"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingTracked ? 'animate-spin' : ''}`} />
                      <span>تحديث</span>
                    </button>
                  )}
                </div>

                {loadingTracked && !trackedReports.length ? (
                  <div className="py-8 text-center text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                    جاري تحميل حالة بلاغاتك...
                  </div>
                ) : trackedError ? (
                  <div
                    role="alert"
                    className="px-3 py-2.5 rounded-xl border text-xs font-bold"
                    style={{
                      backgroundColor: 'rgba(244, 63, 94, 0.10)',
                      borderColor: 'var(--accent-rose)',
                      color: 'var(--accent-rose)',
                    }}
                  >
                    {trackedError}
                  </div>
                ) : trackedReports.length === 0 ? (
                  <div
                    className="py-8 px-4 rounded-xl border text-center space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                      لسه مفيش بلاغات محفوظة هنا
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      أي بلاغ جديد تبعته هيتحفظ بكود سري على جهازك تقدر تتابع منه رد الإدارة.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[50dvh] overflow-y-auto pl-0.5">
                    {trackedReports.map((rep) => {
                      const st = STATUS_STYLE[rep.status] ?? STATUS_STYLE.new;
                      return (
                        <div
                          key={rep.report_code}
                          className="p-3 rounded-xl border space-y-2"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span dir="ltr" className="text-[11px] font-mono font-bold" style={{ color: 'var(--text-secondary)' }}>
                              {rep.report_code}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-extrabold border"
                              style={{
                                backgroundColor: st.bg,
                                color: st.color,
                                borderColor: st.border,
                              }}
                            >
                              {rep.status_label}
                            </span>
                          </div>
                          <div className="text-[11px] flex items-center justify-between gap-2" style={{ color: 'var(--text-muted)' }}>
                            <span>{rep.category_label}</span>
                            <span>{formatReportDate(rep.created_at)}</span>
                          </div>
                          {rep.description && (
                            <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
                              {rep.description}
                            </p>
                          )}
                          {rep.admin_reply && (
                            <div
                              className="p-2.5 rounded-lg border text-xs leading-relaxed space-y-1"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--accent)',
                              }}
                            >
                              <div className="text-[11px] font-extrabold" style={{ color: 'var(--accent)' }}>
                                رد الإدارة:
                              </div>
                              <p className="whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
                                {rep.admin_reply}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : submitted ? (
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
                <div className="space-y-1.5">
                  <p className="text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    تم إرسال البلاغ
                  </p>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    شكراً ليك! وصلنا البلاغ وهنراجعه ونصلّحه في أسرع وقت.
                  </p>
                  {lastReportCode && (
                    <div
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold mt-1"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)' }}>كود المتابعة:</span>
                      <span dir="ltr" className="font-mono font-extrabold" style={{ color: 'var(--accent)' }}>
                        {lastReportCode}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  {lastReportCode && (
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('mine')}
                      className="flex-1 min-h-[44px] rounded-xl font-bold text-sm border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      متابعة في «بلاغاتي»
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex-1 min-h-[44px] rounded-xl font-bold text-sm cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    رجوع للمذاكرة
                  </button>
                </div>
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

                {/* Optional override target (subject/lecture) */}
                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
                    <input
                      type="checkbox"
                      checked={overrideTarget}
                      onChange={(e) => {
                        setOverrideTarget(e.target.checked);
                        if (!e.target.checked) {
                          setOverrideSubjectId('');
                          setOverrideLectureId('');
                        }
                      }}
                      className="rounded"
                    />
                    <span>البلاغ عن مادة أو محاضرة تانية غير اللي فاتحها</span>
                  </label>

                  {overrideTarget && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl border" style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}>
                      <select
                        value={overrideSubjectId}
                        onChange={(e) => {
                          const val = e.target.value ? Number(e.target.value) : '';
                          setOverrideSubjectId(val);
                          setOverrideLectureId('');
                        }}
                        disabled={loadingTargets}
                        className="w-full min-h-[40px] rounded-lg border px-2.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="">اختر المادة...</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={overrideLectureId}
                        onChange={(e) => {
                          setOverrideLectureId(e.target.value ? Number(e.target.value) : '');
                        }}
                        disabled={!overrideSubjectId || lectures.length === 0}
                        className="w-full min-h-[40px] rounded-lg border px-2.5 text-xs font-bold disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <option value="">اختر المحاضرة (اختياري)...</option>
                        {lectures.map((l) => (
                          <option key={l.id} value={l.id}>
                            محاضرة {l.lecture_num}: {l.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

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

                {/* Optional contact field */}
                <div className="space-y-1">
                  <label
                    htmlFor="issue-report-contact"
                    className="text-xs font-bold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    وسيلة تواصل للرد <span style={{ color: 'var(--text-muted)' }}>(اختياري — لو سبتها فاضية تفضل مجهول)</span>
                  </label>
                  <input
                    id="issue-report-contact"
                    type="text"
                    maxLength={MAX_ISSUE_CONTACT_CHARS}
                    value={contact}
                    onChange={(e) => setContact(e.target.value.slice(0, MAX_ISSUE_CONTACT_CHARS))}
                    placeholder="تليجرام @username أو واتساب أو إيميل..."
                    disabled={submitting}
                    className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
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
