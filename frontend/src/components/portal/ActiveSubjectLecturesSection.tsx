'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronLeft,
  ClipboardCheck,
  Clock,
  FileText,
  Flame,
  GraduationCap,
  PlayCircle,
} from 'lucide-react';
import SubjectChaptersPlan from './SubjectChaptersPlan';
import content from '@/data/content.json';
import {
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
} from '@/data/finals-plan';
import { getBooksForSubject } from '@/data/full-books';
import { formatArabicDateFull } from '@/lib/finalsFormatters';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';
import { AcademicSubject } from '@/types/academic';
import { getDoctorTrackDetails, splitLecturesBySection } from '@/lib/subjectMeta';
import { PortalLectureItem, CohortMomentumMap } from '@/hooks/usePortalCatalog';

interface ActiveSubjectLecturesSectionProps {
  activeSubject: AcademicSubject;
  subjectLectures: PortalLectureItem[];
  displayedLectures: PortalLectureItem[];
  selectedDoctor: string;
  onSelectDoctor: (doc: string) => void;
  isLoadingLectures: boolean;
  cohortMomentum: CohortMomentumMap;
  isGirls: boolean;
  isDark: boolean;
  onOpenExamBuilder?: () => void;
  onOpenFormulaSheet?: () => void;
  onOpenHurdles?: () => void;
  onOpenRecoveryPlanner?: () => void;
  onOpenFocusAmbience?: () => void;
  onOpenMathScratchpad?: () => void;
  onOpenStudentBinder?: () => void;
}

function getShortFileLabel(category: string, title: string): string {
  if (category === 'zatouna') return 'الزتونة PDF';
  if (category === 'exam') {
    if (title.includes('ميد')) return 'امتحان الميد';
    return 'امتحان محلول';
  }
  if (category === 'guide') return 'دليل تقفيل';
  return title.length > 22 ? title.slice(0, 22).trim() + '…' : title;
}

