'use client';

import { navigateRtlTabs } from '@/lib/rtl-tabs';
import React, { MutableRefObject, useState, useEffect, useRef } from 'react';
import MathRenderer from '@/components/MathRenderer';
import ExamTrapBadge from '@/components/ExamTrapBadge';
import content from '@/data/content.json';
import {
  HelpCircle,
  RotateCcw,
  Award,
  Sparkles,
  Lightbulb,
  CheckCircle2,
  XCircle,
  GraduationCap,
  Brain,
  Coffee,
  Swords,
  Flame,
  ChevronRight,
  ChevronLeft,
  Eye,
  EyeOff,
  LayoutGrid,
  ChevronUp,
} from 'lucide-react';
import {
  getLocalResumeState,
  saveResumeState,
} from '@/modules/gamification/resume';
import {
  QuizQuestion,
  getQuizFeedback,
  getQuizHintPrefix,
  getMascotEmoji,
  resolveQuizDisplaySlots,
} from '@/lib/lecture-utils';
import {
  trackQuizQuestionAnswered,
  trackExamDiagnosisImpression,
  trackExamDiagnosisClicked,
  trackExamDiagnosisStarted,
  trackExamDiagnosisCompleted,
  trackExamDiagnosisFailed,
} from '@/modules/telemetry';
import {
  createDiagnosisAttemptId,
  classifyDiagnosisError,
  isDiagnosisCtaEligible,
  createDiagnosisImpressionGuard,
  safeEmitDiagnosisEvent,
} from '@/lib/diagnosis-telemetry';
import { isExamNightLecture } from '@/lib/subjectMeta';
import { setActiveIssueContext, clearActiveIssueContext } from '@/lib/issue-report';
import { supabase } from '@/modules/gamification/supabase/client';
import { SessionFlowBar, ConfidenceSelector } from '@/modules/gamification/ui';
import {
  nextHintAction,
  shouldShowBurnoutRelief,
  splitFadedSteps,
  splitHintTiers,
  type HintTier,
} from '@/modules/gamification/core/hintLadder';
import {
  diagnoseWrongAnswer,
  ETHICAL_EXIT,
  pickPraise,
  trackPraise,
  type Persona,
} from '@/modules/gamification/core/compassionateFeedback';
import {
  type ConfidenceLevel,
  getConfidenceFeedback,
} from '@/modules/gamification/core/confidence';
import { vibrateCorrect, vibrateWrong } from '@/lib/haptics';
import { playSound } from '@/lib/audio/soundEngine';
import { triggerConfetti } from '@/lib/effects/confetti';
import { recordCohortContribution } from '@/modules/gamification/supabase/cohortChallenge';
import { AcademicLectureBundle } from '@/types/academic';
import { API_BASE_URL } from '@/lib/api';
import { generateStoryCardBlob } from '@/lib/storyCardGenerator';

interface WeakPointItem {
  topic: string;
  chapterRef: string;
  issue: string;
  fix: string;
  questionNumbers: number[];
}

interface ExamDiagnosisResult {
  summary: string;
  weakPoints: WeakPointItem[];
  quickAction: string;
  grounded?: boolean;
  cached?: boolean;
}

export interface LectureQuizEngineProps {
  lectureBundle: AcademicLectureBundle | null;
  quizQuestions: QuizQuestion[];
  setQuizQuestions: React.Dispatch<React.SetStateAction<QuizQuestion[]>>;
  trapsMap: Record<string, { failure_rate_pct: number; total_attempts: number; is_trap: boolean }>;
  userAnswers: Record<number, number>;
  setUserAnswers: React.Dispatch<React.SetStateAction<Record<number, number>>>;
  showHints: Record<number, boolean>;
  setShowHints: React.Dispatch<React.SetStateAction<Record<number, boolean>>>;
  hintTier: Record<number, HintTier>;
  setHintTier: React.Dispatch<React.SetStateAction<Record<number, HintTier>>>;
  confidenceLevels: Record<number, ConfidenceLevel>;
  setConfidenceLevels: React.Dispatch<React.SetStateAction<Record<number, ConfidenceLevel>>>;
  score: number | null;
  setScore: React.Dispatch<React.SetStateAction<number | null>>;
  setConsecutiveWrong: React.Dispatch<React.SetStateAction<number>>;
  answerFeedback: Record<number, string>;
  setAnswerFeedback: React.Dispatch<React.SetStateAction<Record<number, string>>>;
  showEthicalExit: boolean;
  setShowEthicalExit: React.Dispatch<React.SetStateAction<boolean>>;
  ethicalExitPanelOpen: boolean;
  setEthicalExitPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setEthicalWrapUpOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMistakeNotebook: React.Dispatch<React.SetStateAction<boolean>>;
  setShowBurnoutRelief: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveTab: (tab: 'audio' | 'video' | 'quiz' | 'guide' | 'flashcards') => void;
  isGirls: boolean;
  isDark: boolean;
  quizCardRefs: MutableRefObject<Record<number, HTMLDivElement | null>>;
  questionStartTimesRef: MutableRefObject<Record<number, number>>;
  quizDetectorRef: MutableRefObject<any>;
  burnoutShownRef: MutableRefObject<boolean>;
  praiseRecentRef: MutableRefObject<string[]>;
  correctStreakRef: MutableRefObject<number>;
}

