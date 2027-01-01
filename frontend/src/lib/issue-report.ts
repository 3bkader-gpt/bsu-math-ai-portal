/**
 * Student Issue Report client utilities & whitelisted context extraction.
 *
 * Privacy & security invariants:
 * - Only whitelisted route types and positive numeric IDs are collected.
 * - Never reads or transmits passwords, auth tokens, student names/emails,
 *   arbitrary URL query parameters, or screenshots.
 * - Never references or contains any Telegram bot token.
 */

import { getApiUrl } from '@/lib/api';

export type IssueReportCategory = 'video_broken' | 'quiz_error' | 'pdf_issue' | 'other';
export type IssueReportStatus = 'new' | 'reviewing' | 'resolved' | 'dismissed';

export const ISSUE_STATUS_LABELS: Record<IssueReportStatus, string> = {
  new: 'جديد',
  reviewing: 'جاري المراجعة',
  resolved: 'تم الحل',
  dismissed: 'مغلق',
};

export const MAX_ISSUE_CONTACT_CHARS = 120;
const SAVED_REPORTS_STORAGE_KEY = 'bsu_my_issue_reports_v2';
const MAX_SAVED_REPORTS = 20;

export type IssueReportPageType =
  | 'home'
  | 'subject'
  | 'lecture'
  | 'quiz'
  | 'finals'
  | 'watch'
  | 'books'
  | 'labs'
  | 'other';

export interface IssueCategoryOption {
  id: IssueReportCategory;
  label: string;
  placeholder: string;
}

export const ISSUE_CATEGORIES: readonly IssueCategoryOption[] = [
  {
    id: 'video_broken',
    label: 'الفيديو مش شغال',
    placeholder: 'مثال: الفيديو بيقف عند الدقيقة 5 أو مفيش صوت (اختياري)...',
  },
  {
    id: 'quiz_error',
    label: 'خطأ في سؤال أو إجابة',
    placeholder: 'مثال: رقم السؤال وإيه الغلط اللي لاحظته (اختياري)...',
  },
  {
    id: 'pdf_issue',
    label: 'مشكلة في ملف PDF',
    placeholder: 'مثال: الملف مش بيتحمل أو العنوان مختلف (اختياري)...',
  },
  {
    id: 'other',
    label: 'مشكلة تانية',
    placeholder: 'اكتب وصف مختصر للمشكلة (اختياري)...',
  },
] as const;

export const MAX_ISSUE_DESCRIPTION_CHARS = 500;

export interface ActiveIssueContext {
  pageType?: IssueReportPageType;
  subjectId?: number;
  lectureId?: number;
  questionNumber?: number;
  assetId?: number;
}

export interface IssueReportContext {
  page_type: IssueReportPageType;
  subject_id?: number;
  lecture_id?: number;
  question_number?: number;
  asset_id?: number;
}

export interface IssueReportSubmission {
  category: IssueReportCategory;
  description: string;
  contact?: string;
  page_type: IssueReportPageType;
  subject_id?: number;
  lecture_id?: number;
  question_number?: number;
  asset_id?: number;
  device_summary?: string;
  app_revision?: string;
  client_report_id: string;
  website?: string;
}

export interface IssueReportResult {
  delivered: boolean;
  duplicate?: boolean;
  message: string;
  report_code?: string | null;
  claim_token?: string | null;
}

export interface SavedIssueReportRef {
  report_code: string;
  claim_token: string;
  created_at: string;
}

export interface TrackedIssueReport {
  report_code: string;
  category: IssueReportCategory;
  category_label: string;
  description: string;
  subject_id: number | null;
  lecture_id: number | null;
  status: IssueReportStatus;
  status_label: string;
  admin_reply: string;
  has_contact: boolean;
  created_at: string | null;
  replied_at: string | null;
  updated_at: string | null;
}

export interface AdminIssueReport {
  id: number;
  report_code: string;
  category: IssueReportCategory;
  category_label: string;
  description: string;
  contact: string;
  page_type: IssueReportPageType;
  page_type_label: string;
  subject_id: number | null;
  lecture_id: number | null;
  question_number: number | null;
  asset_id: number | null;
  device_summary: string;
  app_revision: string;
  status: IssueReportStatus;
  status_label: string;
  admin_reply: string;
  created_at: string | null;
  replied_at: string | null;
  updated_at: string | null;
}

