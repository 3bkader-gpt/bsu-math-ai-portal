import { describe, it, expect, vi, beforeEach } from 'vitest';
import { appEventBus } from '@/shared/events/bus';
import {
  trackExamDiagnosisImpression,
  trackExamDiagnosisClicked,
  trackExamDiagnosisStarted,
  trackExamDiagnosisCompleted,
  trackExamDiagnosisFailed,
} from '@/modules/telemetry';
import {
  classifyDiagnosisError,
  createDiagnosisAttemptId,
  createDiagnosisImpressionGuard,
  isDiagnosisCtaEligible,
  safeEmitDiagnosisEvent,
} from '@/lib/diagnosis-telemetry';

describe('exam weakness diagnosis telemetry (تحليل نقاط ضعفي)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('checks CTA eligibility strictly: completed exam with >= 1 wrong answer only', () => {
    // Incomplete exam
    expect(isDiagnosisCtaEligible({ totalQuestions: 35, answeredCount: 34, wrongCount: 5 })).toBe(false);
    // Perfect score (0 wrong)
    expect(isDiagnosisCtaEligible({ totalQuestions: 35, answeredCount: 35, wrongCount: 0 })).toBe(false);
    // Empty quiz
    expect(isDiagnosisCtaEligible({ totalQuestions: 0, answeredCount: 0, wrongCount: 0 })).toBe(false);
    // Eligible: all answered + >= 1 wrong
    expect(isDiagnosisCtaEligible({ totalQuestions: 35, answeredCount: 35, wrongCount: 3 })).toBe(true);
  });

  it('deduplicates impressions per (lectureId, attemptId) and allows fresh impression after reset', () => {
    const guard = createDiagnosisImpressionGuard();
    const attempt1 = createDiagnosisAttemptId();
    const attempt2 = createDiagnosisAttemptId();
    expect(attempt1).not.toBe(attempt2);

    expect(guard.shouldEmit(124, attempt1)).toBe(true);
    expect(guard.shouldEmit(124, attempt1)).toBe(false);
    expect(guard.hasEmitted(124, attempt1)).toBe(true);

    // New attempt after exam reset can emit once
    expect(guard.shouldEmit(124, attempt2)).toBe(true);
    expect(guard.shouldEmit(124, attempt2)).toBe(false);
  });

  it('emits distinct privacy-safe stages for impression, click, start, completed, and failed', () => {
    const received: Array<{ type: string; payload: Record<string, any> }> = [];
    const types = [
      'exam.diagnosis_impression',
      'exam.diagnosis_clicked',
      'exam.diagnosis_started',
      'exam.diagnosis_completed',
      'exam.diagnosis_failed',
    ] as const;

    const unsubs = types.map((t) =>
      appEventBus.on(t, (ev: any) => {
        received.push({ type: ev.type, payload: ev.payload });
      })
    );

    const attemptId = createDiagnosisAttemptId();
    trackExamDiagnosisImpression({
      lectureId: 124,
      subjectId: 1,
      attemptId,
      totalQuestions: 35,
      wrongCount: 6,
      isMinimalExam: true,
    });
    trackExamDiagnosisClicked({
      lectureId: 124,
      subjectId: 1,
      attemptId,
      totalQuestions: 35,
      wrongCount: 6,
      isRetry: false,
    });
    trackExamDiagnosisStarted({
      lectureId: 124,
      subjectId: 1,
      attemptId,
      wrongCount: 6,
    });
    trackExamDiagnosisCompleted({
      lectureId: 124,
      subjectId: 1,
      attemptId,
      durationMs: 6420.4,
      weakPointCount: 3,
      grounded: true,
      cached: false,
    });
    trackExamDiagnosisFailed({
      lectureId: 124,
      subjectId: 1,
      attemptId,
      durationMs: 1250.9,
      errorCategory: classifyDiagnosisError(429, false),
    });

    unsubs.forEach((u) => u());

    expect(received.map((r) => r.type)).toEqual([...types]);
    expect(received[3].payload).toMatchObject({
      lectureId: 124,
      subjectId: 1,
      attemptId,
      durationMs: 6420,
      weakPointCount: 3,
      grounded: true,
      cached: false,
    });
    expect(received[4].payload).toMatchObject({
      lectureId: 124,
      attemptId,
      durationMs: 1251,
      errorCategory: 'rate_limited',
    });

    // Privacy check: zero raw question/answer/prompt/analysis fields anywhere
    for (const item of received) {
      const keys = Object.keys(item.payload);
      expect(keys).not.toContain('question');
      expect(keys).not.toContain('selectedAnswer');
      expect(keys).not.toContain('correctAnswer');
      expect(keys).not.toContain('wrongQuestions');
      expect(keys).not.toContain('weakPoints');
      expect(keys).not.toContain('summary');
    }
  });

  it('classifies HTTP and network failures into bounded error categories', () => {
    expect(classifyDiagnosisError(null, true)).toBe('network');
    expect(classifyDiagnosisError(429, false)).toBe('rate_limited');
    expect(classifyDiagnosisError(502, false)).toBe('server_error');
    expect(classifyDiagnosisError(400, false)).toBe('client_error');
    expect(classifyDiagnosisError(undefined, false)).toBe('unknown');
  });

  it('keeps telemetry strictly non-blocking even if an emitter or subscriber throws', () => {
    expect(() => {
      safeEmitDiagnosisEvent(() => {
        throw new Error('simulated telemetry failure');
      });
    }).not.toThrow();
  });
});
