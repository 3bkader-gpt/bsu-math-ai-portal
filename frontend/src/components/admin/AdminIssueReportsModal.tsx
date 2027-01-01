'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Flag,
  X,
  RefreshCw,
  Loader2,
  Send,
  AlertCircle,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import {
  AdminIssueReport,
  AdminIssueReportCounts,
  ISSUE_STATUS_LABELS,
  IssueReportStatus,
  fetchAdminIssueReports,
  updateAdminIssueReport,
} from '@/lib/issue-report';

interface AdminIssueReportsModalProps {
  open: boolean;
  onClose: () => void;
  token: string;
  onNewCountChange?: (count: number) => void;
}

const FILTER_OPTIONS: Array<{ id: IssueReportStatus | 'all'; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'new', label: 'جديد' },
  { id: 'reviewing', label: 'جاري المراجعة' },
  { id: 'resolved', label: 'تم الحل' },
  { id: 'dismissed', label: 'مغلق' },
];

const STATUS_BADGE_STYLE: Record<IssueReportStatus, string> = {
  new: 'bg-blue-500/15 text-blue-500 border-blue-500/30',
  reviewing: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  resolved: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
  dismissed: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
};

function formatDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function AdminIssueReportsModal({
  open,
  onClose,
  token,
  onNewCountChange,
}: AdminIssueReportsModalProps) {
  const [filter, setFilter] = useState<IssueReportStatus | 'all'>('all');
  const [reports, setReports] = useState<AdminIssueReport[]>([]);
  const [counts, setCounts] = useState<AdminIssueReportCounts>({
    total: 0,
    new: 0,
    reviewing: 0,
    resolved: 0,
    dismissed: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftReplies, setDraftReplies] = useState<Record<number, string>>({});
  const [draftStatuses, setDraftStatuses] = useState<Record<number, IssueReportStatus>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<number | null>(null);

  const loadReports = useCallback(
    async (statusFilter: IssueReportStatus | 'all') => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminIssueReports(token, statusFilter);
        setReports(res.reports);
        setCounts(res.counts);
        onNewCountChange?.(res.counts.new);
        setDraftReplies((prev) => {
          const next = { ...prev };
          for (const r of res.reports) {
            if (next[r.id] === undefined) next[r.id] = r.admin_reply || '';
          }
          return next;
        });
        setDraftStatuses((prev) => {
          const next = { ...prev };
          for (const r of res.reports) {
            if (next[r.id] === undefined) next[r.id] = r.status;
          }
          return next;
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذّر تحميل البلاغات.');
      } finally {
        setLoading(false);
      }
    },
    [token, onNewCountChange]
  );

  useEffect(() => {
    if (!open || !token) return;
    void loadReports(filter);
  }, [open, token, filter, loadReports]);

  const handleSave = async (report: AdminIssueReport) => {
    if (!token) return;
    setSavingId(report.id);
    setError(null);
    setSavedNoticeId(null);
    try {
      const nextStatus = draftStatuses[report.id] ?? report.status;
      const nextReply = (draftReplies[report.id] ?? '').trim();
      const updated = await updateAdminIssueReport(token, report.id, {
        status: nextStatus,
        admin_reply: nextReply,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setDraftReplies((prev) => ({ ...prev, [updated.id]: updated.admin_reply || '' }));
      setDraftStatuses((prev) => ({ ...prev, [updated.id]: updated.status }));
      setSavedNoticeId(updated.id);
      // Refresh counts cleanly
      void loadReports(filter);
      setTimeout(() => {
        setSavedNoticeId((cur) => (cur === updated.id ? null : cur));
      }, 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ التحديث.');
    } finally {
      setSavingId(null);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-500/15 text-rose-500 border border-rose-500/30 shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black leading-tight">
                إدارة بلاغات الطلاب
              </h2>
              <p className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                الإجمالي: {counts.total} · جديد: {counts.new} · جاري المراجعة: {counts.reviewing} · تم الحل: {counts.resolved}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadReports(filter)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-black cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">تحديث</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl border cursor-pointer hover:text-rose-500"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div
          className="flex items-center gap-2 px-4 sm:px-6 py-3 border-b overflow-x-auto"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const badgeCount = opt.id === 'all' ? counts.total : counts[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  active
                    ? 'bg-teal-500/15 border-teal-500/40 text-teal-500'
                    : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                }`}
                style={!active ? { color: 'var(--text-secondary)' } : undefined}
              >
                <span>{opt.label}</span>
                <span className="tabular-nums opacity-80">({badgeCount})</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && reports.length === 0 ? (
            <div className="py-12 text-center text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
              جاري تحميل البلاغات...
            </div>
          ) : reports.length === 0 ? (
            <div className="py-12 text-center space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
              <MessageSquare className="w-8 h-8 mx-auto opacity-40" />
              <p className="text-sm font-black">لا توجد بلاغات في هذا التصنيف حالياً</p>
            </div>
          ) : (
            reports.map((report) => (
              <div
                key={report.id}
                className="p-4 rounded-2xl border space-y-3"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span dir="ltr" className="font-mono text-xs font-black px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/5">
                      {report.report_code}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${STATUS_BADGE_STYLE[report.status]}`}>
                      {report.status_label}
                    </span>
                    <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                      {report.category_label}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                    {formatDate(report.created_at)}
                  </span>
                </div>

                {/* Context chips */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                  <span className="px-2 py-0.5 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                    {report.page_type_label}
                  </span>
                  {report.subject_id && (
                    <span className="px-2 py-0.5 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                      المادة #{report.subject_id}
                    </span>
                  )}
                  {report.lecture_id && (
                    <span className="px-2 py-0.5 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                      المحاضرة #{report.lecture_id}
                    </span>
                  )}
                  {report.question_number && (
                    <span className="px-2 py-0.5 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                      سؤال #{report.question_number}
                    </span>
                  )}
                  {report.device_summary && (
                    <span className="px-2 py-0.5 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                      {report.device_summary}
                    </span>
                  )}
                  {report.contact && (
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
                      تواصل: {report.contact}
                    </span>
                  )}
                </div>

                {/* Student text */}
                {report.description ? (
                  <p
                    className="text-sm leading-relaxed whitespace-pre-wrap p-3 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {report.description}
                  </p>
                ) : (
                  <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                    (بدون وصف إضافي)
                  </p>
                )}

                {/* Admin reply + status editor */}
                <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-2 items-end pt-1">
                  <div className="space-y-1">
                    <label className="text-[11px] font-black" style={{ color: 'var(--text-secondary)' }}>
                      الحالة
                    </label>
                    <select
                      value={draftStatuses[report.id] ?? report.status}
                      onChange={(e) =>
                        setDraftStatuses((prev) => ({
                          ...prev,
                          [report.id]: e.target.value as IssueReportStatus,
                        }))
                      }
                      className="w-full h-10 rounded-xl border px-2.5 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {(Object.keys(ISSUE_STATUS_LABELS) as IssueReportStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {ISSUE_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-black" style={{ color: 'var(--text-secondary)' }}>
                      رد الإدارة (يظهر للطالب في «بلاغاتي»)
                    </label>
                    <input
                      type="text"
                      value={draftReplies[report.id] ?? ''}
                      onChange={(e) =>
                        setDraftReplies((prev) => ({
                          ...prev,
                          [report.id]: e.target.value,
                        }))
                      }
                      placeholder="اكتب رد مختصر يظهر للطالب..."
                      className="w-full h-10 rounded-xl border px-3 text-xs sm:text-sm"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSave(report)}
                    disabled={savingId === report.id}
                    className="h-10 px-4 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: '#ffffff',
                    }}
                  >
                    {savingId === report.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : savedNoticeId === report.id ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{savedNoticeId === report.id ? 'تم الحفظ' : 'حفظ'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