export interface AdminIssueReportCounts {
  total: number;
  new: number;
  reviewing: number;
  resolved: number;
  dismissed: number;
}

let activeContextSnapshot: ActiveIssueContext = {};

export function setActiveIssueContext(ctx: ActiveIssueContext): void {
  activeContextSnapshot = { ...activeContextSnapshot, ...ctx };
}

export function clearActiveIssueContext(keys?: Array<keyof ActiveIssueContext>): void {
  if (!keys) {
    activeContextSnapshot = {};
    return;
  }
  const next = { ...activeContextSnapshot };
  for (const k of keys) {
    delete next[k];
  }
  activeContextSnapshot = next;
}

export function getActiveIssueContext(): ActiveIssueContext {
  return { ...activeContextSnapshot };
}

function parsePositiveInt(raw: string | null | undefined, max: number): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) return undefined;
  return n;
}

/**
 * Extracts strictly whitelisted page type and numeric IDs from pathname + search + active context.
 * Arbitrary query parameters (tokens, emails, redirects, etc.) are completely ignored.
 */
export function extractIssueReportContext(
  pathname: string,
  search: string,
  snapshot: ActiveIssueContext = activeContextSnapshot
): IssueReportContext {
  const cleanPath = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  let page_type: IssueReportPageType = 'other';
  let subject_id: number | undefined = snapshot.subjectId;
  let lecture_id: number | undefined = snapshot.lectureId;
  let question_number: number | undefined = snapshot.questionNumber;
  let asset_id: number | undefined = snapshot.assetId;

  const idParam = parsePositiveInt(params.get('id'), 10000000);
  const qParam = parsePositiveInt(params.get('q'), 5000);
  const tabParam = (params.get('tab') || '').trim().toLowerCase();

  if (cleanPath === '/') {
    page_type = 'home';
    subject_id = undefined;
    lecture_id = undefined;
    question_number = undefined;
    asset_id = undefined;
  } else if (cleanPath === '/subject' || cleanPath === '/finals/subject') {
    page_type = cleanPath === '/finals/subject' ? 'finals' : 'subject';
    subject_id = idParam ?? subject_id;
    lecture_id = undefined;
    question_number = undefined;
    asset_id = undefined;
  } else if (cleanPath === '/lecture') {
    page_type =
      snapshot.pageType === 'quiz' || tabParam === 'quiz' ? 'quiz' : 'lecture';
    lecture_id = idParam ?? lecture_id;
    question_number = question_number ?? qParam;
  } else if (cleanPath === '/watch') {
    page_type = 'watch';
    asset_id = idParam ?? asset_id;
  } else if (cleanPath.startsWith('/finals')) {
    page_type = 'finals';
    subject_id = parsePositiveInt(params.get('subject'), 100000) ?? subject_id;
  } else if (cleanPath.startsWith('/books')) {
    page_type = 'books';
  } else if (cleanPath.startsWith('/labs')) {
    page_type = 'labs';
  }

  const out: IssueReportContext = { page_type };
  if (subject_id) out.subject_id = subject_id;
  if (lecture_id) out.lecture_id = lecture_id;
  if (question_number) out.question_number = question_number;
  if (asset_id) out.asset_id = asset_id;
  return out;
}