export default function ActiveSubjectLecturesSection({
  activeSubject,
  subjectLectures,
  displayedLectures,
  selectedDoctor,
  onSelectDoctor,
  isLoadingLectures,
  cohortMomentum,
  isGirls,
  isDark,
}: ActiveSubjectLecturesSectionProps) {
  const [activeSection, setActiveSection] = useState<'exam-night' | 'chapters' | 'term'>('exam-night');
  const [quizHistoryMap, setQuizHistoryMap] = useState<
    Record<string, { lastScore: number; bestScore: number; total: number; attempts: number }>
  >({});
  const autoSwitchedForRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('bsu_quiz_history_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') setQuizHistoryMap(parsed);
      }
    } catch {}
  }, [activeSubject?.id]);

  // Compute exam-night lectures from ALL subjectLectures so multi-doctor filters
  // (e.g. د/ مروة vs د/ وليد) never hide shared exam-night reviews.
  const allNonFailedLectures = subjectLectures.filter((l) => l.status !== 'failed');
  const { examNightLectures, termLectures: allTermLectures } = splitLecturesBySection(allNonFailedLectures);
  const { termLectures: filteredTermLectures } = splitLecturesBySection(displayedLectures);
  const finalsSub = getFinalsSubjectById(Number(activeSubject?.id));
  const hasExamNight = examNightLectures.length > 0 || activeSubject.id === 3;
  const hasSpecialtyVideos = Boolean(
    finalsSub &&
      finalsSub.category === 'specialty' &&
      finalsSub.chapters.some((c) => c.videos.length > 0)
  );
  const specialtyVideoCount =
    hasSpecialtyVideos && finalsSub
      ? finalsSub.chapters.reduce((sum, c) => sum + c.videos.length, 0)
      : 0;
  const hasTerm = allTermLectures.length > 0;
  const availableTabs: Array<'exam-night' | 'chapters' | 'term'> = [
    ...(hasExamNight ? (['exam-night'] as const) : []),
    ...(hasSpecialtyVideos ? (['chapters'] as const) : []),
    ...(hasTerm ? (['term'] as const) : []),
  ];
  const visibleSection: 'exam-night' | 'chapters' | 'term' = availableTabs.includes(activeSection)
    ? activeSection
    : availableTabs[0] || 'term';

  // Smart default + deep-link support (?tab=chapters or ?mode=full from legacy /finals/subject redirects)
  useEffect(() => {
    const subKey = String(activeSubject?.id ?? '');
    if (!subKey) return;
    if (autoSwitchedForRef.current !== subKey) {
      try {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get('tab');
        const modeParam = params.get('mode');
        if ((tabParam === 'chapters' || tabParam === 'videos' || modeParam === 'full') && hasSpecialtyVideos) {
          setActiveSection('chapters');
          autoSwitchedForRef.current = subKey;
          return;
        }
        if ((tabParam === 'exam-night' || modeParam === 'rescue') && hasExamNight) {
          setActiveSection('exam-night');
          autoSwitchedForRef.current = subKey;
          return;
        }
        if (tabParam === 'term' && hasTerm) {
          setActiveSection('term');
          autoSwitchedForRef.current = subKey;
          return;
        }
      } catch {}

      if (hasExamNight) {
        setActiveSection('exam-night');
        autoSwitchedForRef.current = subKey;
      } else if (hasSpecialtyVideos) {
        setActiveSection('chapters');
        autoSwitchedForRef.current = subKey;
      } else if (!isLoadingLectures && allNonFailedLectures.length > 0) {
        setActiveSection('term');
        autoSwitchedForRef.current = subKey;
      }
    }
  }, [activeSubject?.id, hasExamNight, hasSpecialtyVideos, hasTerm, allNonFailedLectures.length, isLoadingLectures]);

  const todayISO = getCairoDateISO();
  const examDays = finalsSub ? daysUntil(finalsSub.examDate, todayISO) : null;
  const isUrgent = examDays !== null && examDays >= 0 && examDays <= 3;
  const subjectBooks = getBooksForSubject(Number(activeSubject?.id));
  const hasQuickFiles = Boolean((finalsSub && finalsSub.files.length > 0) || subjectBooks.length > 0);
  const populatedDoctors = (activeSubject?.doctors || []).filter(
    (doc) => allTermLectures.some((l) => l.doctor === doc)
  );

  const renderLectureRow = (
    lec: PortalLectureItem,
    displayNumber: number,
    variant: 'exam-night' | 'term'
  ) => {
    const isReady =
      lec.is_ready !== undefined
        ? lec.is_ready
        : lec.status === 'completed' && (lec.study_resources_count || lec.assets_count) > 0;
    const resourceCount =
      lec.study_resources_count !== undefined ? lec.study_resources_count : lec.assets_count;
    const isQuizOnly =
      lec.status === 'completed' &&
      Boolean(lec.has_quiz) &&
      !lec.has_audio &&
      !lec.has_video &&
      !lec.has_guide &&
      !lec.has_flashcards;
    const isVideoSeries =
      lec.status === 'completed' &&
      !lec.has_audio &&
      !lec.has_quiz &&
      !lec.has_guide &&
      !lec.has_flashcards;
    const isExamCard = variant === 'exam-night';
    const mInfo = cohortMomentum[lec.id] || cohortMomentum[String(lec.id)];
    const activityCount = mInfo?.weekly_activity_count ?? 0;
    const qHist = quizHistoryMap[String(lec.id)];

    let metaLabel = 'قيد التجهيز';
    if (isReady) {
      if (isQuizOnly) metaLabel = 'امتحان تفاعلي · تصحيح فوري';
      else if (isVideoSeries) metaLabel = lec.has_video ? 'فيديو + ملفات' : 'ملفات متاحة';
      else if (resourceCount >= 5) metaLabel = 'مكتملة (5/5)';
      else metaLabel = `${resourceCount}/5 مصادر`;
    }

    const rowBody = (
      <div
        className={`flex items-center gap-3.5 py-3.5 px-3 transition-colors min-w-0 rounded-lg ${
          isReady ? 'hover:bg-[var(--bg-surface)]/70 active:opacity-90' : 'opacity-60'
        }`}
      >
        {/* Clean typographic index number (no heavy gray box) */}
        <div
          className="w-7 flex items-center justify-center shrink-0 font-mono font-bold text-xs sm:text-sm tabular-nums"
          style={{
            color: isQuizOnly
              ? 'var(--status-warn)'
              : isExamCard
              ? 'var(--accent)'
              : 'var(--text-muted)',
          }}
          dir="ltr"
        >
          {isQuizOnly ? (
            <ClipboardCheck className="w-4 h-4" />
          ) : isExamCard ? (
            <Flame className="w-4 h-4" />
          ) : (
            String(displayNumber).padStart(2, '0')
          )}
        </div>

        {/* Title + single quiet metadata line */}
        <div className="min-w-0 flex-1 space-y-0.5">
          <h4
            className="text-sm sm:text-[15px] font-bold leading-snug line-clamp-2 transition-colors group-hover:text-[var(--accent)]"
            style={{ color: 'var(--text-primary)' }}
          >
            {lec.title}
          </h4>
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] sm:text-xs font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            <span className={isQuizOnly ? 'font-bold' : ''} style={isQuizOnly ? { color: 'var(--status-warn)' } : undefined}>
              {metaLabel}
            </span>
            {qHist && (
              <>
                <span className="opacity-45">·</span>
                <span className="font-bold tabular-nums" style={{ color: 'var(--status-done)' }}>
                  ✓ {qHist.lastScore}/{qHist.total}
                </span>
              </>
            )}
            {activityCount > 0 && (
              <>
                <span className="opacity-45">·</span>
                <span className="tabular-nums">{activityCount} تفاعل</span>
              </>
            )}
          </div>
        </div>

        {/* Subtle affordance */}
        {isReady ? (
          <ChevronLeft
            className="w-4 h-4 shrink-0 opacity-45 group-hover:opacity-100 group-hover:-translate-x-0.5 transition-all"
            style={{ color: 'var(--text-muted)' }}
          />
        ) : (
          <Clock className="w-4 h-4 shrink-0 opacity-50" style={{ color: 'var(--text-muted)' }} />
        )}
      </div>
    );

    if (!isReady) {
      return <div key={lec.id}>{rowBody}</div>;
    }

    return (
      <Link key={lec.id} href={`/lecture?id=${lec.id}`} className="block group min-w-0">
        {rowBody}
      </Link>
    );
  };

  return (
    <section id="active-subject-lectures" className="scroll-mt-16 space-y-4">
      {/* Flat Exam Meta + Side-by-Side Quick PDF Bar (no outer card wrapper) */}
      {(finalsSub || hasQuickFiles) && (
        <div
          className="pb-3 border-b space-y-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {finalsSub && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0" style={{ color: 'var(--text-secondary)' }}>
                <span className="font-bold truncate">{finalsSub.doctor}</span>
                <span className="opacity-40">·</span>
                <span className="shrink-0">{formatArabicDateFull(finalsSub.examDate)}</span>
              </div>
              {examDays !== null && (
                <span
                  className="px-2 py-0.5 rounded-full font-extrabold text-[11px] sm:text-[12px] tabular-nums shrink-0"
                  style={{
                    backgroundColor: isUrgent ? 'var(--status-urgent-bg)' : 'var(--bg-inset)',
                    color: isUrgent ? 'var(--status-urgent)' : 'var(--text-secondary)',
                  }}
                >
                  {examDays > 0 ? `باقي ${examDays} يوم` : examDays === 0 ? 'الامتحان اليوم' : 'انتهى'}
                </span>
              )}
            </div>
          )}

          {hasQuickFiles && (
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2">
              {finalsSub?.files.slice(0, 2).map((file) => {
                const label = getShortFileLabel(file.category, file.title);
                const isZatouna = file.category === 'zatouna';
                return (
                  <a
                    key={file.key}
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackFinalsActivity('finals_pdf_open', {
                        subjectId: finalsSub.subjectId,
                        fileKey: file.key,
                        category: file.category,
                        source: 'subject_page_compact',
                      })
                    }
                    className="inline-flex items-center justify-center gap-1 px-2 sm:px-3 min-h-[36px] rounded-[8px] border text-[11.5px] sm:text-xs font-bold transition-opacity hover:opacity-85 min-w-0"
                    style={{
                      backgroundColor: isZatouna ? 'var(--accent-soft)' : 'var(--bg-inset)',
                      borderColor: isZatouna ? 'var(--accent)' : 'var(--border-strong)',
                      color: isZatouna ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </a>
                );
              })}

              {subjectBooks.map((book) => {
                const bookLabel = subjectBooks.length > 1 ? book.shortLabel || 'كتاب' : 'الكتاب PDF';
                return (
                  <a
                    key={book.id}
                    href={book.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2 sm:px-3 min-h-[36px] rounded-[8px] border text-[11.5px] sm:text-xs font-semibold transition-colors hover:border-[var(--border-strong)] min-w-0"
                    style={{
                      backgroundColor: 'transparent',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{bookLabel}</span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Unified Segmented Tab Switcher (Exam-Night | Chapters Plan | Term) */}
      {availableTabs.length > 1 && (
        <div
          className={`p-1 rounded-xl grid gap-1 ${
            availableTabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
          }`}
          style={{
            backgroundColor: 'var(--bg-inset)',
          }}
          role="tablist"
          aria-label="أقسام المادة"
        >
          {hasExamNight && (
            <button
              type="button"
              role="tab"
              aria-selected={visibleSection === 'exam-night'}
              onClick={() => setActiveSection('exam-night')}
              className="min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 rounded-lg text-[11.5px] sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
              style={{
                backgroundColor: visibleSection === 'exam-night' ? 'var(--bg-surface)' : 'transparent',
                color: visibleSection === 'exam-night' ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: visibleSection === 'exam-night' ? 'var(--card-shadow)' : 'none',
              }}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" style={{ color: visibleSection === 'exam-night' ? 'var(--accent)' : undefined }} />
              <span>ليالي الامتحان</span>
              <span className="text-[11px] opacity-70 tabular-nums">
                {examNightLectures.length + (activeSubject.id === 3 ? 2 : 0)}
              </span>
            </button>
          )}
          {hasSpecialtyVideos && finalsSub && (
            <button
              type="button"
              role="tab"
              aria-selected={visibleSection === 'chapters'}
              onClick={() => setActiveSection('chapters')}
              className="min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 rounded-lg text-[11.5px] sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
              style={{
                backgroundColor: visibleSection === 'chapters' ? 'var(--bg-surface)' : 'transparent',
                color: visibleSection === 'chapters' ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: visibleSection === 'chapters' ? 'var(--card-shadow)' : 'none',
              }}
            >
              <PlayCircle className="w-3.5 h-3.5 shrink-0" style={{ color: visibleSection === 'chapters' ? 'var(--accent)' : undefined }} />
              <span>شروحات يوتيوب</span>
              <span className="text-[11px] opacity-70 tabular-nums">
                {specialtyVideoCount}
              </span>
            </button>
          )}
          {hasTerm && (
            <button
              type="button"
              role="tab"
              aria-selected={visibleSection === 'term'}
              onClick={() => setActiveSection('term')}
              className="min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 rounded-lg text-[11.5px] sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
              style={{
                backgroundColor: visibleSection === 'term' ? 'var(--bg-surface)' : 'transparent',
                color: visibleSection === 'term' ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: visibleSection === 'term' ? 'var(--card-shadow)' : 'none',
              }}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>الترم</span>
              <span className="text-[11px] opacity-70 tabular-nums">
                {allTermLectures.length}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Doctor Tracks Switcher (term tab only, only when 2+ tracks actually have term lectures) */}
      {visibleSection === 'term' && populatedDoctors.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
          {populatedDoctors.map((doc) => {
            const isSelected = selectedDoctor === doc;
            const count = allTermLectures.filter((l) => l.doctor === doc).length;
            const track = getDoctorTrackDetails(activeSubject.name, doc);
            return (
              <button
                key={doc}
                type="button"
                onClick={() => onSelectDoctor(doc)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl text-xs font-bold border transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                  color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <span>{track.label}</span>
                <span className="text-[12px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Editorial Connected Content Area */}
      {visibleSection === 'chapters' && finalsSub ? (
        <SubjectChaptersPlan subject={finalsSub} />
      ) : isLoadingLectures && allNonFailedLectures.length === 0 ? (
        <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="py-4 px-3 animate-pulse flex items-center gap-3.5">
              <div className="w-6 h-4 rounded bg-gray-500/15 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded bg-gray-500/15" />
                <div className="h-3 w-1/3 rounded bg-gray-500/10" />
              </div>
            </div>
          ))}
        </div>
      ) : allNonFailedLectures.length === 0 ? (
        <div
          className="text-center py-12 px-4 rounded-2xl border border-dashed"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <GraduationCap className="w-7 h-7 mx-auto mb-2 opacity-50" style={{ color: 'var(--text-muted)' }} />
          <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            {content.lecturesSection.emptyTitle}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {content.lecturesSection.emptySubtitle}
          </p>
        </div>
      ) : visibleSection === 'exam-night' ? (
        <div className="space-y-3">
          {activeSubject.id === 3 && (
            <div className="space-y-2.5">
              <Link
                href="/finals/grader"
                className="group relative flex items-center gap-3 px-3.5 min-h-[70px] py-2.5 rounded-xl border border-r-2 transition-colors hover:border-[var(--accent)]"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  borderRightColor: 'var(--accent)',
                }}
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <ClipboardCheck className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 text-right">
                  <div
                    className="text-sm font-extrabold leading-snug line-clamp-2"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    الامتحان التجريبي المحاكي (نموذج أ) — مصحح AI بالصور
                  </div>
                  <div className="text-[12px] font-bold" style={{ color: 'var(--accent)' }}>
                    45 درجة · صوّر خط إيدك وخُد التصحيح فوراً
                  </div>
                </div>
                <ChevronLeft
                  className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5"
                  style={{ color: 'var(--accent)' }}
                />
              </Link>

              <Link
                href="/finals/microteaching/cards"
                className="group relative flex items-center gap-3 px-3.5 min-h-[70px] py-2.5 rounded-xl border border-r-2 transition-colors hover:border-[var(--accent)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  borderRightColor: 'var(--accent)',
                }}
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-inset)',
                    color: 'var(--accent)',
                  }}
                >
                  <FileText className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 text-right">
                  <div
                    className="text-sm font-extrabold leading-snug line-clamp-2"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    بطاقات الملاحظة المقررة + الاسطمبة الذهبية
                  </div>
                  <div className="text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    الـ 5 بطاقات بمقياس (٣ جيد – ٢ متوسط – ١ ضعيف) + تحضير متباينة المثلث + وضع التسميع
                  </div>
                </div>
                <ChevronLeft
                  className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5"
                  style={{ color: 'var(--text-muted)' }}
                />
              </Link>
            </div>
          )}
          <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {examNightLectures.map((lec, i) => renderLectureRow(lec, i + 1, 'exam-night'))}
          </div>

          {finalsSub && finalsSub.files.length > 2 && (
            <div className="pt-1 space-y-1.5">
              <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                ملفات ومراجعات إضافية PDF
              </div>
              <div className="flex flex-wrap gap-1.5">
                {finalsSub.files.slice(2).map((file) => (
                  <a
                    key={file.key}
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackFinalsActivity('finals_pdf_open', {
                        subjectId: finalsSub.subjectId,
                        fileKey: file.key,
                        category: file.category,
                        source: 'subject_page_extra',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-[8px] border text-xs font-semibold transition-colors hover:border-[var(--border-strong)]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span>{file.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : filteredTermLectures.length === 0 ? (
        <div
          className="text-center py-10 px-4 rounded-2xl border border-dashed"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            {selectedDoctor.includes('ايه')
              ? 'السكاشن العملية (د/ آية) — جاري التجهيز'
              : content.lecturesSection.emptyTitle}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {filteredTermLectures.map((lec) => renderLectureRow(lec, lec.lecture_num, 'term'))}
        </div>
      )}

      {/* Keep unused persona vars referenced cleanly without visual noise */}
      <span className="hidden" data-persona={isGirls ? 'girls' : 'boys'} data-mode={isDark ? 'dark' : 'light'} />
    </section>
  );
}