export default function LectureQuizEngine({
  lectureBundle,
  quizQuestions,
  setQuizQuestions,
  trapsMap,
  userAnswers,
  setUserAnswers,
  showHints,
  setShowHints,
  hintTier,
  setHintTier,
  confidenceLevels,
  setConfidenceLevels,
  score,
  setScore,
  setConsecutiveWrong,
  answerFeedback,
  setAnswerFeedback,
  showEthicalExit,
  setShowEthicalExit,
  ethicalExitPanelOpen,
  setEthicalExitPanelOpen,
  setEthicalWrapUpOpen,
  setShowMistakeNotebook,
  setShowBurnoutRelief,
  setActiveTab,
  isGirls,
  isDark,
  quizCardRefs,
  questionStartTimesRef,
  quizDetectorRef,
  burnoutShownRef,
  praiseRecentRef,
  correctStreakRef,
}: LectureQuizEngineProps) {
  // Minimal distraction-free mode for exam-night quizzes
  const isMinimalExam = isExamNightLecture(lectureBundle?.title);

  // Persisted quiz attempt history (survives refresh & leaving the page)
  interface QuizHistoryEntry {
    lastScore: number;
    bestScore: number;
    total: number;
    attempts: number;
    completedAt: string;
    wrongCount: number;
  }
  const [savedHistory, setSavedHistory] = useState<QuizHistoryEntry | null>(null);
  const summaryCardRef = useRef<HTMLDivElement | null>(null);
  const hasSavedThisRunRef = useRef(false);

  // Dual quiz modes: 'test' (1 question at a time + number strip) | 'review' (stacked list + reveal toggle + wrong filter)
  const [quizMode, setQuizMode] = useState<'test' | 'review'>('test');
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [revealAllAnswers, setRevealAllAnswers] = useState(false);
  const [wrongOnlyFilter, setWrongOnlyFilter] = useState(false);
  const [showQuestionGrid, setShowQuestionGrid] = useState(false);
  const numberStripRef = useRef<HTMLDivElement | null>(null);
  const activeNumBtnRef = useRef<HTMLButtonElement | null>(null);
  const hydratedLectureIdRef = useRef<number | null>(null);

  // Restore ?q=N or saved localStorage quizQuestionIndex on mount / lecture load
  useEffect(() => {
    if (typeof window === 'undefined' || !lectureBundle?.id || quizQuestions.length === 0) return;
    if (hydratedLectureIdRef.current === lectureBundle.id) return;
    hydratedLectureIdRef.current = lectureBundle.id;
    try {
      const qParam = new URLSearchParams(window.location.search).get('q');
      if (qParam) {
        const parsed = parseInt(qParam, 10);
        if (Number.isFinite(parsed) && parsed >= 1 && parsed <= quizQuestions.length) {
          setCurrentQuestionIdx(parsed - 1);
          setQuizMode('test');
          return;
        }
      }
      const saved = getLocalResumeState();
      if (
        saved &&
        saved.lectureId === lectureBundle.id &&
        typeof saved.quizQuestionIndex === 'number' &&
        saved.quizQuestionIndex >= 0 &&
        saved.quizQuestionIndex < quizQuestions.length
      ) {
        setCurrentQuestionIdx(saved.quizQuestionIndex);
        setQuizMode('test');
      } else {
        setCurrentQuestionIdx(0);
      }
    } catch {}
  }, [lectureBundle?.id, quizQuestions.length]);

  // Persist current question position into localStorage smart resume state (only after hydration)
  useEffect(() => {
    if (!lectureBundle?.id || quizQuestions.length === 0) return;
    if (hydratedLectureIdRef.current !== lectureBundle.id) return;
    const prev = getLocalResumeState();
    const base = prev && prev.lectureId === lectureBundle.id ? prev : {};
    saveResumeState(
      {
        ...base,
        lectureId: lectureBundle.id,
        lectureNum: lectureBundle.lecture_num,
        subjectName: lectureBundle.subject_name,
        lectureTitle: lectureBundle.title,
        lastTab: 'quiz',
        quizQuestionIndex: currentQuestionIdx,
        quizTotal: quizQuestions.length,
        updatedAt: Date.now(),
      },
      false
    );
  }, [currentQuestionIdx, lectureBundle?.id, lectureBundle?.lecture_num, lectureBundle?.subject_name, lectureBundle?.title, quizQuestions.length]);

  // Keep active question number synced for issue reports (non-sensitive numeric ID only)
  useEffect(() => {
    const qNum = quizQuestions[currentQuestionIdx]?.number;
    if (qNum) {
      setActiveIssueContext({ pageType: 'quiz', questionNumber: qNum });
    }
    return () => {
      clearActiveIssueContext(['questionNumber']);
    };
  }, [currentQuestionIdx, quizQuestions]);

  // Keep active question number pill centered inside the horizontal strip (without scrolling the page)
  useEffect(() => {
    if (quizMode !== 'test' || showQuestionGrid) return;
    const strip = numberStripRef.current;
    const btn = activeNumBtnRef.current;
    if (!strip || !btn) return;
    const stripRect = strip.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const delta = btnRect.left + btnRect.width / 2 - (stripRect.left + stripRect.width / 2);
    if (Math.abs(delta) > 1) {
      strip.scrollTo({ left: strip.scrollLeft + delta, behavior: 'smooth' });
    }
  }, [currentQuestionIdx, quizMode, showQuestionGrid]);

  // Desktop keyboard shortcuts: 1-4 select option, Enter / ArrowLeft (RTL next), ArrowRight (RTL prev)
  useEffect(() => {
    if (quizMode !== 'test' || quizQuestions.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      if (e.key >= '1' && e.key <= '4') {
        const optIdx = Number(e.key) - 1;
        const btn = document.querySelector<HTMLButtonElement>(
          `[data-quiz-option="${currentQuestionIdx}-${optIdx}"]`
        );
        if (btn && !btn.disabled) {
          e.preventDefault();
          btn.click();
        }
      } else if (e.key === 'Enter' && target?.tagName?.toLowerCase() !== 'button') {
        if (currentQuestionIdx < quizQuestions.length - 1) {
          e.preventDefault();
          const nextIdx = currentQuestionIdx + 1;
          setCurrentQuestionIdx(nextIdx);
          questionStartTimesRef.current[nextIdx] = Date.now();
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentQuestionIdx < quizQuestions.length - 1) {
          e.preventDefault();
          const nextIdx = currentQuestionIdx + 1;
          setCurrentQuestionIdx(nextIdx);
          questionStartTimesRef.current[nextIdx] = Date.now();
        }
      } else if (e.key === 'ArrowRight') {
        if (currentQuestionIdx > 0) {
          e.preventDefault();
          const prevIdx = currentQuestionIdx - 1;
          setCurrentQuestionIdx(prevIdx);
          questionStartTimesRef.current[prevIdx] = Date.now();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quizMode, currentQuestionIdx, quizQuestions.length, questionStartTimesRef]);

  const wrongIndices = quizQuestions
    .map((q, idx) => (userAnswers[idx] !== undefined && userAnswers[idx] !== q.correctIndex ? idx : -1))
    .filter((i) => i >= 0);

  useEffect(() => {
    if (!lectureBundle?.id || typeof window === 'undefined') return;
    hasSavedThisRunRef.current = false;
    let cancelled = false;

    const loadHistory = async () => {
      try {
        const raw = localStorage.getItem('bsu_quiz_history_v1');
        if (raw) {
          const map = JSON.parse(raw) as Record<string, QuizHistoryEntry>;
          const local = map[String(lectureBundle.id)];
          if (local) {
            if (!cancelled) setSavedHistory(local);
            return;
          }
        }
      } catch {}

      // Fallback: hydrate from Supabase lecture_progress (covers older attempts & cross-device)
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id;
        if (!uid) {
          if (!cancelled) setSavedHistory(null);
          return;
        }
        const { data } = await supabase
          .from('lecture_progress')
          .select('quiz_completed, quiz_score, quiz_total, updated_at')
          .eq('user_id', uid)
          .eq('lecture_id', lectureBundle.id)
          .maybeSingle();

        if (
          !cancelled &&
          data?.quiz_completed &&
          typeof data.quiz_score === 'number' &&
          typeof data.quiz_total === 'number' &&
          data.quiz_total > 0
        ) {
          const hydrated: QuizHistoryEntry = {
            lastScore: data.quiz_score,
            bestScore: data.quiz_score,
            total: data.quiz_total,
            attempts: 1,
            completedAt: data.updated_at || new Date().toISOString(),
            wrongCount: Math.max(0, data.quiz_total - data.quiz_score),
          };
          setSavedHistory(hydrated);
          try {
            const raw = localStorage.getItem('bsu_quiz_history_v1');
            const map = (raw ? JSON.parse(raw) : {}) as Record<string, QuizHistoryEntry>;
            map[String(lectureBundle.id)] = hydrated;
            localStorage.setItem('bsu_quiz_history_v1', JSON.stringify(map));
          } catch {}
        } else if (!cancelled) {
          setSavedHistory(null);
        }
      } catch {
        if (!cancelled) setSavedHistory(null);
      }
    };

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [lectureBundle?.id]);

  const handleResetQuiz = () => {
    setUserAnswers({});
    setAnswerFeedback({});
    setScore(null);
    setConsecutiveWrong(0);
    setShowEthicalExit(false);
    setCurrentQuestionIdx(0);
    setWrongOnlyFilter(false);
    setDiagnosis(null);
    setDiagnosisError(null);
    diagnosisAttemptIdRef.current = createDiagnosisAttemptId();
    hasSavedThisRunRef.current = false;
    questionStartTimesRef.current = {};
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // AI Exam Weakness Diagnosis (grounded in textbook + notebook when available)
  const [diagnosis, setDiagnosis] = useState<ExamDiagnosisResult | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const diagnosisCtaRef = useRef<HTMLButtonElement | null>(null);
  const diagnosisAttemptIdRef = useRef<string>(createDiagnosisAttemptId());
  const diagnosisImpressionGuardRef = useRef(createDiagnosisImpressionGuard());

  useEffect(() => {
    setDiagnosis(null);
    setDiagnosisError(null);
    diagnosisAttemptIdRef.current = createDiagnosisAttemptId();
  }, [lectureBundle?.id]);

  // Track eligible "تحليل نقاط ضعفي" CTA impression once per attempt when actually visible
  const answeredCountForDiagnosis = Object.keys(userAnswers).length;
  const wrongCountForDiagnosis = quizQuestions.reduce(
    (acc, item, idx) =>
      userAnswers[idx] !== undefined && userAnswers[idx] !== item.correctIndex ? acc + 1 : acc,
    0
  );
  const diagnosisEligible = isDiagnosisCtaEligible({
    totalQuestions: quizQuestions.length,
    answeredCount: answeredCountForDiagnosis,
    wrongCount: wrongCountForDiagnosis,
  });

  useEffect(() => {
    if (!diagnosisEligible || !lectureBundle?.id) return;
    const lectureId = lectureBundle.id;
    const subjectId = lectureBundle.subject_id ?? null;
    const attemptId = diagnosisAttemptIdRef.current;
    if (diagnosisImpressionGuardRef.current.hasEmitted(lectureId, attemptId)) return;

    const emitOnce = () => {
      if (!diagnosisImpressionGuardRef.current.shouldEmit(lectureId, attemptId)) return;
      safeEmitDiagnosisEvent(() => {
        trackExamDiagnosisImpression({
          lectureId,
          subjectId,
          attemptId,
          totalQuestions: quizQuestions.length,
          wrongCount: wrongCountForDiagnosis,
          isMinimalExam,
        });
      });
    };

    const el = diagnosisCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      emitOnce();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          emitOnce();
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    diagnosisEligible,
    lectureBundle?.id,
    lectureBundle?.subject_id,
    quizQuestions.length,
    wrongCountForDiagnosis,
    isMinimalExam,
  ]);

  const handleDiagnoseWeaknesses = async () => {
    if (isDiagnosing || quizQuestions.length === 0) return;
    const wrongQuestions = quizQuestions
      .map((item, idx) => ({ item, idx }))
      .filter(({ item, idx }) => userAnswers[idx] !== undefined && userAnswers[idx] !== item.correctIndex)
      .map(({ item, idx }) => ({
        questionNumber: idx + 1,
        question: item.question,
        selectedAnswer: item.options[userAnswers[idx]] || '',
        correctAnswer: item.options[item.correctIndex] || '',
        hint: item.hint || undefined,
      }));
    if (wrongQuestions.length === 0) return;

    const lectureId = lectureBundle?.id ?? 0;
    const subjectId = lectureBundle?.subject_id ?? null;
    const attemptId = diagnosisAttemptIdRef.current;
    const isRetry = Boolean(diagnosis || diagnosisError);

    if (lectureId > 0) {
      safeEmitDiagnosisEvent(() => {
        trackExamDiagnosisClicked({
          lectureId,
          subjectId,
          attemptId,
          totalQuestions: quizQuestions.length,
          wrongCount: wrongQuestions.length,
          isRetry,
        });
      });
    }

    const correctCount = quizQuestions.length - wrongQuestions.length;
    const startedAt = Date.now();
    setIsDiagnosing(true);
    setDiagnosisError(null);

    if (lectureId > 0) {
      safeEmitDiagnosisEvent(() => {
        trackExamDiagnosisStarted({
          lectureId,
          subjectId,
          attemptId,
          wrongCount: wrongQuestions.length,
        });
      });
    }

    let responseStatus: number | null = null;
    let isNetworkError = false;
    try {
      let resp: Response;
      try {
        resp = await fetch(`${API_BASE_URL}/api/exam/diagnose`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subjectId,
            lectureId: lectureBundle?.id ?? null,
            lectureTitle: lectureBundle?.title ?? '',
            totalQuestions: quizQuestions.length,
            correctCount,
            wrongQuestions,
          }),
        });
      } catch (netErr) {
        isNetworkError = true;
        throw netErr;
      }

      responseStatus = resp.status;
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.detail || 'تعذر تحليل الأخطاء حالياً، جرّب تاني بعد لحظة.');
      }
      const parsed = data as ExamDiagnosisResult;
      setDiagnosis(parsed);
      if (lectureId > 0) {
        safeEmitDiagnosisEvent(() => {
          trackExamDiagnosisCompleted({
            lectureId,
            subjectId,
            attemptId,
            durationMs: Date.now() - startedAt,
            weakPointCount: Array.isArray(parsed.weakPoints) ? parsed.weakPoints.length : 0,
            grounded: Boolean(parsed.grounded),
            cached: Boolean(parsed.cached),
          });
        });
      }
    } catch (err: any) {
      setDiagnosisError(err?.message || 'تعذر الاتصال بخدمة التحليل حالياً.');
      if (lectureId > 0) {
        safeEmitDiagnosisEvent(() => {
          trackExamDiagnosisFailed({
            lectureId,
            subjectId,
            attemptId,
            durationMs: Date.now() - startedAt,
            errorCategory: classifyDiagnosisError(responseStatus, isNetworkError),
          });
        });
      }
    } finally {
      setIsDiagnosing(false);
    }
  };

  useEffect(() => {
    if (!isMinimalExam || typeof document === 'undefined') return;
    document.documentElement.dataset.minimalExam = '1';
    return () => {
      delete document.documentElement.dataset.minimalExam;
    };
  }, [isMinimalExam]);

  // Arcade Combo & 1v1 Duel Engine (Sprint 1)
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [comboBrokenAlert, setComboBrokenAlert] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [copiedDuel, setCopiedDuel] = useState(false);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [duelData, setDuelData] = useState<{
    challenger: string;
    score: number;
    total: number;
    timeSec?: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const duelBy = params.get('duel_by');
        const duelScore = params.get('duel_score');
        const duelTotal = params.get('duel_total');
        const duelTime = params.get('duel_time');

        if (duelBy && duelScore && duelTotal) {
          setDuelData({
            challenger: decodeURIComponent(duelBy),
            score: parseInt(duelScore, 10) || 0,
            total: parseInt(duelTotal, 10) || 0,
            timeSec: duelTime ? parseInt(duelTime, 10) : undefined,
          });
        }
      } catch {}
    }
  }, []);

  const handleShareDuel = async () => {
    if (typeof window === 'undefined') return;
    const studentName =
      localStorage.getItem('bsu_portal_student_nickname') || (isGirls ? 'بطلة الرياضيات 🌸' : 'بطل الرياضيات ⚡');
    const totalSec =
      Math.round(
        Object.values(questionStartTimesRef.current).reduce((acc, t) => acc + (Date.now() - t), 0) / 1000
      ) || 45;

    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set('duel_by', studentName);
    currentUrl.searchParams.set('duel_score', String(score ?? 0));
    currentUrl.searchParams.set('duel_total', String(quizQuestions.length));
    currentUrl.searchParams.set('duel_time', String(totalSec));

    const textToShare = `⚔️ تحدي 1v1 على منصة BSU Math!\nأنا جبت ${score}/${quizQuestions.length} في كويز "${lectureBundle?.title || 'المحاضرة'}" في ${totalSec} ثانية 🔥\nتقدر تكسر رقمي؟ ادخل اتحداني من هنا:\n${currentUrl.toString()}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: '⚔️ تحدي 1v1 - BSU Math Portal',
          text: textToShare,
          url: currentUrl.toString(),
        });
        return;
      } catch {
        // Fallback to clipboard if share dialog was cancelled or unsupported
      }
    }

    try {
      await navigator.clipboard.writeText(textToShare);
      setCopiedDuel(true);
      setTimeout(() => setCopiedDuel(false), 3000);
    } catch (e) {
      console.error('Clipboard copy failed', e);
    }
  };

  const handleExportStoryCard = async () => {
    try {
      setIsGeneratingStory(true);
      const studentName =
        typeof window !== 'undefined'
          ? localStorage.getItem('bsu_portal_student_nickname') || (isGirls ? 'بطلة الرياضيات 🌸' : 'بطل الرياضيات ⚡')
          : 'بطل الرياضيات ⚡';

      let studentLevel = 3;
      let levelTitle = isGirls ? 'شطورة الدفعة 🌸' : 'فنان المعادلات ⚡';
      try {
        const cached = localStorage.getItem('bsu_portal_gamification_state_v1');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.level) studentLevel = parsed.level;
        }
      } catch {}

      const totalSec =
        Math.round(
          Object.values(questionStartTimesRef.current).reduce((acc, t) => acc + (Date.now() - t), 0) / 1000
        ) || 45;

      const blob = await generateStoryCardBlob({
        studentName,
        studentLevel,
        levelTitle,
        lectureTitle: lectureBundle?.title || 'كويز المحاضرة',
        subjectName: lectureBundle?.subject_name || 'كلية العلوم - قسم الرياضيات',
        score: score ?? 0,
        total: quizQuestions.length,
        maxCombo: Math.max(maxCombo, 1),
        timeSpentSec: totalSec,
      });

      const file = new File([blob], `bsu-quiz-story-${Date.now()}.png`, { type: 'image/png' });

      let sharedSuccessfully = false;
      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'إنجازي في كويز الرياضيات 🎓',
            text: `قفلت كويز ${lectureBundle?.title || ''} على منصة BSU Math! 🔥`,
          });
          sharedSuccessfully = true;
        } catch {
          // Native share dialogue was rejected, denied, or cancelled; fall through to file download
        }
      }

      if (!sharedSuccessfully) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `bsu-story-${Date.now()}.png`;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Failed to export story card:', err);
    } finally {
      setIsGeneratingStory(false);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-6 max-w-4xl mx-auto">
      {/* Phase 3.4 — 25-min structured flow indicator (pure UI island) */}
      {quizQuestions.length > 0 && !isMinimalExam && <SessionFlowBar isGirls={isGirls} />}
      {quizQuestions.length === 0 ? (
        <div className="text-center py-20 space-y-4" style={{ color: 'var(--text-muted)' }}>
          <HelpCircle className="w-16 h-16 mx-auto mb-3 opacity-40 animate-pulse" />
          <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            لم يتم العثور على أسئلة لهذا الكويز حالياً
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setActiveTab('guide')}
              className="px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              الانتقال للدليل والزتونة 📖
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-5">
          {/* Phase 7: 1v1 Challenger Banner */}
          {duelData && (
            <div
              className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl border-2 flex items-center justify-between gap-3 shadow-md animate-in fade-in"
              style={{
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(239, 68, 68, 0.1) 100%)',
                borderColor: 'rgba(245, 158, 11, 0.5)',
              }}
            >
              <div className="flex items-center gap-3">
                <span className="text-3xl sm:text-4xl">⚔️</span>
                <div>
                  <div className="text-xs sm:text-sm font-black text-[var(--status-warn)]">تحدي 1v1 رسمي من زميلك</div>
                  <div className="text-sm sm:text-base font-black" style={{ color: 'var(--text-primary)' }}>
                    {duelData.challenger} جاب <strong>{duelData.score}/{duelData.total}</strong>
                    {duelData.timeSec ? ` في ${duelData.timeSec} ثانية` : ''} 🎯
                  </div>
                  <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    هتقدر تكسر رقمه النهاردة؟ وريه شطارتك وسرعتك!
                  </div>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-amber-500 text-black font-black text-xs shrink-0 shadow-xs">
                تحدي مفتوح ⚡
              </div>
            </div>
          )}

          {/* Compact Quiz Control Bar (merges progress, actions & previous attempt into one thin strip) */}
          <div
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--card-shadow)',
            }}
            className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,max-content)] items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4 sm:py-3 rounded-xl border"
          >
            {/* Row 1: Counter + Compact Actions */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  dir="ltr"
                  className="text-sm sm:text-base font-black tabular-nums whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {Object.keys(userAnswers).length} / {quizQuestions.length}
                </span>
                {score !== null && (
                  <span
                    style={{
                      backgroundColor: 'rgba(16, 185, 129, 0.14)',
                      borderColor: 'var(--accent-emerald)',
                      color: 'var(--accent-emerald)',
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-bold text-[12px] sm:text-xs tabular-nums"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      {score}/{quizQuestions.length} ({Math.round((score / quizQuestions.length) * 100)}%)
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                {score !== null && !isMinimalExam && maxCombo >= 2 && (
                  <div
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.15)',
                      borderColor: '#F59E0B',
                      color: '#F59E0B',
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-black text-[12px]"
                  >
                    <Flame className="w-3.5 h-3.5 text-[var(--status-warn)]" />
                    <span>x{maxCombo}</span>
                  </div>
                )}

                {score !== null && !isMinimalExam && (
                  <button
                    type="button"
                    onClick={handleShareDuel}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[12px] sm:text-xs font-bold transition-all cursor-pointer"
                    style={{
                      backgroundColor: 'rgba(59, 130, 246, 0.12)',
                      borderColor: 'rgba(59, 130, 246, 0.4)',
                      color: isDark ? '#93C5FD' : '#1D4ED8',
                    }}
                    title="شارك نتيجتك مع زمايلك في رابط تحدي مباشر على واتساب"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>{copiedDuel ? 'تم النسخ!' : 'تحدي 1v1'}</span>
                  </button>
                )}

                {score !== null && !isMinimalExam && (
                  <button
                    type="button"
                    disabled={isGeneratingStory}
                    onClick={handleExportStoryCard}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[12px] sm:text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'rgba(234, 179, 8, 0.12)',
                      borderColor: 'rgba(234, 179, 8, 0.4)',
                      color: isDark ? '#FDE047' : '#B45309',
                    }}
                    title="توليف كارت استوري احترافي بجودة 1080x1920 لحالة الواتساب والإنستغرام"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isGeneratingStory ? '...' : 'استوري'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowMistakeNotebook(true)}
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent)',
                  }}
                  className="px-2.5 py-1.5 rounded-xl border text-[12px] sm:text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer hover:border-[var(--border-strong)]"
                >
                  <Brain className="w-3.5 h-3.5 shrink-0" />
                  <span>كراسة الأخطاء</span>
                </button>

                {(Object.keys(userAnswers).length > 0 || savedHistory) && (
                  <button
                    type="button"
                    onClick={handleResetQuiz}
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                    className="px-2.5 py-1.5 rounded-xl border text-[12px] sm:text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer hover:border-[var(--border-strong)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>إعادة</span>
                  </button>
                )}

                {showEthicalExit && (
                  <button
                    type="button"
                    onClick={() => setEthicalExitPanelOpen((prev) => !prev)}
                    style={{
                      backgroundColor: ethicalExitPanelOpen ? 'var(--accent-emerald)' : 'var(--status-done-bg)',
                      borderColor: 'var(--accent-emerald)',
                      color: ethicalExitPanelOpen ? 'var(--accent-fg)' : 'var(--accent-emerald)',
                    }}
                    className="px-2.5 py-1.5 rounded-xl border text-[12px] sm:text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    <span>{ETHICAL_EXIT.button(isGirls ? 'girls' : 'boys')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Progress Bar with percentage */}
            <div className="flex items-center gap-2.5 sm:col-span-full sm:row-start-2">
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-inset)' }}>
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    backgroundColor: 'var(--accent)',
                    width: `${(Object.keys(userAnswers).length / Math.max(1, quizQuestions.length)) * 100}%`,
                  }}
                />
              </div>
              <span className="text-xs font-bold tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                {Math.round((Object.keys(userAnswers).length / Math.max(1, quizQuestions.length)) * 100)}%
              </span>
            </div>

            {/* Dual Mode Switcher: اختبار | مراجعة سريعة */}
            <div className="flex flex-col gap-2 sm:col-start-2 sm:row-start-1 sm:max-w-[19rem]">
              <div
                className="grid grid-cols-2 w-full sm:w-auto sm:flex items-center p-0.5 rounded-lg"
                style={{ backgroundColor: 'var(--bg-inset)' }}
                role="tablist"
                onKeyDown={navigateRtlTabs}
                aria-label="وضع الكويز"
              >
                <button
                  type="button"
                  role="tab"
                  tabIndex={quizMode === 'test' ? 0 : -1}
                  aria-selected={quizMode === 'test'}
                  onClick={() => setQuizMode('test')}
                  className="flex-1 whitespace-nowrap px-3 min-h-[38px] rounded-md text-[13px] font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: quizMode === 'test' ? 'var(--bg-surface)' : 'transparent',
                    color: quizMode === 'test' ? 'var(--accent)' : 'var(--text-secondary)',
                    boxShadow: quizMode === 'test' ? 'var(--card-shadow)' : 'none',
                  }}
                >
                  اختبار
                </button>
                <button
                  type="button"
                  role="tab"
                  tabIndex={quizMode === 'review' ? 0 : -1}
                  aria-selected={quizMode === 'review'}
                  onClick={() => setQuizMode('review')}
                  className="flex-1 whitespace-nowrap px-3 min-h-[38px] rounded-md text-[13px] font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: quizMode === 'review' ? 'var(--bg-surface)' : 'transparent',
                    color: quizMode === 'review' ? 'var(--accent)' : 'var(--text-secondary)',
                    boxShadow: quizMode === 'review' ? 'var(--card-shadow)' : 'none',
                  }}
                >
                  مراجعة سريعة
                </button>
              </div>

              {quizMode === 'review' && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setRevealAllAnswers((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-bold border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: revealAllAnswers ? 'var(--accent-soft)' : 'var(--bg-inset)',
                      borderColor: revealAllAnswers ? 'var(--accent)' : 'var(--border-subtle)',
                      color: revealAllAnswers ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {revealAllAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{revealAllAnswers ? 'إخفاء الإجابات' : 'إظهار الإجابات والشرح'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWrongOnlyFilter((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-bold border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: wrongOnlyFilter ? 'var(--status-urgent-bg)' : 'var(--bg-inset)',
                      borderColor: wrongOnlyFilter ? 'var(--status-urgent)' : 'var(--border-subtle)',
                      color: wrongOnlyFilter ? 'var(--status-urgent)' : 'var(--text-secondary)',
                    }}
                  >
                    <span>غلطاتي فقط</span>
                    <span className="tabular-nums opacity-80">({wrongIndices.length})</span>
                  </button>
                </div>
              )}
            </div>

            {/* Compact Question Number Navigator (Test Mode only): single scrollable row + optional expandable grid */}
            {quizMode === 'test' && (
              <div className="col-span-full min-w-0 space-y-2">
                {!showQuestionGrid ? (
                  <div className="flex items-center gap-1.5">
                    <div
                      ref={numberStripRef}
                      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0"
                      aria-label="أرقام الأسئلة"
                    >
                      {quizQuestions.map((qItem, idx) => {
                        const ans = userAnswers[idx];
                        const isCurr = idx === currentQuestionIdx;
                        const isAns = ans !== undefined;
                        const isCorr = isAns && ans === qItem.correctIndex;
                        const bg = isCurr
                          ? 'var(--accent)'
                          : isCorr
                          ? 'var(--status-done-bg)'
                          : isAns
                          ? 'var(--status-urgent-bg)'
                          : 'var(--bg-inset)';
                        const fg = isCurr
                          ? 'var(--accent-fg)'
                          : isCorr
                          ? 'var(--status-done)'
                          : isAns
                          ? 'var(--status-urgent)'
                          : 'var(--text-secondary)';
                        return (
                          <button
                            key={idx}
                            ref={isCurr ? activeNumBtnRef : null}
                            type="button"
                            onClick={() => {
                              setCurrentQuestionIdx(idx);
                              questionStartTimesRef.current[idx] = Date.now();
                            }}
                            className="shrink-0 w-9 h-9 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer flex items-center justify-center"
                            style={{ backgroundColor: bg, color: fg }}
                            aria-label={`سؤال ${idx + 1}`}
                            aria-current={isCurr ? 'step' : undefined}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>

                    {quizQuestions.length > 8 && (
                      <button
                        type="button"
                        onClick={() => setShowQuestionGrid(true)}
                        className="shrink-0 h-9 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer hover:border-[var(--border-strong)]"
                        style={{
                          backgroundColor: 'var(--bg-inset)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                        aria-expanded={false}
                        aria-label="عرض كل أرقام الأسئلة"
                        title="عرض كل الأسئلة في شبكة"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">الكل</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                        اختر رقم السؤال ({quizQuestions.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowQuestionGrid(false)}
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer hover:border-[var(--border-strong)]"
                        style={{
                          backgroundColor: 'var(--bg-inset)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                        aria-expanded={true}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>إخفاء</span>
                      </button>
                    </div>
                    <div
                      className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 max-h-56 overflow-y-auto no-scrollbar pb-0.5"
                      aria-label="شبكة أرقام الأسئلة"
                    >
                      {quizQuestions.map((qItem, idx) => {
                        const ans = userAnswers[idx];
                        const isCurr = idx === currentQuestionIdx;
                        const isAns = ans !== undefined;
                        const isCorr = isAns && ans === qItem.correctIndex;
                        const bg = isCurr
                          ? 'var(--accent)'
                          : isCorr
                          ? 'var(--status-done-bg)'
                          : isAns
                          ? 'var(--status-urgent-bg)'
                          : 'var(--bg-inset)';
                        const fg = isCurr
                          ? 'var(--accent-fg)'
                          : isCorr
                          ? 'var(--status-done)'
                          : isAns
                          ? 'var(--status-urgent)'
                          : 'var(--text-secondary)';
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setCurrentQuestionIdx(idx);
                              questionStartTimesRef.current[idx] = Date.now();
                              setShowQuestionGrid(false);
                            }}
                            className="h-10 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer flex items-center justify-center"
                            style={{ backgroundColor: bg, color: fg }}
                            aria-label={`سؤال ${idx + 1}`}
                            aria-current={isCurr ? 'step' : undefined}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quiet Previous Attempt Line (integrated inside the same strip) */}
            {savedHistory && Object.keys(userAnswers).length === 0 && (
              <div className="flex items-center gap-1.5 text-[12px] sm:text-xs font-semibold flex-wrap" style={{ color: 'var(--text-muted)' }}>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--status-done)' }} />
                <span>
                  أعلى درجة: <strong className="tabular-nums" style={{ color: 'var(--text-primary)' }}>{savedHistory.bestScore}/{savedHistory.total}</strong> ({Math.round((savedHistory.bestScore / Math.max(1, savedHistory.total)) * 100)}%)
                  {' · '}
                  {savedHistory.attempts === 1 ? 'محاولة واحدة' : `${savedHistory.attempts} محاولات`}
                </span>
              </div>
            )}

            {showEthicalExit && ethicalExitPanelOpen && (
              <div
                className="p-3 rounded-xl border flex items-start justify-between gap-3 animate-in fade-in"
                style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.08)',
                  borderColor: 'var(--accent-emerald)',
                }}
              >
                <p className="text-xs font-black leading-relaxed flex-1" style={{ color: 'var(--text-primary)' }}>
                  {ETHICAL_EXIT.headline(isGirls ? 'girls' : 'boys')}
                </p>
                <button
                  type="button"
                  onClick={() => setEthicalWrapUpOpen(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-black shrink-0 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-emerald)', color: 'var(--accent-fg)' }}
                >
                  عرض ملخص يومك 📊
                </button>
              </div>
            )}
          </div>

          {/* Gentle Combo Broken Alert */}
          {!isMinimalExam && comboBrokenAlert && (
            <div className="p-3 sm:p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 animate-in fade-in bg-rose-500/10 border-rose-500/30 text-[var(--status-urgent)]">
              <div className="flex items-center gap-2">
                <span>💔</span>
                <span>انكسر الكومبو! ولا يهمك خالص، ركز في السؤال الجاي وابدأ كومبو جديد 💪</span>
              </div>
              <button
                type="button"
                onClick={() => setComboBrokenAlert(false)}
                className="text-xs opacity-75 hover:opacity-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Question Cards List (Test Mode: single question | Review Mode: stacked list with reveal & wrong filter) */}
          {(() => {
            const visibleIndices =
              quizMode === 'test'
                ? [Math.min(currentQuestionIdx, quizQuestions.length - 1)]
                : wrongOnlyFilter
                ? wrongIndices
                : quizQuestions.map((_, i) => i);

            if (quizMode === 'review' && wrongOnlyFilter && visibleIndices.length === 0) {
              return (
                <div
                  className="p-8 rounded-2xl border text-center space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    لا توجد إجابات خاطئة في المحاولة الحالية
                  </p>
                  <button
                    type="button"
                    onClick={() => setWrongOnlyFilter(false)}
                    className="text-xs font-bold underline underline-offset-4 cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    عرض كل الأسئلة
                  </button>
                </div>
              );
            }

            return visibleIndices.map((qIdx) => {
              const q = quizQuestions[qIdx];
              if (!q) return null;
              const selectedOpt = userAnswers[qIdx];
              const isAnswered = selectedOpt !== undefined;
              const showAsRevealed = isAnswered || (quizMode === 'review' && revealAllAnswers);
              const slots = resolveQuizDisplaySlots({
                question: q,
                isMinimalExam,
                isAnswered,
                showAsRevealed,
              });
              const optionLabels = ['أ', 'ب', 'ج', 'د'];

              return (
                <div
                  key={qIdx}
                  data-q-idx={qIdx}
                  ref={(el) => {
                    quizCardRefs.current[qIdx] = el;
                  }}
                  style={{
                    borderColor:
                      quizMode === 'test'
                        ? 'var(--border-subtle)'
                        : isAnswered
                        ? selectedOpt === q.correctIndex
                          ? 'var(--accent-emerald)'
                          : 'var(--accent-rose)'
                        : 'var(--border-subtle)',
                  }}
                  className={`${
                    quizMode === 'review'
                      ? 'pt-4 pb-2.5 border-t space-y-2.5'
                      : 'pt-1 sm:pt-2 pb-1.5 space-y-2.5 sm:space-y-3'
                  } transition-all ${isShaking ? 'animate-micro-shake' : ''}`}
                >
                {/* Question Header (skip redundant question-number pill in Test Mode where X/N is shown below) */}
                {(quizMode === 'review' ||
                  (!isMinimalExam && combo >= 2 && !isAnswered) ||
                  (isAnswered && !isMinimalExam) ||
                  (!isMinimalExam && Boolean(q.hint?.trim()) && !isAnswered)) && (
                  <div className="flex items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {quizMode === 'review' && (
                        <span
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            color: 'var(--text-secondary)',
                          }}
                          className="px-3 py-1 rounded-lg text-xs font-bold tabular-nums"
                        >
                          {content.quizTab.questionHeaderFormat
                            .replace('{number}', q.number.toString())
                            .replace('{total}', quizQuestions.length.toString())}
                        </span>
                      )}

                      {/* Arcade Combo Badge */}
                      {!isMinimalExam && combo >= 2 && !isAnswered && (
                        <span
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black shadow-xs border animate-bounce"
                          style={{
                            background:
                              combo >= 5
                                ? 'linear-gradient(135deg, #EF4444 0%, #F59E0B 100%)'
                                : 'linear-gradient(135deg, #F59E0B 0%, #10B981 100%)',
                            color: '#FFFFFF',
                            borderColor: 'rgba(255, 255, 255, 0.4)',
                          }}
                        >
                          <Flame className="w-3.5 h-3.5 text-white animate-pulse" />
                          <span>x{combo} كومبو!</span>
                          {combo >= 5 && <span className="text-[10px] font-black mr-0.5">🔥 مولع</span>}
                        </span>
                      )}

                      {isAnswered && !isMinimalExam && (
                        <span
                          style={{
                            backgroundColor:
                              selectedOpt === q.correctIndex ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)',
                            borderColor: selectedOpt === q.correctIndex ? 'var(--accent-emerald)' : 'var(--accent-rose)',
                            color: selectedOpt === q.correctIndex ? 'var(--accent-emerald)' : 'var(--accent-rose)',
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold shadow-xs animate-in fade-in"
                        >
                          {selectedOpt === q.correctIndex ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>إجابة صحيحة</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              <span>إجابة غير صحيحة</span>
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    {!isMinimalExam && q.hint?.trim() && !isAnswered && (
                      <button
                        type="button"
                        onClick={() => {
                          const current = (hintTier[qIdx] ?? 0) as HintTier;
                          if (current >= 3) return;
                          const nextTier = (current + 1) as HintTier;
                          setHintTier((prev) => ({ ...prev, [qIdx]: nextTier }));
                          setShowHints((prev) => ({ ...prev, [qIdx]: true }));
                        }}
                        className="text-xs sm:text-sm hover:underline flex items-center gap-1.5 transition-colors font-bold cursor-pointer"
                        style={{ color: 'var(--accent-amber)' }}
                      >
                        <Lightbulb className="w-4 h-4" />
                        <span>
                          {(() => {
                            const tier = (hintTier[qIdx] ?? 0) as HintTier;
                            if (tier === 0) return isGirls ? 'غششة صغننة 💡' : content.quizTab.showHint;
                            return nextHintAction(tier) ?? content.quizTab.hideHint;
                          })()}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Exam Trap Badge */}
                {(() => {
                  let hashVal = 0;
                  const cleanQ = q.question.trim().toLowerCase();
                  for (let i = 0; i < cleanQ.length; i++) {
                    hashVal = (hashVal << 5) - hashVal + cleanQ.charCodeAt(i);
                    hashVal |= 0;
                  }
                  const qHash = 'q_' + Math.abs(hashVal).toString(36);
                  const trap = trapsMap[qHash];
                  if (trap && trap.is_trap) {
                    return (
                      <div className="pb-1.5 animate-in fade-in slide-in-from-top-1">
                        <ExamTrapBadge
                          failureRatePct={trap.failure_rate_pct}
                          totalAttempts={trap.total_attempts}
                          isDark={isDark}
                        />
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* Question Statement (extract leading [chapter · tag] into a small pill above) */}
                {(() => {
                  const tagMatch = q.question.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);
                  const tagText = tagMatch ? tagMatch[1].trim() : null;
                  const cleanQuestion = tagMatch ? tagMatch[2].trim() : q.question;
                  const isTrapTag = Boolean(tagText && tagText.includes('فخ'));
                  return (
                    <div className="space-y-2.5">
                      {tagText && (
                        <div>
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold leading-none"
                            style={{
                              backgroundColor: isTrapTag
                                ? 'var(--status-urgent-bg)'
                                : 'var(--accent-soft)',
                              borderColor: isTrapTag
                                ? 'var(--status-urgent)'
                                : 'var(--accent)',
                              color: isTrapTag
                                ? 'var(--status-urgent)'
                                : 'var(--accent)',
                            }}
                          >
                            {isTrapTag ? '⚠️' : '📌'} {tagText}
                          </span>
                        </div>
                      )}
                      <div className="quiz-arabic-text text-base sm:text-[19px] font-bold leading-[1.8] [overflow-wrap:anywhere]" style={{ color: 'var(--text-primary)' }}>
                        <MathRenderer text={cleanQuestion} />
                      </div>
                    </div>
                  );
                })()}

                {/* Worked-example fading (regular lectures only; hidden in exam-night mode so it never spoils exam questions) */}
                {slots.showPreAnswerWorkedSteps &&
                  q.steps &&
                  (() => {
                    const { visible, hidden } = splitFadedSteps(q.steps, q.number);
                    const revealedKey = Number(`9${qIdx}`);
                    const revealed = showHints[revealedKey] ?? false;
                    return (
                      <div
                        className="p-4 sm:p-5 rounded-2xl border space-y-2.5 animate-in fade-in"
                        style={{
                          backgroundColor: 'var(--bg-surface-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <GraduationCap className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                          <span className="text-xs sm:text-sm font-black" style={{ color: 'var(--text-secondary)' }}>
                            {isGirls
                              ? 'الحل النموذجي خطوة بخطوة — جربّي تكمّلي اللي متخفي بنفسك قبل ما تفتحيه'
                              : 'الحل النموذجي خطوة بخطوة — جرّب تكمّل اللي متخفي بنفسك قبل ما تفتحه'}
                          </span>
                        </div>
                        {visible.map((step, i) => (
                          <div
                            key={`v${i}`}
                            className="flex items-start gap-2.5 text-sm sm:text-base font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <span
                              className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 mt-0.5"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--accent-primary)',
                                border: '1px solid var(--border-subtle)',
                              }}
                            >
                              {i + 1}
                            </span>
                            <MathRenderer text={step} />
                          </div>
                        ))}
                        {hidden.map((step, i) => (
                          <div key={`h${i}`} className="flex items-start gap-2.5">
                            <span
                              className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 mt-0.5"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-muted)',
                                border: '1px dashed var(--border-prominent)',
                              }}
                            >
                              {visible.length + i + 1}
                            </span>
                            {revealed ? (
                              <MathRenderer text={step} />
                            ) : (
                              <button
                                type="button"
                                onClick={() => setShowHints((prev) => ({ ...prev, [revealedKey]: true }))}
                                className="text-xs font-black px-3 py-1.5 rounded-lg border border-dashed cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                                style={{ color: 'var(--text-muted)', borderColor: 'var(--border-prominent)' }}
                              >
                                {isGirls
                                  ? 'كمّلي الخطوة دي بنفسك — اضغطي لو عايزة تشوفيها'
                                  : 'كمّل الخطوة دي بنفسك — اضغط لو عايز تشوفها'}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                {/* Exam-night optional compact hint / study reference disclosure (never reveals q.steps) */}
                {slots.showMinimalHintToggle && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      aria-expanded={Boolean(showHints[qIdx])}
                      onClick={() =>
                        setShowHints((prev) => ({ ...prev, [qIdx]: !prev[qIdx] }))
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer hover:border-[var(--border-strong)]"
                      style={{
                        backgroundColor: showHints[qIdx] ? 'rgba(245, 158, 11, 0.10)' : 'var(--bg-inset)',
                        borderColor: showHints[qIdx] ? 'var(--accent-amber)' : 'var(--border-subtle)',
                        color: showHints[qIdx] ? 'var(--accent-amber)' : 'var(--text-secondary)',
                      }}
                    >
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                      <span>{showHints[qIdx] ? 'إخفاء التلميح' : 'تلميح'}</span>
                    </button>
                    {showHints[qIdx] && (
                      <div
                        data-testid="minimal-exam-hint"
                        style={{
                          backgroundColor: 'rgba(245, 158, 11, 0.08)',
                          borderRightColor: 'var(--accent-amber)',
                        }}
                        className="pr-3 pl-2.5 py-2 rounded-l-lg border-r-2 text-[14px] sm:text-[15px] leading-[1.8] animate-in fade-in"
                      >
                        <span className="text-[11px] font-bold block mb-0.5" style={{ color: 'var(--accent-amber)' }}>
                          مرجع المراجعة
                        </span>
                        <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                          <MathRenderer text={q.hint.trim()} />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Hint Box (regular lectures 3-tier progressive ladder) */}
                {slots.showRegularHintToggle &&
                  showHints[qIdx] &&
                  (() => {
                    const tier = (hintTier[qIdx] ?? 1) as HintTier;
                    const { tier1, tier2 } = splitHintTiers(q.hint);
                    const revealed =
                      tier >= 3 ? q.options[q.correctIndex] ?? '' : tier >= 2 ? tier2 : tier1 || tier2;
                    return (
                      <div
                        style={{
                          backgroundColor:
                            tier >= 3 ? 'rgba(16, 185, 129, 0.10)' : 'rgba(245, 158, 11, 0.12)',
                          borderColor: tier >= 3 ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                        }}
                        className="p-4 sm:p-6 rounded-2xl border text-sm sm:text-base leading-relaxed flex items-start gap-3 animate-in fade-in"
                      >
                        {tier >= 3 ? (
                          <CheckCircle2 className="w-5 h-5 text-[var(--status-done)] shrink-0 mt-0.5" />
                        ) : (
                          <Lightbulb className="w-5 h-5 text-[var(--status-warn)] shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 font-bold" style={{ color: 'var(--text-primary)' }}>
                          <span
                            className={`font-extrabold ${
                              tier >= 3
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {tier >= 3
                              ? isGirls
                                ? 'إجابة السؤال يا باشمهندسة — هراجعها معاكي في الدفتر بكرة 📖'
                                : 'إجابة السؤال يا هندسة — هراجعها معاك في الدفتر بكرة 📖'
                              : getQuizHintPrefix(qIdx, isGirls)}
                          </span>
                          <MathRenderer text={revealed} />
                          {tier < 3 && (
                            <span className="block text-xs sm:text-sm font-bold mt-2" style={{ color: 'var(--text-muted)' }}>
                              الدرجة {tier} من 3 — لسه في درجات أعلى لو محتاج
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                {/* Options Buttons */}
                <div className="space-y-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = selectedOpt === optIdx;
                    const isCorrect = optIdx === q.correctIndex;

                    let optStyle: React.CSSProperties = {
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--control-border)',
                      color: 'var(--text-primary)',
                    };

                    if (showAsRevealed) {
                      if (isCorrect) {
                        optStyle = {
                          backgroundColor: 'var(--status-done-bg)',
                          borderColor: 'var(--accent-emerald)',
                          color: 'var(--text-primary)',
                        };
                      } else if (isSelected) {
                        optStyle = {
                          backgroundColor: 'var(--status-urgent-bg)',
                          borderColor: 'var(--accent-rose)',
                          color: 'var(--text-primary)',
                        };
                      } else {
                        optStyle = {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        };
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        data-quiz-option={`${qIdx}-${optIdx}`}
                        disabled={isAnswered}
                        onClick={() => {
                          const next = { ...userAnswers, [qIdx]: optIdx };
                          setUserAnswers(next);
                          quizDetectorRef.current?.onAnswerSelected(qIdx, optIdx);

                          const start = questionStartTimesRef.current[qIdx] || Date.now() - 4000;
                          const durationMs = Math.max(1000, Date.now() - start);
                          const userAnswerText = q.options[optIdx] ?? '';
                          const correctAnswerText = q.options[q.correctIndex] ?? '';
                          const isCorrect = optIdx === q.correctIndex;
                          const tierUsed = (hintTier[qIdx] ?? 0) as HintTier;

                          let hashVal = 0;
                          const cleanQ = q.question.trim().toLowerCase();
                          for (let i = 0; i < cleanQ.length; i++) {
                            hashVal = (hashVal << 5) - hashVal + cleanQ.charCodeAt(i);
                            hashVal |= 0;
                          }
                          const questionHash = 'q_' + Math.abs(hashVal).toString(36);

                          const chosenConfidence = confidenceLevels[qIdx] ?? 'medium';
                          if (lectureBundle) {
                            trackQuizQuestionAnswered(
                              lectureBundle.id,
                              qIdx,
                              questionHash,
                              q.question,
                              optIdx,
                              q.correctIndex,
                              userAnswerText,
                              correctAnswerText,
                              isCorrect,
                              durationMs,
                              chosenConfidence,
                              q.hint ?? '',
                              tierUsed
                            );
                          }

                          if (isCorrect && questionHash) {
                            recordCohortContribution('mock-weekly-challenge', questionHash);
                          }

                          setConsecutiveWrong((prev) => {
                            const streak = isCorrect ? 0 : prev + 1;
                            if (
                              !isMinimalExam &&
                              !burnoutShownRef.current &&
                              shouldShowBurnoutRelief({
                                consecutiveWrong: streak,
                                dwellMs: durationMs,
                              })
                            ) {
                              burnoutShownRef.current = true;
                              setShowBurnoutRelief(true);
                            }
                            return streak;
                          });

                          const persona: Persona = isGirls ? 'girls' : 'boys';
                          const confFeedback = getConfidenceFeedback(chosenConfidence, isCorrect, persona);

                          if (isCorrect) {
                            correctStreakRef.current += 1;
                            const nextCombo = combo + 1;
                            setCombo(nextCombo);
                            setMaxCombo((prev) => Math.max(prev, nextCombo));
                            setComboBrokenAlert(false);

                            const praise = confFeedback.message
                              ? `${confFeedback.headline} ${confFeedback.message}`
                              : pickPraise(persona, praiseRecentRef.current);
                            praiseRecentRef.current = trackPraise(praiseRecentRef.current, praise);
                            setAnswerFeedback((prev) => ({ ...prev, [qIdx]: praise }));
                            vibrateCorrect();

                            if (nextCombo >= 5) {
                              setIsShaking(true);
                              setTimeout(() => setIsShaking(false), 500);
                              triggerConfetti('standard');
                              playSound('streak_fire');
                            } else {
                              playSound('quiz_correct', { semitones: nextCombo });
                            }
                          } else {
                            if (combo >= 3) {
                              setComboBrokenAlert(true);
                              setTimeout(() => setComboBrokenAlert(false), 3500);
                            }
                            setCombo(0);
                            correctStreakRef.current = 0;
                            const errorMsg = confFeedback.isMisconception
                              ? `${confFeedback.headline} ${confFeedback.message}`
                              : diagnoseWrongAnswer(userAnswerText, correctAnswerText, persona).message;
                            setAnswerFeedback((prev) => ({ ...prev, [qIdx]: errorMsg }));
                            vibrateWrong();
                            playSound('quiz_wrong');
                          }

                          let correctCount = 0;
                          Object.entries(next).forEach(([idx, chosen]) => {
                            if (quizQuestions[parseInt(idx)]?.correctIndex === chosen) {
                              correctCount++;
                            }
                          });
                          setScore(correctCount);

                          if (Object.keys(next).length === quizQuestions.length) {
                            quizDetectorRef.current?.submitQuiz(correctCount, quizQuestions.length);
                            if (!isMinimalExam && correctCount === quizQuestions.length) {
                              triggerConfetti('epic');
                            }
                            setShowEthicalExit(true);
                            // Persist attempt summary for returning students
                            if (!hasSavedThisRunRef.current && lectureBundle?.id) {
                              hasSavedThisRunRef.current = true;
                              try {
                                const raw = localStorage.getItem('bsu_quiz_history_v1');
                                const map = (raw ? JSON.parse(raw) : {}) as Record<string, QuizHistoryEntry>;
                                const prev = map[String(lectureBundle.id)];
                                const entry: QuizHistoryEntry = {
                                  lastScore: correctCount,
                                  bestScore: Math.max(prev?.bestScore ?? 0, correctCount),
                                  total: quizQuestions.length,
                                  attempts: (prev?.attempts ?? 0) + 1,
                                  completedAt: new Date().toISOString(),
                                  wrongCount: quizQuestions.length - correctCount,
                                };
                                map[String(lectureBundle.id)] = entry;
                                localStorage.setItem('bsu_quiz_history_v1', JSON.stringify(map));
                                setSavedHistory(entry);
                              } catch {}
                              setTimeout(() => {
                                summaryCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }, 250);
                            }
                          }
                        }}
                        style={optStyle}
                        aria-pressed={isSelected}
                        className="quiz-option-btn w-full min-h-[48px] sm:min-h-[52px] px-3 py-2 sm:px-4 sm:py-3 rounded-lg border text-right transition-colors flex items-center justify-between gap-2.5 text-[15px] sm:text-base leading-[1.75] cursor-pointer"
                      >
                        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                          <span
                            style={{
                              backgroundColor:
                                showAsRevealed && isCorrect
                                  ? 'var(--accent-emerald)'
                                  : showAsRevealed && isSelected
                                  ? 'var(--accent-rose)'
                                  : 'var(--bg-surface)',
                              borderColor: 'var(--border-subtle)',
                              color: showAsRevealed && (isCorrect || isSelected) ? 'var(--accent-fg)' : 'var(--text-primary)',
                            }}
                            className="w-6 h-6 sm:w-7 sm:h-7 rounded-md text-[11.5px] sm:text-xs font-bold flex items-center justify-center shrink-0 border"
                          >
                            {optionLabels[optIdx] || optIdx + 1}
                          </span>
                          <div className="flex-1 min-w-0 text-right font-semibold [overflow-wrap:anywhere] overflow-x-auto overflow-y-hidden py-1 -my-1">
                            <MathRenderer text={opt} />
                          </div>
                        </div>

                        {showAsRevealed && isCorrect && <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--status-done)] shrink-0" />}
                        {showAsRevealed && isSelected && !isCorrect && <XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--status-urgent)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Compact Explanation Strip upon answering or Reveal All in Review Mode */}
                {showAsRevealed && (
                  <div
                    data-testid="quiz-explanation-strip"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderRightColor: 'var(--accent)',
                    }}
                    className="pr-3 pl-2.5 py-2 sm:py-2.5 rounded-l-lg border-r-2 text-[14px] sm:text-[15px] leading-[1.8] space-y-2 animate-in fade-in"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-bold" style={{ color: 'var(--accent)' }}>
                        {slots.revealedSteps.length > 0
                          ? 'شرح الإجابة'
                          : slots.useLegacyHintAsExplanation || slots.showDefaultCorrectOptionFallback
                          ? content.quizTab.explanationTitle
                          : 'مرجع المراجعة'}
                      </span>
                      {isAnswered && selectedOpt !== q.correctIndex && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...userAnswers };
                            delete next[qIdx];
                            setUserAnswers(next);
                            setShowHints((prev) => {
                              if (!prev[qIdx]) return prev;
                              const copy = { ...prev };
                              delete copy[qIdx];
                              return copy;
                            });
                            setAnswerFeedback((prev) => {
                              const copy = { ...prev };
                              delete copy[qIdx];
                              return copy;
                            });
                            setShowEthicalExit(false);
                            hasSavedThisRunRef.current = false;
                            questionStartTimesRef.current[qIdx] = Date.now();
                            let correctCount = 0;
                            Object.entries(next).forEach(([idx, chosen]) => {
                              if (quizQuestions[parseInt(idx)]?.correctIndex === chosen) {
                                correctCount++;
                              }
                            });
                            setScore(Object.keys(next).length > 0 ? correctCount : null);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold opacity-80 hover:opacity-100 hover:text-[var(--accent)] cursor-pointer shrink-0 transition-colors"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>حاول تاني</span>
                        </button>
                      )}
                    </div>

                    {slots.revealedSteps.length > 0 && (
                      <div
                        data-testid="quiz-worked-steps"
                        className="font-medium space-y-1.5"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {slots.revealedSteps.length === 1 ? (
                          <MathRenderer text={slots.revealedSteps[0]} />
                        ) : (
                          <ol className="space-y-1.5 list-decimal list-inside">
                            {slots.revealedSteps.map((step, stepIdx) => (
                              <li key={stepIdx} className="leading-relaxed">
                                <MathRenderer text={step} />
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}

                    {slots.useLegacyHintAsExplanation && (
                      <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        <MathRenderer text={q.hint.trim()} />
                      </div>
                    )}

                    {slots.revealedReference && (
                      <div
                        data-testid="quiz-reference-hint"
                        className={
                          slots.revealedSteps.length > 0
                            ? 'pt-1.5 border-t text-xs sm:text-[13px] leading-relaxed flex items-start gap-1.5'
                            : 'font-medium'
                        }
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: slots.revealedSteps.length > 0 ? 'var(--text-secondary)' : 'var(--text-primary)',
                        }}
                      >
                        {slots.revealedSteps.length > 0 && (
                          <span className="font-bold shrink-0" style={{ color: 'var(--accent-amber)' }}>
                            مرجع المراجعة:
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <MathRenderer text={slots.revealedReference} />
                        </div>
                      </div>
                    )}

                    {slots.showDefaultCorrectOptionFallback && (
                      <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        <span>{content.quizTab.defaultExplanationFormat.replace('{letter}', optionLabels[q.correctIndex])}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Prev / Next Navigation (Test Mode only) */}
                {quizMode === 'test' && (
                  <div className="flex items-center justify-between gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      disabled={qIdx <= 0}
                      onClick={() => {
                        const prevIdx = Math.max(0, qIdx - 1);
                        setCurrentQuestionIdx(prevIdx);
                        questionStartTimesRef.current[prevIdx] = Date.now();
                      }}
                      className="inline-flex items-center gap-1 px-3.5 min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <ChevronRight className="w-4 h-4" />
                      <span>السابق</span>
                    </button>

                    <span dir="ltr" className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {qIdx + 1} / {quizQuestions.length}
                    </span>

                    <button
                      type="button"
                      disabled={qIdx >= quizQuestions.length - 1}
                      onClick={() => {
                        const nextIdx = Math.min(quizQuestions.length - 1, qIdx + 1);
                        setCurrentQuestionIdx(nextIdx);
                        questionStartTimesRef.current[nextIdx] = Date.now();
                      }}
                      className="inline-flex items-center gap-1 px-3.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-opacity cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      <span>التالي</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              );
            });
          })()}

          {/* Final Result Summary Card (appears automatically when all questions are answered) */}
          {quizQuestions.length > 0 && Object.keys(userAnswers).length === quizQuestions.length && (() => {
            const finalCorrect = quizQuestions.reduce(
              (acc, item, idx) => acc + (userAnswers[idx] === item.correctIndex ? 1 : 0),
              0
            );
            const finalWrong = quizQuestions.length - finalCorrect;
            const pct = Math.round((finalCorrect / quizQuestions.length) * 100);
            const firstWrongIdx = quizQuestions.findIndex(
              (item, idx) => userAnswers[idx] !== item.correctIndex
            );
            const verdict =
              pct >= 90 ? 'مستوى ممتاز جدًا' : pct >= 75 ? 'أداء قوي ومشجع' : pct >= 50 ? 'كويس — راجع أخطاءك وهتقفلها' : 'محتاج مراجعة سريعة وهتظبط معاك';

            return (
              <div
                ref={summaryCardRef}
                className="rounded-2xl border p-5 sm:p-6 space-y-4 text-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: pct >= 75 ? 'var(--status-done)' : 'var(--accent)',
                  boxShadow: 'var(--card-shadow)',
                }}
              >
                <div className="space-y-1">
                  <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    ملخص نتيجتك
                  </div>
                  <div className="text-3xl sm:text-4xl font-black tabular-nums" style={{ color: pct >= 75 ? 'var(--status-done)' : 'var(--accent)' }}>
                    {finalCorrect} / {quizQuestions.length}
                  </div>
                  <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    {pct}% · {verdict}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 max-w-sm mx-auto text-xs font-bold">
                  <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}>
                    <div style={{ color: 'var(--status-done)' }} className="text-base font-black tabular-nums">{finalCorrect}</div>
                    <div style={{ color: 'var(--text-muted)' }}>صحيحة</div>
                  </div>
                  <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}>
                    <div style={{ color: 'var(--status-urgent)' }} className="text-base font-black tabular-nums">{finalWrong}</div>
                    <div style={{ color: 'var(--text-muted)' }}>خاطئة</div>
                  </div>
                  <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}>
                    <div style={{ color: 'var(--text-primary)' }} className="text-base font-black tabular-nums">
                      {savedHistory ? `${savedHistory.bestScore}/${savedHistory.total}` : `${finalCorrect}/${quizQuestions.length}`}
                    </div>
                    <div style={{ color: 'var(--text-muted)' }}>أعلى درجة</div>
                  </div>
                </div>

                {savedHistory && (
                  <p className="text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    اتحفظت النتيجة في جهازك · المحاولة رقم {savedHistory.attempts}
                  </p>
                )}

                <div className="space-y-2 pt-1">
                  {firstWrongIdx >= 0 && (
                    <div className="space-y-1">
                      <button
                        ref={diagnosisCtaRef}
                        type="button"
                        data-testid="exam-diagnosis-cta"
                        onClick={handleDiagnoseWeaknesses}
                        disabled={isDiagnosing}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl text-sm font-extrabold cursor-pointer transition-opacity disabled:opacity-60 hover:opacity-95 shadow-xs"
                        style={{
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-fg)',
                        }}
                      >
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>{isDiagnosing ? 'جاري التحليل...' : diagnosis ? 'إعادة تحليل نقاط ضعفي' : 'تحليل نقاط ضعفي'}</span>
                      </button>
                      {!diagnosis && !isDiagnosing && (
                        <p className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          تحديد ذكي لأهم نقط ضعفك من الكتاب والكشكول في ثواني
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetQuiz}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl border text-xs sm:text-sm font-bold cursor-pointer"
                      style={{
                        backgroundColor: firstWrongIdx >= 0 ? 'var(--bg-inset)' : 'var(--accent)',
                        borderColor: firstWrongIdx >= 0 ? 'var(--border-subtle)' : 'var(--accent)',
                        color: firstWrongIdx >= 0 ? 'var(--text-primary)' : 'var(--accent-fg)',
                      }}
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>إعادة الامتحان</span>
                    </button>
                    {firstWrongIdx >= 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuizMode('review');
                          setWrongOnlyFilter(true);
                          setRevealAllAnswers(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl border text-xs sm:text-sm font-bold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-inset)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span>مراجعة الأخطاء ({finalWrong})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Compact AI Weakness Diagnosis Panel */}
                {isDiagnosing && (
                  <div
                    className="mt-3 rounded-xl border p-4 text-right space-y-2.5 animate-pulse"
                    style={{ backgroundColor: 'var(--bg-inset)', borderColor: 'var(--border-subtle)' }}
                    dir="rtl"
                  >
                    <div className="h-3.5 w-2/3 rounded" style={{ backgroundColor: 'var(--border-subtle)' }} />
                    <div className="h-12 w-full rounded-lg" style={{ backgroundColor: 'var(--border-subtle)' }} />
                    <div className="h-12 w-full rounded-lg" style={{ backgroundColor: 'var(--border-subtle)' }} />
                  </div>
                )}

                {diagnosisError && !isDiagnosing && (
                  <div
                    className="mt-3 rounded-xl border px-3.5 py-2.5 text-right text-xs font-semibold"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--status-urgent) 8%, var(--bg-inset))',
                      borderColor: 'color-mix(in srgb, var(--status-urgent) 30%, var(--border-subtle))',
                      color: 'var(--status-urgent)',
                    }}
                    dir="rtl"
                  >
                    {diagnosisError}
                  </div>
                )}

                {diagnosis && !isDiagnosing && (
                  <div
                    className="mt-4 rounded-2xl border p-4 sm:p-5 text-right space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    dir="rtl"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-black" style={{ color: 'var(--text-primary)' }}>
                        <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span>نقاط ضعفك في الامتحان</span>
                      </div>
                      {diagnosis.grounded && (
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          مستند للكتاب والكشكول
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm font-semibold leading-relaxed" style={{ color: 'var(--text-secondary, var(--text-primary))' }}>
                      {diagnosis.summary}
                    </p>

                    <div className="space-y-2">
                      {diagnosis.weakPoints.map((wp, wIdx) => (
                        <div
                          key={`${wp.topic}-${wIdx}`}
                          className="rounded-xl border p-3 space-y-1.5"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-black shrink-0"
                                style={{
                                  backgroundColor: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                                  color: 'var(--accent)',
                                }}
                              >
                                {wIdx + 1}
                              </span>
                              <span className="text-xs sm:text-sm font-black" style={{ color: 'var(--text-primary)' }}>
                                {wp.topic}
                              </span>
                            </div>
                            {wp.chapterRef && (
                              <span
                                className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                                style={{
                                  backgroundColor: 'var(--bg-inset)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                {wp.chapterRef}
                              </span>
                            )}
                          </div>

                          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                            {wp.issue}
                          </p>
                          <p className="text-xs font-bold leading-relaxed" style={{ color: 'var(--status-done)' }}>
                            الصح: {wp.fix}
                          </p>

                          {wp.questionNumbers?.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              {wp.questionNumbers.map((qNum) => (
                                <button
                                  key={qNum}
                                  type="button"
                                  onClick={() => {
                                    setQuizMode('review');
                                    setWrongOnlyFilter(false);
                                    setRevealAllAnswers(true);
                                    const targetIdx = Math.max(0, Math.min(quizQuestions.length - 1, qNum - 1));
                                    setCurrentQuestionIdx(targetIdx);
                                    const el = quizCardRefs.current[targetIdx];
                                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  }}
                                  className="text-[11px] font-bold px-2 py-0.5 rounded-md border cursor-pointer tabular-nums"
                                  style={{
                                    borderColor: 'var(--border-subtle)',
                                    backgroundColor: 'var(--bg-inset)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  س {qNum}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {diagnosis.quickAction && (
                      <div
                        className="rounded-xl px-3 py-2 text-xs font-bold border"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--accent) 8%, var(--bg-surface))',
                          borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border-subtle))',
                          color: 'var(--text-primary)',
                        }}
                      >
                        الخطوة الجاية (5 دقايق): {diagnosis.quickAction}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