export function getBasicDeviceSummary(ua?: string): string {
  const agent = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (!agent) return '';

  let os = 'Desktop';
  if (/Android/i.test(agent)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(agent)) os = 'iOS';
  else if (/Windows/i.test(agent)) os = 'Windows';
  else if (/Mac OS X/i.test(agent)) os = 'macOS';
  else if (/Linux/i.test(agent)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(agent)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(agent)) browser = 'Opera';
  else if (/Chrome\//i.test(agent) && !/Chromium/i.test(agent)) browser = 'Chrome';
  else if (/Firefox\//i.test(agent)) browser = 'Firefox';
  else if (/Safari\//i.test(agent) && !/Chrome\//i.test(agent)) browser = 'Safari';

  return `${os} · ${browser}`.slice(0, 80);
}

export function createClientReportId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function submitIssueReport(
  payload: IssueReportSubmission,
  fetchImpl: typeof fetch = fetch
): Promise<IssueReportResult> {
  const url = getApiUrl('/api/reports/issue');
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('تعذّر الاتصال بالسيرفر — تم الاحتفاظ بكلامك، جرّب الإرسال تاني.');
  }

  let data: {
    delivered?: boolean;
    duplicate?: boolean;
    message?: string;
    detail?: string;
    report_code?: string | null;
    claim_token?: string | null;
  } = {};
  try {
    data = await res.json();
  } catch {
    // Non-JSON error response
  }

  if (!res.ok || data.delivered !== true) {
    const serverMsg =
      typeof data.detail === 'string' && data.detail.trim()
        ? data.detail.trim()
        : typeof data.message === 'string' && data.message.trim()
        ? data.message.trim()
        : 'تعذّر إرسال البلاغ مؤقتاً — تم الاحتفاظ بكلامك، جرّب الإرسال تاني.';
    throw new Error(serverMsg);
  }

  return {
    delivered: true,
    duplicate: Boolean(data.duplicate),
    message: data.message || 'تم إرسال البلاغ',
    report_code: data.report_code ?? null,
    claim_token: data.claim_token ?? null,
  };
}

export function loadSavedIssueReports(): SavedIssueReportRef[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedIssueReportRef =>
          Boolean(
            item &&
              typeof item.report_code === 'string' &&
              typeof item.claim_token === 'string' &&
              item.report_code.trim() &&
              item.claim_token.trim()
          )
      )
      .slice(0, MAX_SAVED_REPORTS);
  } catch {
    return [];
  }
}

export function saveIssueReportRef(ref: SavedIssueReportRef): SavedIssueReportRef[] {
  if (typeof window === 'undefined') return [ref];
  const existing = loadSavedIssueReports().filter(
    (item) => item.report_code !== ref.report_code
  );
  const next = [ref, ...existing].slice(0, MAX_SAVED_REPORTS);
  try {
    window.localStorage.setItem(SAVED_REPORTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export async function trackIssueReports(
  refs: SavedIssueReportRef[],
  fetchImpl: typeof fetch = fetch
): Promise<TrackedIssueReport[]> {
  if (!refs.length) return [];
  const url = getApiUrl('/api/reports/track');
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: refs.slice(0, MAX_SAVED_REPORTS).map((r) => ({
        report_code: r.report_code,
        claim_token: r.claim_token,
      })),
    }),
  });
  if (!res.ok) {
    throw new Error('تعذّر تحميل حالة البلاغات حالياً.');
  }
  const data = (await res.json().catch(() => ({}))) as { reports?: TrackedIssueReport[] };
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function fetchAdminIssueReports(
  token: string,
  statusFilter: IssueReportStatus | 'all' = 'all',
  fetchImpl: typeof fetch = fetch
): Promise<{ reports: AdminIssueReport[]; counts: AdminIssueReportCounts }> {
  const qs = statusFilter && statusFilter !== 'all' ? `?status=${encodeURIComponent(statusFilter)}` : '';
  const url = getApiUrl(`/api/reports/admin${qs}`);
  const res = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || 'تعذّر تحميل البلاغات.');
  }
  const data = (await res.json()) as {
    reports?: AdminIssueReport[];
    counts?: AdminIssueReportCounts;
  };
  return {
    reports: Array.isArray(data.reports) ? data.reports : [],
    counts: data.counts ?? { total: 0, new: 0, reviewing: 0, resolved: 0, dismissed: 0 },
  };
}

export async function updateAdminIssueReport(
  token: string,
  reportId: number,
  patch: { status?: IssueReportStatus; admin_reply?: string },
  fetchImpl: typeof fetch = fetch
): Promise<AdminIssueReport> {
  const url = getApiUrl(`/api/reports/admin/${reportId}`);
  const res = await fetchImpl(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || 'تعذّر حفظ التحديث.');
  }
  const data = (await res.json()) as { report: AdminIssueReport };
  return data.report;
}
