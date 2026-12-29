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

  let data: { delivered?: boolean; duplicate?: boolean; message?: string; detail?: string } = {};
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
  };
}
