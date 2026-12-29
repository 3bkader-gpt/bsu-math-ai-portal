import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ISSUE_CATEGORIES,
  clearActiveIssueContext,
  createClientReportId,
  extractIssueReportContext,
  getBasicDeviceSummary,
  setActiveIssueContext,
  submitIssueReport,
} from '@/lib/issue-report';

describe('issue-report context extraction, privacy, retry & secret isolation', () => {
  beforeEach(() => {
    clearActiveIssueContext();
  });

  it('exposes the exact 4 Arabic issue categories', () => {
    expect(ISSUE_CATEGORIES.map((c) => c.label)).toEqual([
      'الفيديو مش شغال',
      'خطأ في سؤال أو إجابة',
      'مشكلة في ملف PDF',
      'مشكلة تانية',
    ]);
  });

  it('extracts whitelisted IDs across representative routes and strips arbitrary/sensitive query params', () => {
    expect(extractIssueReportContext('/', '?token=secret123&email=test@bsu.edu')).toEqual({
      page_type: 'home',
    });

    expect(extractIssueReportContext('/subject', '?id=1&auth=xyz&password=123')).toEqual({
      page_type: 'subject',
      subject_id: 1,
    });

    expect(extractIssueReportContext('/finals/subject', '?id=5&utm_source=tg')).toEqual({
      page_type: 'finals',
      subject_id: 5,
    });

    expect(extractIssueReportContext('/lecture', '?id=124&tab=quiz&q=7&token=bad')).toEqual({
      page_type: 'quiz',
      lecture_id: 124,
      question_number: 7,
    });

    expect(extractIssueReportContext('/watch', '?id=746&session=secret')).toEqual({
      page_type: 'watch',
      asset_id: 746,
    });

    // Active snapshot enriches lecture/quiz context without relying on URL params
    setActiveIssueContext({ pageType: 'quiz', subjectId: 1, lectureId: 124, questionNumber: 12 });
    expect(extractIssueReportContext('/lecture', '?id=124')).toEqual({
      page_type: 'quiz',
      subject_id: 1,
      lecture_id: 124,
      question_number: 12,
    });
  });

  it('summarizes basic OS and browser without raw user-agent fingerprinting', () => {
    const androidChrome =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36';
    expect(getBasicDeviceSummary(androidChrome)).toBe('Android · Chrome');

    const iosSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1';
    expect(getBasicDeviceSummary(iosSafari)).toBe('iOS · Safari');
  });

  it('requires server delivered=true confirmation and supports duplicate-free retry with same client_report_id', async () => {
    const reportId = createClientReportId();
    const payload = {
      category: 'video_broken' as const,
      description: 'الفيديو بيقطع',
      page_type: 'lecture' as const,
      lecture_id: 128,
      client_report_id: reportId,
      website: '',
    };

    const failFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({ detail: 'تعذّر إرسال البلاغ مؤقتاً — تم الاحتفاظ بكلامك، جرّب الإرسال تاني.' }),
    });

    await expect(submitIssueReport(payload, failFetch as unknown as typeof fetch)).rejects.toThrow(
      'تم الاحتفاظ بكلامك'
    );

    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ delivered: true, duplicate: false, message: 'تم إرسال البلاغ بنجاح.' }),
    });

    const result = await submitIssueReport(payload, okFetch as unknown as typeof fetch);
    expect(result.delivered).toBe(true);
    const sentBody = JSON.parse(okFetch.mock.calls[0][1].body);
    expect(sentBody.client_report_id).toBe(reportId);
  });

  it('guarantees zero Telegram report bot secrets appear anywhere in frontend/src', () => {
    const srcRoot = path.resolve(__dirname, '..', '..');
    const walk = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name === '__tests__') continue;
          files.push(...walk(full));
        } else if (/\.(ts|tsx|js|jsx)$/.test(e.name)) {
          files.push(full);
        }
      }
      return files;
    };

    for (const file of walk(srcRoot)) {
      const content = fs.readFileSync(file, 'utf-8');
      expect(content).not.toContain('REPORT_TELEGRAM_BOT_TOKEN');
      expect(content).not.toContain('REPORT_TELEGRAM_CHAT_ID');
    }
  });
});
