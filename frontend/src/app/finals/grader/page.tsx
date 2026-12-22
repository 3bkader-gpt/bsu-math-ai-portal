'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ImagePlus,
  Loader2,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';
import { compressExamImage, rotateExamImage90, type CompressedImage } from '@/lib/imageCompress';
import FinalsHeader from '@/components/finals/FinalsHeader';
import examConfig from '@/data/microteaching-exam.json';

type GraderMode =
  | 'COMPLETE_EXAM'
  | 'Q1_THEORY'
  | 'Q2_SKILL'
  | 'Q2_OBSERVATION_CARD'
  | 'Q3_LESSON_PLAN'
  | 'EXTRA_THEORY';

interface SelectionOption {
  key: string;
  id: GraderMode;
  label: string;
  shortLabel: string;
  maxScore: string;
  defaultQuestion: string;
}

const FULL_EXAM_PROMPT = examConfig.questions
  .map((q) => `${q.label} (${q.maxScore} درجات): ${q.prompt}`)
  .join('\n');

const FULL_EXAM_OPTION: SelectionOption = {
  key: 'COMPLETE_EXAM',
  id: 'COMPLETE_EXAM',
  label: 'الامتحان كامل',
  shortLabel: 'الامتحان كامل',
  maxScore: `${examConfig.totalScore} درجة`,
  defaultQuestion: FULL_EXAM_PROMPT,
};

const PAPER_QUESTIONS: SelectionOption[] = examConfig.questions.map((q) => ({
  key: q.id,
  id: q.id as GraderMode,
  label: q.label,
  shortLabel: q.shortLabel,
  maxScore: `${q.maxScore} ${q.maxScore >= 11 ? 'درجة' : 'درجات'}`,
  defaultQuestion: q.prompt,
}));

const QUICK_VARIANTS: SelectionOption[] = examConfig.quickPracticeVariants.map((v, idx) => ({
  key: `VAR_${idx}`,
  id: v.id as GraderMode,
  label: v.label,
  shortLabel: v.label.replace(/^تدريب إضافي:\s*/, ''),
  maxScore: `${v.maxScore} درجات`,
  defaultQuestion: v.prompt,
}));

interface TrapDeduction {
  issue: string;
  deductionReason: string;
  severity: 'CRITICAL' | 'MODERATE' | 'TIP';
}

interface GradedQuestion {
  questionId: string;
  questionTitle: string;
  transcribedSummary: string;
  verbatimKeyValues?: string[];
  awardedScore: number;
  maxScore: number;
  strengths: string[];
  trapsAndDeductions: TrapDeduction[];
  modelFix: string;
}

interface ChecklistItem {
  trapName: string;
  passed: boolean;
  note: string;
}

interface GradingResult {
  overallStatus: 'COMPLETE_EXAM' | 'PARTIAL_SUBMISSION' | 'UNREADABLE_IMAGE';
  imageQualityNote: string;
  totalAwarded: number;
  totalPossible: number;
  percentage: number;
  verdict: string;
  questions: GradedQuestion[];
  lessonPlanTrapChecklist: ChecklistItem[];
  topAdviceBeforeExam: string[];
}

interface GraderStatus {
  enabled: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  maxImages: number;
  maxImageMb: number;
}

interface GradingMeta {
  model: string;
  modelUsed?: string;
  latencyMs: number;
  autoRotatedCount?: number;
  remainingToday: number;
  dailyLimit: number;
}

function getProgressStage(elapsedSec: number): { step: number; label: string } {
  if (elapsedSec < 3) {
    return { step: 1, label: 'تجهيز الصور وفحص وضبط الاتجاه تلقائياً...' };
  }
  if (elapsedSec < 10) {
    return { step: 2, label: 'قراءة الخط اليدوي والأرقام حرفياً...' };
  }
  if (elapsedSec < 22) {
    return { step: 3, label: 'مطابقة الإجابة مع معايير د. عبد الرحمن برعي وفحص الفخاخ...' };
  }
  return {
    step: 4,
    label: 'تدقيق نهائي وتنسيق النتيجة (قد يستغرق التصحيح العميق حتى 30–45 ثانية، لا تغلق الصفحة).',
  };
}

