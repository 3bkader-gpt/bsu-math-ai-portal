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
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';
import { compressExamImage, type CompressedImage } from '@/lib/imageCompress';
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

const MODE_OPTIONS: SelectionOption[] = [
  {
    key: 'COMPLETE_EXAM',
    id: 'COMPLETE_EXAM',
    label: `${examConfig.title} (${examConfig.totalScore} درجة)`,
    shortLabel: `امتحان كامل (${examConfig.totalScore})`,
    maxScore: `${examConfig.totalScore} درجة`,
    defaultQuestion: FULL_EXAM_PROMPT,
  },
  ...examConfig.questions.map((q) => ({
    key: q.id,
    id: q.id as GraderMode,
    label: q.label,
    shortLabel: q.shortLabel,
    maxScore: `${q.maxScore} درجات`,
    defaultQuestion: q.prompt,
  })),
];

const QUICK_VARIANTS: SelectionOption[] = examConfig.quickPracticeVariants.map((v, idx) => ({
  key: `VAR_${idx}`,
  id: v.id as GraderMode,
  label: v.label,
  shortLabel: v.label,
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
  latencyMs: number;
  remainingToday: number;
  dailyLimit: number;
}

function formatKb(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function severityBadge(sev: TrapDeduction['severity']) {
  if (sev === 'CRITICAL') {
    return {
      label: 'فخ خصم',
      bg: 'rgba(239, 68, 68, 0.12)',
      border: 'rgba(239, 68, 68, 0.35)',
      color: '#EF4444',
    };
  }
  if (sev === 'MODERATE') {
    return {
      label: 'نقص',
      bg: 'rgba(245, 158, 11, 0.12)',
      border: 'rgba(245, 158, 11, 0.35)',
      color: '#D97706',
    };
  }
  return {
    label: 'نصيحة',
    bg: 'rgba(59, 130, 246, 0.12)',
    border: 'rgba(59, 130, 246, 0.35)',
    color: '#2563EB',
  };
}

export default function ExamGraderPage() {
  const [selectedKey, setSelectedKey] = useState<string>('COMPLETE_EXAM');
  const [mode, setMode] = useState<GraderMode>('COMPLETE_EXAM');
  const [questionText, setQuestionText] = useState<string>(MODE_OPTIONS[0].defaultQuestion);
  const [images, setImages] = useState<CompressedImage[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<GraderStatus | null>(null);
  const [result, setResult] = useState<GradingResult | null>(null);
  const [meta, setMeta] = useState<GradingMeta | null>(null);
  const [openQuestionPrompt, setOpenQuestionPrompt] = useState(false);
  const [showExamPaper, setShowExamPaper] = useState(true);
  const [showVariants, setShowVariants] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const selectedMode =
    [...MODE_OPTIONS, ...QUICK_VARIANTS].find((m) => m.key === selectedKey) ?? MODE_OPTIONS[0];

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/exam/grader/status`, { cache: 'no-store' });
      if (res.ok) {
        const data: GraderStatus = await res.json();
        setStatus(data);
      }
    } catch {
      // Non-fatal; allow user to see page cleanly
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
        // High resolution (1600px / 0.85) preserves Arabic cursive & 10-row tables
        const out = await compressExamImage(f, 1600, 0.85);
        if (out.compressedBytes > 4 * 1024 * 1024) {
          URL.revokeObjectURL(out.previewUrl);
          setErrorMsg('إحدى الصور ما زالت أكبر من 4MB بعد الضغط. التقط صورة أقرب للورقة.');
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

  const handleGrade = async () => {
    if (images.length === 0) {
      setErrorMsg('ارفع صورة واحدة على الأقل لإجابتك الأول.');
      return;
    }
    if (status && !status.enabled) {
      setErrorMsg('المصحح الذكي غير مفعّل حالياً على السيرفر.');
      return;
    }
    if (status && status.remainingToday <= 0) {
      setErrorMsg('استخدمت الحد اليومي المسموح. يتجدد العداد الساعة 12 منتصف الليل بتوقيت القاهرة.');
      return;
    }

    setErrorMsg(null);
    setResult(null);
    setIsGrading(true);

    try {
      const formData = new FormData();
      formData.append('mode', mode);
      formData.append('question_text', questionText);
      formData.append('max_score', selectedMode.maxScore);
      for (const img of images) {
        formData.append('files', img.file, img.file.name);
      }

      const res = await fetch(`${API_BASE_URL}/api/exam/grader/grade`, {
        method: 'POST',
        body: formData,
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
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
      setErrorMsg(err instanceof Error ? err.message : 'تعذر الاتصال بالسيرفر.');
    } finally {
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

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      dir="rtl"
    >
      <FinalsHeader
        title="مصحح امتحان تدريس مصغر (١)"
        backHref="/finals/subject?id=3&mode=full"
        backLabel="تدريس مصغر"
      />

      <main className="flex-1 w-full max-w-2xl mx-auto px-3.5 sm:px-5 py-4 sm:py-6 space-y-4">
        {/* Compact Intro Strip */}
        <section
          className="rounded-2xl border p-3.5 sm:p-4 space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="flex items-start justify-between gap-2.5 flex-wrap">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <h1 className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                  صوّر ورقة حلك وخُد التصحيح فوراً
                </h1>
              </div>
              <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                بيصحّح على معايير أ.د/ عبد الرحمن برعي (مقياس 3 · تمكن 80% · فخاخ تحضير الدرس الـ 6).
              </p>
            </div>

            {remaining !== undefined && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold tabular-nums shrink-0"
                style={{
                  backgroundColor: remaining > 0 ? 'var(--accent-soft)' : 'var(--status-urgent-bg)',
                  borderColor: remaining > 0 ? 'var(--accent)' : 'var(--status-urgent)',
                  color: remaining > 0 ? 'var(--accent)' : 'var(--status-urgent)',
                }}
              >
                باقي لك {remaining}/{dailyLimit} اليوم
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1.5 text-[11px] font-semibold pt-1 border-t"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--status-done)' }} />
            <span>صورك تُعالَج في الذاكرة فقط ولا تُحفظ على السيرفر</span>
          </div>
        </section>

        {/* Mock Exam Paper (Model A — 45 Marks, Collapsible) */}
        {!result && (
          <section
            className="rounded-2xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <button
              type="button"
              onClick={() => setShowExamPaper((prev) => !prev)}
              className="w-full px-3.5 py-3 sm:px-5 flex items-center justify-between gap-2 text-right cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                    {examConfig.title}
                  </div>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {examConfig.professor} · ساعتان · {examConfig.totalScore} درجة (مقالي وعملي بالكامل)
                  </div>
                </div>
              </div>
              {showExamPaper ? (
                <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              )}
            </button>

            {showExamPaper && (
              <div
                className="px-3.5 pb-3.5 sm:px-5 sm:pb-4 pt-2 border-t space-y-2.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {examConfig.questions.map((q) => {
                  const isPicked = selectedKey === q.id;
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border p-2.5 sm:p-3 space-y-1 transition-colors"
                      style={{
                        backgroundColor: isPicked ? 'var(--accent-soft)' : 'var(--bg-inset)',
                        borderColor: isPicked ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-extrabold" style={{ color: 'var(--text-primary)' }}>
                          {q.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="text-[11px] font-black tabular-nums px-1.5 py-0.5 rounded"
                            style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent)' }}
                          >
                            {q.maxScore} درجات
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectOption({
                                key: q.id,
                                id: q.id as GraderMode,
                                label: q.label,
                                shortLabel: q.shortLabel,
                                maxScore: `${q.maxScore} درجات`,
                                defaultQuestion: q.prompt,
                              })
                            }
                            className="text-[10px] font-extrabold px-2 py-0.5 rounded cursor-pointer border"
                            style={{
                              backgroundColor: isPicked ? 'var(--accent)' : 'var(--bg-surface)',
                              borderColor: isPicked ? 'var(--accent)' : 'var(--border-subtle)',
                              color: isPicked ? 'var(--accent-fg)' : 'var(--text-secondary)',
                            }}
                          >
                            {isPicked ? 'مُختار ✓' : 'اختَر للتصحيح'}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {q.prompt}
                      </p>
                    </div>
                  );
                })}

                <div
                  className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg"
                  style={{ backgroundColor: 'rgba(245, 158, 11, 0.08)', color: '#B45309' }}
                >
                  ملغي هذا الترم (لا تضيّع وقتك فيه): {examConfig.excludedSkills.join(' · ')}.
                </div>
              </div>
            )}
          </section>
        )}

        {/* Upload & Options Card */}
        {!result && (
          <section
            className="rounded-2xl border p-3.5 sm:p-5 space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {/* Mode Selector */}
            <div className="space-y-2">
              <label className="text-xs font-extrabold block" style={{ color: 'var(--text-secondary)' }}>
                1) إيه اللي هترفع صورته؟
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MODE_OPTIONS.map((opt) => {
                  const active = opt.key === selectedKey;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSelectOption(opt)}
                      className="px-3 min-h-[36px] rounded-xl border text-xs font-bold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-inset)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                      }}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Extra Practice Variants (remaining skills & cards) */}
              <button
                type="button"
                onClick={() => setShowVariants((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-bold pt-0.5 cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <span>تدريبات إضافية على باقي المهارات ({QUICK_VARIANTS.length} نماذج)</span>
                {showVariants ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {showVariants && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                  {QUICK_VARIANTS.map((v) => {
                    const active = selectedKey === v.key;
                    return (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => {
                          handleSelectOption(v);
                          setShowVariants(false);
                        }}
                        className="text-right px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-inset)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span className="truncate">{v.label.replace(/^تدريب إضافي:\s*/, '')}</span>
                        <span className="text-[10px] font-extrabold shrink-0" style={{ color: 'var(--accent)' }}>
                          {v.maxScore}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Optional Editable Exam Question Prompt */}
            <div
              className="rounded-xl border p-3 space-y-1.5"
              style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setOpenQuestionPrompt((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 text-right text-xs font-bold cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                <span>
                  {selectedMode.label} ({selectedMode.maxScore})
                </span>
                <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--accent)' }}>
                  {openQuestionPrompt ? 'إخفاء النص' : 'تعديل نص السؤال'}
                </span>
              </button>
              {openQuestionPrompt ? (
                <textarea
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  rows={4}
                  className="w-full rounded-lg border p-2 text-xs font-medium leading-relaxed outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  placeholder="اكتب نص السؤال لو بتتمرن على سؤال محدد..."
                />
              ) : (
                <p className="text-[11px] font-medium line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                  {questionText}
                </p>
              )}
            </div>

            {/* Image Upload Buttons */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold" style={{ color: 'var(--text-secondary)' }}>
                  2) صوّر إجابتك (من 1 إلى 5 صور واضحة)
                </label>
                <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {images.length}/5
                </span>
              </div>

              {/* Hidden Inputs */}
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
                  className="flex flex-col items-center justify-center gap-1.5 py-4 px-3 rounded-2xl border-2 border-dashed text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  <Camera className="w-5 h-5" />
                  <span>تصوير بالكاميرا</span>
                </button>

                <button
                  type="button"
                  disabled={isCompressing || images.length >= 5}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-1.5 py-4 px-3 rounded-2xl border-2 border-dashed text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-50"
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

              <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                نصيحة للدقة: صوّر في إضاءة كويسة والورقة مستقيمة جوه الكادر (تُضغط تلقائياً بدقة 1600px لوضوح الخط العربي).
              </p>

              {isCompressing && (
                <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تجهيز الصورة بدقة واضحة...</span>
                </div>
              )}

              {/* Previews */}
              {images.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
                  {images.map((img, idx) => (
                    <div
                      key={img.previewUrl}
                      className="relative rounded-xl overflow-hidden border aspect-[3/4]"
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
                        className="absolute top-1 left-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] font-bold text-center py-0.5 tabular-nums">
                        {formatKb(img.compressedBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                className="p-3 rounded-xl border text-xs font-bold flex items-start gap-2"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  borderColor: 'rgba(239, 68, 68, 0.3)',
                  color: '#DC2626',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isGrading || isCompressing || images.length === 0 || (status !== null && !status.enabled)}
              onClick={handleGrade}
              className="w-full min-h-[48px] rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              {isGrading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري قراءة الخط وتصحيح الورقة...</span>
                </>
              ) : (
                <>
                  <ClipboardCheck className="w-4 h-4" />
                  <span>صحّح إجابتي دلوقتي</span>
                </>
              )}
            </button>
          </section>
        )}

        {/* Graded Result View */}
        {result && (
          <div ref={resultRef} className="space-y-3.5">
            {/* Summary Score Card */}
            <section
              className="rounded-2xl border p-4 sm:p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="space-y-0.5">
                  <span
                    className="inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-md mb-1"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {result.overallStatus === 'COMPLETE_EXAM'
                      ? 'امتحان كامل'
                      : result.overallStatus === 'PARTIAL_SUBMISSION'
                      ? 'تصحيح جزئي'
                      : 'الصورة غير واضحة'}
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {result.verdict}
                  </h2>
                </div>

                <div
                  className="px-4 py-2 rounded-2xl border text-center shrink-0"
                  style={{
                    backgroundColor:
                      result.percentage >= 80
                        ? 'rgba(16, 185, 129, 0.12)'
                        : result.percentage >= 60
                        ? 'rgba(245, 158, 11, 0.12)'
                        : 'rgba(239, 68, 68, 0.12)',
                    borderColor:
                      result.percentage >= 80
                        ? 'rgba(16, 185, 129, 0.4)'
                        : result.percentage >= 60
                        ? 'rgba(245, 158, 11, 0.4)'
                        : 'rgba(239, 68, 68, 0.4)',
                  }}
                >
                  <div className="text-xl sm:text-2xl font-black tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {result.totalAwarded} / {result.totalPossible}
                  </div>
                  <div className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {Math.round(result.percentage)}%
                  </div>
                </div>
              </div>

              {result.imageQualityNote?.trim() && (
                <div
                  className="p-2.5 rounded-xl border text-xs font-semibold flex items-start gap-2"
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.10)',
                    borderColor: 'rgba(245, 158, 11, 0.35)',
                    color: '#B45309',
                  }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{result.imageQualityNote}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-inset)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>صحّح ورقة جديدة</span>
                </button>
                {meta && (
                  <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {meta.model} · {(meta.latencyMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
            </section>

            {/* 6-Trap Lesson Plan Checklist */}
            {result.lessonPlanTrapChecklist.length > 0 && (
              <section
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    فحص فخاخ د. عبد الرحمن في تحضير الدرس
                  </h3>
                </div>
                <div className="space-y-1.5">
                  {result.lessonPlanTrapChecklist.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-2.5 rounded-xl border text-xs"
                      style={{
                        backgroundColor: item.passed ? 'rgba(16, 185, 129, 0.06)' : 'rgba(239, 68, 68, 0.06)',
                        borderColor: item.passed ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)',
                      }}
                    >
                      {item.passed ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
                          {item.trapName}
                        </div>
                        {item.note && (
                          <div className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            {item.note}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Per-Question Breakdown */}
            {result.questions.map((q, qIdx) => (
              <section
                key={`${q.questionId}-${qIdx}`}
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {q.questionTitle}
                  </h3>
                  <span
                    className="px-2.5 py-0.5 rounded-lg border text-xs font-black tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent)',
                    }}
                  >
                    {q.awardedScore} / {q.maxScore}
                  </span>
                </div>

                {/* Transparency Box: what the AI read from handwriting */}
                {q.transcribedSummary && (
                  <div
                    className="p-2.5 rounded-xl border text-xs space-y-0.5"
                    style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="text-[11px] font-extrabold" style={{ color: 'var(--text-muted)' }}>
                      اللي المصحح قراه من خطك (للشفافية):
                    </div>
                    <p className="font-medium leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {q.transcribedSummary}
                    </p>
                  </div>
                )}

                {q.strengths.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                      نقاط القوة
                    </div>
                    <ul className="space-y-1 text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                      {q.strengths.map((s, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {q.trapsAndDeductions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-extrabold" style={{ color: 'var(--status-urgent)' }}>
                      الأخطاء والنواقص
                    </div>
                    {q.trapsAndDeductions.map((t, i) => {
                      const b = severityBadge(t.severity);
                      return (
                        <div
                          key={i}
                          className="p-2.5 rounded-xl border text-xs space-y-1"
                          style={{ backgroundColor: b.bg, borderColor: b.border }}
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="text-[10px] font-extrabold px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--bg-surface)', color: b.color }}
                            >
                              {b.label}
                            </span>
                            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                              {t.issue}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                            {t.deductionReason}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.modelFix?.trim() && (
                  <div
                    className="p-3 rounded-xl border text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                    }}
                  >
                    <div className="font-extrabold text-[11px]" style={{ color: 'var(--accent)' }}>
                      الصياغة النموذجية للجزء الناقص:
                    </div>
                    <p className="font-semibold leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-primary)' }}>
                      {q.modelFix}
                    </p>
                  </div>
                )}
              </section>
            ))}

            {/* Top Advice Before Exam */}
            {result.topAdviceBeforeExam.length > 0 && (
              <section
                className="rounded-2xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                  أهم نصايح قبل دخول اللجنة
                </h3>
                <ul className="space-y-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {result.topAdviceBeforeExam.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span
                        className="w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shrink-0"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {i + 1}
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="pt-1 text-center">
              <Link
                href="/finals/subject?id=3&mode=full"
                className="inline-flex items-center gap-1.5 text-xs font-bold"
                style={{ color: 'var(--accent)' }}
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة لصفحة تدريس مصغر (١)</span>
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
