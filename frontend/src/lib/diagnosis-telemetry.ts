/**
 * Privacy-safe, non-blocking helpers for "تحليل نقاط ضعفي" (AI Exam Weakness Diagnosis)
 * analytics via the existing activity telemetry pipeline.
 *
 * Never collects raw questions, answers, prompts, generated analysis text,
 * credentials, or personal identifiers.
 */

export type DiagnosisErrorCategory =
  | 'network'
  | 'rate_limited'
  | 'server_error'
  | 'client_error'
  | 'invalid_response'
  | 'unknown';

/**
 * Generates an ephemeral, privacy-safe attempt correlation ID (random UUID / token).
 * Scoped to a single exam attempt and reset whenever the student restarts the exam.
 */
export function createDiagnosisAttemptId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {}
  return `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Maps HTTP / transport failures into bounded, non-sensitive error categories.
 */
export function classifyDiagnosisError(
  status?: number | null,
  isNetworkError = false
): DiagnosisErrorCategory {
  if (isNetworkError) return 'network';
  if (typeof status !== 'number' || !Number.isFinite(status)) return 'unknown';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server_error';
  if (status >= 400) return 'client_error';
  return 'invalid_response';
}

/**
 * Checks whether the student is eligible to see the diagnosis CTA:
 * exam completed (all questions answered) AND at least 1 wrong answer.
 */
export function isDiagnosisCtaEligible(params: {
  totalQuestions: number;
  answeredCount: number;
  wrongCount: number;
}): boolean {
  return (
    params.totalQuestions > 0 &&
    params.answeredCount >= params.totalQuestions &&
    params.wrongCount > 0
  );
}

/**
 * Deduplicates impression emissions per (lectureId, attemptId) so re-renders
 * or repeated scrolling past the results card only emit a single impression.
 */
export function createDiagnosisImpressionGuard() {
  const seen = new Set<string>();
  return {
    shouldEmit(lectureId: number, attemptId: string): boolean {
      const key = `${lectureId}:${attemptId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
    hasEmitted(lectureId: number, attemptId: string): boolean {
      return seen.has(`${lectureId}:${attemptId}`);
    },
    clear(): void {
      seen.clear();
    },
  };
}

/**
 * Non-blocking wrapper ensuring telemetry failures can never throw or disrupt
 * quiz scoring, UI state, or the diagnosis API request.
 */
export function safeEmitDiagnosisEvent(fn: () => void): void {
  try {
    fn();
  } catch {
    // Strictly non-blocking
  }
}