function formatKb(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function severityBadge(sev: TrapDeduction['severity']) {
  if (sev === 'CRITICAL') {
    return {
      label: 'فخ خصم',
      bg: 'rgba(239, 68, 68, 0.05)',
      bar: '#EF4444',
      color: '#EF4444',
    };
  }
  if (sev === 'MODERATE') {
    return {
      label: 'نقص',
      bg: 'rgba(245, 158, 11, 0.05)',
      bar: '#F59E0B',
      color: '#D97706',
    };
  }
  return {
    label: 'نصيحة (بدون خصم)',
    bg: 'rgba(59, 130, 246, 0.05)',
    bar: '#3B82F6',
    color: '#3B82F6',
  };
}

export default function ExamGraderPage() {
  const [selectedKey, setSelectedKey] = useState<string>('COMPLETE_EXAM');
  const [mode, setMode] = useState<GraderMode>('COMPLETE_EXAM');
  const [questionText, setQuestionText] = useState<string>(FULL_EXAM_PROMPT);
  const [images, setImages] = useState<CompressedImage[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [rotatingIdx, setRotatingIdx] = useState<number | null>(null);
  const [isGrading, setIsGrading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [status, setStatus] = useState<GraderStatus | null>(null);
  const [result, setResult] = useState<GradingResult | null>(null);
  const [meta, setMeta] = useState<GradingMeta | null>(null);
  const [openQuestionPrompt, setOpenQuestionPrompt] = useState(false);
  const [mobilePaperOpen, setMobilePaperOpen] = useState(false);
  const [showVariants, setShowVariants] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timedOutRef = useRef(false);

  useEffect(() => {
    if (!isGrading) return;
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isGrading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const selectedOption =
    [FULL_EXAM_OPTION, ...PAPER_QUESTIONS, ...QUICK_VARIANTS].find((m) => m.key === selectedKey) ??
    FULL_EXAM_OPTION;

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/exam/grader/status`, { cache: 'no-store' });
      if (res.ok) {
        const data: GraderStatus = await res.json();
        setStatus(data);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    return () => {
      images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectOption = (opt: SelectionOption) => {
    setSelectedKey(opt.key);
    setMode(opt.id);
    setQuestionText(opt.defaultQuestion);
    setErrorMsg(null);
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const maxAllowed = status?.maxImages ?? 5;
    const room = maxAllowed - images.length;
    if (room <= 0) {
      setErrorMsg(`الحد الأقصى ${maxAllowed} صور في المرة الواحدة.`);
      return;
    }

    const picked = Array.from(fileList).slice(0, room);
    setIsCompressing(true);
    try {
      const compressed: CompressedImage[] = [];
      for (const f of picked) {
        if (!f.type.startsWith('image/')) {
          setErrorMsg('اختر صور فقط (JPG / PNG / WebP).');
          continue;
        }
        const out = await compressExamImage(f, 2048, 0.9);
        if (out.compressedBytes > 4 * 1024 * 1024) {
          URL.revokeObjectURL(out.previewUrl);
          setErrorMsg('إحدى الصور أكبر من 4MB بعد الضغط. التقط صورة أقرب للورقة.');
          continue;
        }
        compressed.push(out);
      }
      if (compressed.length > 0) {
        setImages((prev) => [...prev, ...compressed]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر معالجة الصور.');
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const rotateImage = async (idx: number) => {
    if (rotatingIdx !== null || isGrading) return;
    const target = images[idx];
    if (!target) return;
    setRotatingIdx(idx);
    try {
      const rotated = await rotateExamImage90(target, 0.9);
      setImages((prev) =>
        prev.map((item, i) => {
          if (i !== idx) return item;
          URL.revokeObjectURL(item.previewUrl);
          return rotated;
        })
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تدوير الصورة.');
    } finally {
      setRotatingIdx(null);
    }
  };

  const handleCancelGrading = () => {
    timedOutRef.current = false;
    abortRef.current?.abort();
  };

  const handleGrade = async () => {
    if (isGrading) return;
    if (images.length === 0) {
      setErrorMsg('ارفع صورة واحدة على الأقل لإجابتك الأول.');
      setCanRetry(false);
      return;
    }
    if (status && !status.enabled) {
      setErrorMsg('المصحح غير مفعّل حالياً.');
      setCanRetry(false);
      return;
    }
    if (status && status.remainingToday <= 0) {
      setErrorMsg('استخدمت الحد اليومي المسموح. يتجدد العداد الساعة 12 منتصف الليل.');
      setCanRetry(false);
      return;
    }

    setErrorMsg(null);
    setCanRetry(false);
    setResult(null);
    setIsGrading(true);
    timedOutRef.current = false;

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      timedOutRef.current = true;
      controller.abort();
    }, 90_000);

    window.setTimeout(() => {
      progressRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);

    try {
      const formData = new FormData();
      formData.append('mode', mode);
      formData.append('question_text', questionText);
      formData.append('max_score', selectedOption.maxScore);
      for (const img of images) {
        formData.append('files', img.file, img.file.name);
      }

      const res = await fetch(`${API_BASE_URL}/api/exam/grader/grade`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setCanRetry(res.status >= 500);
        throw new Error(payload?.detail || 'حدث خطأ أثناء التصحيح. جرّب تاني بعد ثوانٍ.');
      }

      setResult(payload.grading);
      setMeta(payload.meta);
      if (payload.meta) {
        setStatus((prev) =>
          prev
            ? {
                ...prev,
                remainingToday: payload.meta.remainingToday,
                usedToday: prev.dailyLimit - payload.meta.remainingToday,
              }
            : prev
        );
      }

      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (timedOutRef.current) {
          setErrorMsg('انتهت مهلة التصحيح (90 ثانية) بسبب الضغط أو بطء الشبكة. جرّب إعادة المحاولة.');
          setCanRetry(true);
        } else {
          setErrorMsg('تم إلغاء عملية التصحيح.');
          setCanRetry(true);
        }
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'تعذر الاتصال بالسيرفر. تأكد من الإنترنت وجرّب إعادة المحاولة.'
        );
        setCanRetry(true);
      }
    } finally {
      window.clearTimeout(timeoutId);
      abortRef.current = null;
      setIsGrading(false);
    }
  };

  const handleReset = () => {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
    setResult(null);
    setMeta(null);
    setErrorMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remaining = status?.remainingToday;
  const dailyLimit = status?.dailyLimit ?? 5;

  const renderExamPaperBody = () => (
    <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
      {/* Full Exam Row */}
      <button
        type="button"
        onClick={() => handleSelectOption(FULL_EXAM_OPTION)}
        className="w-full text-right px-4 sm:px-5 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        style={{
          backgroundColor: selectedKey === 'COMPLETE_EXAM' ? 'var(--bg-surface-elevated)' : 'transparent',
          borderRight: selectedKey === 'COMPLETE_EXAM' ? '3px solid var(--accent)' : '3px solid transparent',
        }}
      >
        <div className="min-w-0">
          <div className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
            الامتحان كامل (نموذج أ)
          </div>
          <div className="text-xs font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
            اضغط هنا لتصحيح الورقة كلها دفعة واحدة، أو اضغط على سؤال محدد تحت
          </div>
        </div>
        <span className="text-xs font-semibold tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
          {examConfig.totalScore} درجة
        </span>
      </button>

      {/* Connected Question Rows (no nested card borders) */}
      {PAPER_QUESTIONS.map((q) => {
        const isActive = selectedKey === q.key;
        return (
          <button
            key={q.key}
            type="button"
            onClick={() => handleSelectOption(q)}
            className="w-full text-right px-4 sm:px-5 py-3.5 transition-colors cursor-pointer block"
            style={{
              backgroundColor: isActive ? 'var(--bg-surface-elevated)' : 'transparent',
              borderRight: isActive ? '3px solid var(--accent)' : '3px solid transparent',
              borderTopColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span
                className="text-sm font-extrabold leading-snug"
                style={{ color: isActive ? 'var(--accent)' : 'var(--text-primary)' }}
              >
                {q.label}
              </span>
              <span
                className="text-xs font-semibold tabular-nums shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                {q.maxScore}
              </span>
            </div>
            <p
              className="text-xs sm:text-[13px] font-medium leading-relaxed mt-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              {q.defaultQuestion}
            </p>
          </button>
        );
      })}

      {/* Quiet Footer Line for Excluded Skills */}
      <div
        className="px-4 sm:px-5 py-2.5 text-[12px] font-medium"
        style={{ color: 'var(--text-muted)', borderTopColor: 'var(--border-subtle)' }}
      >
        الملغي هذا الترم: {examConfig.excludedSkills.join(' · ')}.
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen flex flex-col overflow-x-clip"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      dir="rtl"
    >
      <FinalsHeader
        title="مصحح الامتحان"
        backHref="/subject?id=3"
        backLabel="رجوع"
        readinessLabel={remaining !== undefined ? `باقي لك ${remaining}/${dailyLimit} اليوم` : undefined}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6">
        {!result ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            {/* Desktop RIGHT (58%) / Mobile SECOND (closed accordion by default): Exam Paper */}
            <section className="order-2 lg:order-1 lg:col-span-7">
              <div
                className="rounded-[14px] border overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--card-shadow)',
                }}
              >
                {/* Mobile Accordion Toggle */}
                <button
                  type="button"
                  onClick={() => setMobilePaperOpen((prev) => !prev)}
                  className="lg:hidden w-full px-4 py-3 flex items-center justify-between gap-2 text-right cursor-pointer"
                >
                  <span className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    عرض ورقة الامتحان ({PAPER_QUESTIONS.length} أسئلة · {examConfig.totalScore} درجة)
                  </span>
                  {mobilePaperOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  )}
                </button>

                {/* Desktop Static Header */}
                <div
                  className="hidden lg:flex items-baseline justify-between gap-3 px-5 py-3.5 border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <h2 className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                      {examConfig.title}
                    </h2>
                    <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {examConfig.professor} · ساعتان · مقالي وعملي بالكامل
                    </p>
                  </div>
                  <span className="text-xs font-semibold tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                    {examConfig.totalScore} درجة
                  </span>
                </div>

                {/* Body: always visible on lg+, toggled on mobile */}
                <div className={`${mobilePaperOpen ? 'block border-t lg:border-t-0' : 'hidden lg:block'}`} style={{ borderColor: 'var(--border-subtle)' }}>
                  {renderExamPaperBody()}
                </div>
              </div>
            </section>

            {/* Desktop LEFT (42%, sticky) / Mobile FIRST (above the fold): Upload & Grade */}
            <section className="order-1 lg:order-2 lg:col-span-5 lg:sticky lg:top-20">
              <div
                className="rounded-[14px] border p-4 sm:p-5 space-y-4"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--card-shadow)',
                }}
              >
                {/* Selected Target Row */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                      المحدد للتصحيح
                    </span>
                    {remaining !== undefined && (
                      <span
                        className="sm:hidden text-[12px] font-bold tabular-nums"
                        style={{ color: remaining > 0 ? 'var(--text-muted)' : 'var(--status-urgent)' }}
                      >
                        باقي {remaining}/{dailyLimit} اليوم
                      </span>
                    )}
                  </div>

                  <div
                    className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                        {selectedOption.shortLabel}
                      </div>
                      <div className="text-[12px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {selectedOption.maxScore}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenQuestionPrompt((prev) => !prev)}
                      className="text-[12px] font-bold shrink-0 cursor-pointer"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {openQuestionPrompt ? 'إخفاء النص' : 'تعديل'}
                    </button>
                  </div>

                  {openQuestionPrompt && (
                    <textarea
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      rows={3}
                      className="w-full rounded-xl border p-2.5 text-xs font-medium leading-relaxed outline-none"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                      placeholder="اكتب نص السؤال لو بتتمرن على سؤال مختلف..."
                    />
                  )}

                  {/* Quick Practice Variants Toggle */}
                  <button
                    type="button"
                    onClick={() => setShowVariants((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold cursor-pointer pt-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>أو اختر تدريباً إضافياً ({QUICK_VARIANTS.length} نماذج)</span>
                    {showVariants ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {showVariants && (
                    <div className="max-h-52 overflow-y-auto rounded-xl border divide-y" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-inset)' }}>
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectOption(FULL_EXAM_OPTION);
                          setShowVariants(false);
                        }}
                        className="w-full text-right px-3 py-2 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer"
                        style={{ color: selectedKey === 'COMPLETE_EXAM' ? 'var(--accent)' : 'var(--text-primary)' }}
                      >
                        <span>الامتحان كامل (نموذج أ)</span>
                        <span className="text-[12px] font-medium" style={{ color: 'var(--text-muted)' }}>45 درجة</span>
                      </button>
                      {QUICK_VARIANTS.map((v) => (
                        <button
                          key={v.key}
                          type="button"
                          onClick={() => {
                            handleSelectOption(v);
                            setShowVariants(false);
                          }}
                          className="w-full text-right px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
                          style={{
                            color: selectedKey === v.key ? 'var(--accent)' : 'var(--text-primary)',
                            borderTopColor: 'var(--border-subtle)',
                          }}
                        >
                          <span className="truncate">{v.shortLabel}</span>
                          <span className="text-[12px] font-medium shrink-0" style={{ color: 'var(--text-muted)' }}>
                            {v.maxScore}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Image Upload */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                      صور الحل (1 إلى 5 صور واضحة)
                    </span>
                    <span className="text-[12px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {images.length}/5
                    </span>
                  </div>

                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isCompressing || images.length >= 5}
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex flex-col items-center justify-center gap-1.5 py-4 px-3 rounded-xl border border-dashed text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 hover:border-[var(--border-strong)]"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-inset)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Camera className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
                      <span>تصوير بالكاميرا</span>
                    </button>

                    <button
                      type="button"
                      disabled={isCompressing || images.length >= 5}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center gap-1.5 py-4 px-3 rounded-xl border border-dashed text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 hover:border-[var(--border-strong)]"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-inset)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <ImagePlus className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
                      <span>اختيار من الصور</span>
                    </button>
                  </div>

                  {isCompressing && (
                    <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري تجهيز الصورة...</span>
                    </div>
                  )}

                  {images.length > 0 && (
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {images.map((img, idx) => (
                        <div
                          key={img.previewUrl}
                          className="relative rounded-lg overflow-hidden border aspect-[3/4]"
                          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-inset)' }}
                        >
                          <img
                            src={img.previewUrl}
                            alt={`صفحة ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            aria-label="حذف الصورة"
                            className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={rotatingIdx !== null || isGrading}
                            onClick={() => rotateImage(idx)}
                            title="تدوير الصورة 90°"
                            aria-label="تدوير الصورة"
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <RotateCw className={`w-3 h-3 ${rotatingIdx === idx ? 'animate-spin' : ''}`} />
                          </button>
                          <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] font-semibold text-center py-0.5 tabular-nums">
                            {formatKb(img.compressedBytes)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {isGrading && (() => {
                  const stage = getProgressStage(elapsedSec);
                  return (
                    <div
                      ref={progressRef}
                      className="rounded-xl border p-3.5 space-y-2.5"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Loader2
                            className="w-4 h-4 animate-spin shrink-0"
                            style={{ color: 'var(--accent)' }}
                          />
                          <span className="text-xs font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                            جاري التصحيح العميق...
                          </span>
                        </div>
                        <span className="text-xs font-bold tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                          {elapsedSec} ثانية
                        </span>
                      </div>

                      <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)' }}>
                        <div
                          className="h-full rounded-full animate-pulse transition-all duration-700"
                          style={{
                            backgroundColor: 'var(--accent)',
                            width: `${Math.min(94, stage.step * 22 + Math.min(elapsedSec, 10))}%`,
                          }}
                        />
                      </div>

                      <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {stage.label}
                      </p>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleCancelGrading}
                          className="px-3 py-1 rounded-lg border text-[12px] font-bold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {errorMsg && (
                  <div
                    className="p-3 rounded-xl border text-xs font-semibold space-y-2"
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      borderColor: 'rgba(239, 68, 68, 0.3)',
                      color: '#EF4444',
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                    {canRetry && !isGrading && images.length > 0 && (
                      <button
                        type="button"
                        onClick={handleGrade}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-extrabold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'rgba(239, 68, 68, 0.35)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>إعادة المحاولة</span>
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isGrading || isCompressing || images.length === 0 || (status !== null && !status.enabled)}
                  onClick={handleGrade}
                  className={`w-full min-h-[46px] rounded-[8px] text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    images.length === 0 && !isGrading
                      ? 'border border-dashed cursor-not-allowed'
                      : 'cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed hover:opacity-90'
                  }`}
                  style={
                    images.length === 0 && !isGrading
                      ? {
                          backgroundColor: 'var(--bg-inset)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-muted)',
                        }
                      : {
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-fg)',
                        }
                  }
                >
                  {isGrading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري التصحيح ({elapsedSec}ث)...</span>
                    </>
                  ) : images.length === 0 ? (
                    <>
                      <ImagePlus className="w-4 h-4" />
                      <span>ارفع صورة الحل الأول</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCheck className="w-4 h-4" />
                      <span>صحّح ورقتي</span>
                    </>
                  )}
                </button>
                {images.length === 0 && !isGrading && !(status !== null && !status.enabled) && (
                  <p
                    className="text-xs font-medium text-center"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    ارفع صورة واحدة على الأقل عشان نبدأ التصحيح
                  </p>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Graded Result View — Calm Editorial Report Layout */
          <div ref={resultRef} className="max-w-3xl mx-auto space-y-5">
            {meta && (meta.autoRotatedCount ?? 0) > 0 && (
              <div
                className="text-xs font-medium px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 border-r-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderRightColor: 'var(--border-strong)',
                  color: 'var(--text-muted)',
                }}
              >
                <RotateCw className="w-3.5 h-3.5 shrink-0" />
                <span>تم ضبط اتجاه {meta.autoRotatedCount} صورة تلقائياً</span>
              </div>
            )}

            {/* Balanced Horizontal Summary Card */}
            <section
              className="rounded-[14px] border p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-6">
                {/* Right side (RTL start): Score Badge + Status & Verdict */}
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className="px-3.5 py-2.5 rounded-xl text-center shrink-0 border-r-2 min-w-[84px]"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderRightColor:
                        result.percentage >= 80
                          ? 'var(--status-done)'
                          : result.percentage >= 60
                          ? 'var(--status-warn)'
                          : 'var(--status-urgent)',
                    }}
                  >
                    <div
                      dir="ltr"
                      className="text-xl sm:text-2xl font-black tabular-nums leading-none"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {result.totalAwarded} / {result.totalPossible}
                    </div>
                    <div
                      className="text-[12px] font-bold tabular-nums mt-1"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {Math.round(result.percentage)}%
                    </div>
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {result.overallStatus === 'COMPLETE_EXAM'
                        ? 'امتحان كامل'
                        : result.overallStatus === 'PARTIAL_SUBMISSION'
                        ? 'تصحيح جزئي'
                        : 'الصورة غير واضحة'}
                    </div>
                    <h2
                      className="text-base sm:text-lg font-extrabold leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {result.verdict}
                    </h2>
                  </div>
                </div>

                {/* Left side (RTL end): Primary CTA */}
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 min-h-[42px] rounded-xl text-xs sm:text-sm font-extrabold transition-opacity hover:opacity-90 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>صحّح ورقة جديدة</span>
                </button>
              </div>

              {result.imageQualityNote?.trim() &&
                /(غير|ضعيف|مهزوز|مظلم|معتم|مائل|مقطوع|شطب|تعديل|تداخل|مشوش|صعب|تأكد|مفقود)/.test(
                  result.imageQualityNote
                ) && (
                <div
                  className="pr-3.5 pl-3 py-2.5 rounded-lg border-r-2 text-xs font-medium flex items-start gap-2 leading-relaxed"
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.05)',
                    borderRightColor: '#F59E0B',
                    color: '#D97706',
                  }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{result.imageQualityNote}</span>
                </div>
              )}
            </section>

            {/* 6-Trap Lesson Plan Checklist */}
            {result.lessonPlanTrapChecklist.length > 0 && (
              <section
                className="rounded-[14px] border overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div
                  className="px-5 py-3.5 border-b flex items-center gap-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                  <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    فحص فخاخ تحضير الدرس
                  </h3>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {result.lessonPlanTrapChecklist.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 px-5 py-3 text-xs"
                      style={{ borderTopColor: 'var(--border-subtle)' }}
                    >
                      {item.passed ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500/80" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500/85" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
                          {item.trapName}
                        </div>
                        {item.note && (
                          <div className="text-xs font-normal leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                            {item.note}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Per-Question Editorial Breakdown */}
            {result.questions.map((q, qIdx) => {
              const deductions = q.trapsAndDeductions.filter((t) => t.severity !== 'TIP');
              const tips = q.trapsAndDeductions.filter((t) => t.severity === 'TIP');
              const hasModelFix = Boolean(
                q.trapsAndDeductions.length > 0 &&
                  q.modelFix?.trim() &&
                  !/لا\s*تحتاج\s*(لأي\s*)?تعديل/.test(q.modelFix)
              );
              const hasCritical = deductions.some((d) => d.severity === 'CRITICAL');
              const deductionBarColor = hasCritical ? '#EF4444' : '#F59E0B';
              const deductionBgColor = hasCritical
                ? 'rgba(239, 68, 68, 0.05)'
                : 'rgba(245, 158, 11, 0.05)';
              const hasOcr = Boolean(
                q.transcribedSummary || (q.verbatimKeyValues && q.verbatimKeyValues.length > 0)
              );

              return (
                <section
                  key={`${q.questionId}-${qIdx}`}
                  className="rounded-[14px] border p-5 sm:p-6 space-y-5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {/* Question Header */}
                  <div
                    className="flex items-baseline justify-between gap-3 pb-3 border-b flex-wrap"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <h3 className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                      {q.questionTitle}
                    </h3>
                    <span
                      dir="ltr"
                      className="text-xs sm:text-sm font-extrabold tabular-nums shrink-0"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {q.awardedScore} / {q.maxScore}
                    </span>
                  </div>

                  {/* 1. Deductions merged directly with Model Fix */}
                  {deductions.length > 0 && (
                    <div
                      className="rounded-l-xl rounded-r-sm border-r-2 overflow-hidden"
                      style={{
                        backgroundColor: deductionBgColor,
                        borderRightColor: deductionBarColor,
                      }}
                    >
                      <div className="p-3.5 sm:p-4 space-y-3">
                        {deductions.map((t, i) => {
                          const b = severityBadge(t.severity);
                          return (
                            <div
                              key={i}
                              className={i > 0 ? 'pt-3 border-t space-y-1' : 'space-y-1'}
                              style={i > 0 ? { borderColor: 'var(--border-subtle)' } : undefined}
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className="text-[12px] font-bold px-1.5 py-0.5 rounded"
                                  style={{ backgroundColor: 'var(--bg-surface)', color: b.color }}
                                >
                                  {b.label}
                                </span>
                                <span
                                  className="text-xs sm:text-[13px] font-extrabold"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {t.issue}
                                </span>
                              </div>
                              <p
                                className="text-xs leading-relaxed font-normal"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {t.deductionReason}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {hasModelFix && (
                        <div
                          className="px-3.5 sm:px-4 py-3 border-t space-y-1"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}>
                            الصياغة النموذجية للجزء الناقص
                          </div>
                          <p
                            className="text-xs sm:text-[13px] font-semibold leading-relaxed whitespace-pre-line"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {q.modelFix}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2. Non-deduction Tips (TIP) */}
                  {tips.length > 0 && (
                    <div
                      className="rounded-l-xl rounded-r-sm border-r-2 overflow-hidden"
                      style={{
                        backgroundColor: 'rgba(59, 130, 246, 0.05)',
                        borderRightColor: '#3B82F6',
                      }}
                    >
                      <div className="p-3.5 sm:p-4 space-y-2.5">
                        {tips.map((t, i) => {
                          const b = severityBadge(t.severity);
                          return (
                            <div
                              key={i}
                              className={i > 0 ? 'pt-2.5 border-t space-y-1' : 'space-y-1'}
                              style={i > 0 ? { borderColor: 'var(--border-subtle)' } : undefined}
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className="text-[12px] font-bold px-1.5 py-0.5 rounded"
                                  style={{ backgroundColor: 'var(--bg-surface)', color: b.color }}
                                >
                                  {b.label}
                                </span>
                                <span
                                  className="text-xs sm:text-[13px] font-bold"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {t.issue}
                                </span>
                              </div>
                              <p
                                className="text-xs leading-relaxed font-normal"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {t.deductionReason}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {deductions.length === 0 && hasModelFix && (
                        <div
                          className="px-3.5 sm:px-4 py-3 border-t space-y-1"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}>
                            الصياغة النموذجية للجزء الناقص
                          </div>
                          <p
                            className="text-xs sm:text-[13px] font-semibold leading-relaxed whitespace-pre-line"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {q.modelFix}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. Strengths */}
                  {q.strengths.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                        ما أحسنت فيه
                      </h4>
                      <ul
                        className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed font-normal"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {q.strengths.map((s, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-1 text-emerald-500/75" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 4. Collapsible OCR Readout (closed by default) */}
                  {hasOcr && (
                    <details
                      className="group pt-3 border-t"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <summary
                        className="flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer list-none select-none py-1 [&::-webkit-details-marker]:hidden"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>عرض ما قرأه المصحح من ورقتك</span>
                        <ChevronDown className="w-4 h-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
                      </summary>
                      <div
                        className="mt-2.5 p-3.5 rounded-xl text-xs space-y-2.5"
                        style={{ backgroundColor: 'var(--bg-inset)' }}
                      >
                        {q.transcribedSummary && (
                          <p
                            className="font-normal leading-relaxed"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {q.transcribedSummary}
                          </p>
                        )}
                        {q.verbatimKeyValues && q.verbatimKeyValues.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {q.verbatimKeyValues.map((val, vIdx) => (
                              <span
                                key={vIdx}
                                className="text-[12px] font-medium px-2 py-0.5 rounded-md"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                {val}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </details>
                  )}
                </section>
              );
            })}

            {/* Calm Readable Exam Advice */}
            {result.topAdviceBeforeExam.length > 0 && (
              <section
                className="rounded-[14px] border p-5 sm:p-6 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                  أهم نصايح قبل دخول اللجنة
                </h3>
                <ul className="space-y-2.5 text-xs sm:text-[13px] font-normal leading-relaxed text-[var(--text-primary)]/90">
                  {result.topAdviceBeforeExam.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        className="font-bold tabular-nums shrink-0 mt-0.5 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {i + 1}.
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="pt-2 space-y-1.5 text-center">
              <Link
                href="/subject?id=3"
                className="inline-flex items-center gap-1.5 text-xs font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة لمادة تدريس مصغر</span>
              </Link>
              {meta && (
                <div className="text-[12px] font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  تم التصحيح خلال {(meta.latencyMs / 1000).toFixed(1)}s
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
