'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronLeft,
  Clock,
  FileText,
  GraduationCap,
} from 'lucide-react';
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
  onOpenExamBuilder: () => void;
  onOpenFormulaSheet: () => void;
  onOpenHurdles: () => void;
  onOpenRecoveryPlanner: () => void;
  onOpenFocusAmbience: () => void;
  onOpenMathScratchpad: () => void;
  onOpenStudentBinder: () => void;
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
  onOpenExamBuilder,
  onOpenFormulaSheet,
  onOpenHurdles,
  onOpenRecoveryPlanner,
  onOpenFocusAmbience,
  onOpenMathScratchpad,
  onOpenStudentBinder,
}: ActiveSubjectLecturesSectionProps) {
  const [activeSection, setActiveSection] = useState<'exam-night' | 'term'>('exam-night');
  const autoSwitchedForRef = useRef<string | null>(null);

  // Compute exam-night lectures from ALL subjectLectures so multi-doctor filters
  // (e.g. د/ مروة vs د/ وليد) never hide shared exam-night reviews.
  const allNonFailedLectures = subjectLectures.filter((l) => l.status !== 'failed');
  const { examNightLectures, termLectures: allTermLectures } = splitLecturesBySection(allNonFailedLectures);
  const { termLectures: filteredTermLectures } = splitLecturesBySection(displayedLectures);
  const hasBothSections = examNightLectures.length > 0 && allTermLectures.length > 0;
  const visibleSection: 'exam-night' | 'term' = hasBothSections
    ? activeSection
    : examNightLectures.length > 0
    ? 'exam-night'
    : 'term';

  // Smart default: land on exam-night once per subject as soon as its lectures load
  useEffect(() => {
    const subKey = String(activeSubject?.id ?? '');
    if (!subKey) return;
    if (autoSwitchedForRef.current !== subKey) {
      if (examNightLectures.length > 0) {
        setActiveSection('exam-night');
        autoSwitchedForRef.current = subKey;
      } else if (!isLoadingLectures && allNonFailedLectures.length > 0) {
        setActiveSection('term');
        autoSwitchedForRef.current = subKey;
      }
    }
  }, [activeSubject?.id, examNightLectures.length, allNonFailedLectures.length, isLoadingLectures]);

  const finalsSub = getFinalsSubjectById(Number(activeSubject?.id));
  const todayISO = getCairoDateISO();
  const examDays = finalsSub ? daysUntil(finalsSub.examDate, todayISO) : null;
  const isUrgent = examDays !== null && examDays >= 0 && examDays <= 3;
  const subjectBooks = getBooksForSubject(Number(activeSubject?.id));
  const hasQuickFiles = Boolean((finalsSub && finalsSub.files.length > 0) || subjectBooks.length > 0);

  const studyTools = [
    { onClick: onOpenExamBuilder, emoji: '⚡', label: 'محاكي الامتحانات' },
    { onClick: onOpenFormulaSheet, emoji: '📐', label: 'كشكول القوانين' },
    { onClick: onOpenHurdles, emoji: '🎯', label: 'أصعب الفخاخ' },
    { onClick: onOpenRecoveryPlanner, emoji: '📅', label: 'خطة الإنقاذ' },
    { onClick: onOpenFocusAmbience, emoji: '🧘', label: 'ركن التركيز' },
    { onClick: onOpenMathScratchpad, emoji: '✏️', label: 'مسودة الرياضيات' },
    { onClick: onOpenStudentBinder, emoji: '📌', label: 'كشكول ملاحظاتي' },
  ];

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

    let metaLabel = 'قيد التجهيز';
    if (isReady) {
      if (isQuizOnly) metaLabel = 'امتحان تفاعلي · تصحيح فوري';
      else if (isVideoSeries) metaLabel = lec.has_video ? 'فيديو + ملفات' : 'ملفات متاحة';
      else if (resourceCount >= 5) metaLabel = 'مكتملة (5/5)';
      else metaLabel = `${resourceCount}/5 مصادر`;
    }

    const rowBody = (
      <div
        className={`flex items-center gap-3 p-3 sm:p-3.5 rounded-2xl border transition-colors min-w-0 ${
          isReady ? 'hover:border-[var(--border-strong)] active:opacity-90' : 'opacity-65'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Crisp compact icon/number tile */}
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-extrabold text-sm tabular-nums border"
          style={{
            backgroundColor: isQuizOnly
              ? 'var(--status-warn-bg)'
              : isExamCard
              ? 'var(--accent-soft)'
              : 'var(--bg-inset)',
            borderColor: isQuizOnly
              ? 'transparent'
              : isExamCard
              ? 'var(--accent)'
              : 'var(--border-subtle)',
            color: isQuizOnly
              ? 'var(--status-warn)'
              : isExamCard
              ? 'var(--accent)'
              : 'var(--text-primary)',
          }}
        >
          {isQuizOnly ? '📝' : isExamCard ? '🔥' : displayNumber}
        </div>

        {/* Title + single quiet metadata line */}
        <div className="min-w-0 flex-1 space-y-0.5">
          <h4
            className="text-sm sm:text-[15px] font-bold leading-snug line-clamp-2"
            style={{ color: 'var(--text-primary)' }}
          >
            {lec.title}
          </h4>
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            <span className={isQuizOnly ? 'font-bold' : ''} style={isQuizOnly ? { color: 'var(--status-warn)' } : undefined}>
              {metaLabel}
            </span>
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
            className="w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100 group-hover:-translate-x-0.5 transition-all"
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
      {/* Compact Exam Meta + Quick PDF Bar */}
      {(finalsSub || hasQuickFiles) && (
        <div
          className="rounded-2xl border p-3 sm:p-4 space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {finalsSub && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0" style={{ color: 'var(--text-secondary)' }}>
                <span className="font-bold truncate">{finalsSub.doctor}</span>
                <span className="opacity-40">·</span>
                <span className="shrink-0">{formatArabicDateFull(finalsSub.examDate)}</span>
              </div>
              {examDays !== null && (
                <span
                  className="px-2.5 py-0.5 rounded-lg font-extrabold text-[11px] tabular-nums shrink-0"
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
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 -mx-0.5 px-0.5" style={{ scrollbarWidth: 'none' }}>
              {finalsSub?.files.slice(0, 2).map((file) => (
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
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
                  style={{
                    backgroundColor: file.category === 'zatouna' ? 'var(--accent-soft)' : 'var(--bg-inset)',
                    borderColor: file.category === 'zatouna' ? 'var(--accent)' : 'var(--border-subtle)',
                    color: file.category === 'zatouna' ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>{getShortFileLabel(file.category, file.title)}</span>
                </a>
              ))}

              {subjectBooks.map((book) => (
                <a
                  key={book.id}
                  href={book.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
                  style={{
                    backgroundColor: 'var(--bg-inset)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>📘</span>
                  <span>{subjectBooks.length > 1 ? book.shortLabel || 'كتاب' : `الكتاب PDF`}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Segmented 2-Tab Switcher (Exam-Night vs Term) */}
      {hasBothSections && (
        <div
          className="p-1 rounded-2xl border grid grid-cols-2 gap-1"
          style={{
            backgroundColor: 'var(--bg-inset)',
            borderColor: 'var(--border-subtle)',
          }}
          role="tablist"
          aria-label="أقسام المادة"
        >
          <button
            type="button"
            role="tab"
            aria-selected={visibleSection === 'exam-night'}
            onClick={() => setActiveSection('exam-night')}
            className="min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-2"
            style={{
              backgroundColor: visibleSection === 'exam-night' ? 'var(--accent)' : 'transparent',
              color: visibleSection === 'exam-night' ? 'var(--accent-fg)' : 'var(--text-secondary)',
            }}
          >
            <span>🔥 ليالي الامتحانات</span>
            <span
              className="text-[11px] px-1.5 py-0.5 rounded-md tabular-nums"
              style={{
                backgroundColor: visibleSection === 'exam-night' ? 'rgba(0,0,0,0.16)' : 'var(--bg-surface)',
                color: visibleSection === 'exam-night' ? 'var(--accent-fg)' : 'var(--text-muted)',
              }}
            >
              {examNightLectures.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={visibleSection === 'term'}
            onClick={() => setActiveSection('term')}
            className="min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-2"
            style={{
              backgroundColor: visibleSection === 'term' ? 'var(--bg-surface)' : 'transparent',
              color: visibleSection === 'term' ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: visibleSection === 'term' ? 'var(--card-shadow)' : 'none',
            }}
          >
            <span>📚 محاضرات الترم</span>
            <span
              className="text-[11px] px-1.5 py-0.5 rounded-md tabular-nums"
              style={{
                backgroundColor: visibleSection === 'term' ? 'var(--bg-inset)' : 'var(--bg-surface)',
                color: 'var(--text-muted)',
              }}
            >
              {allTermLectures.length}
            </span>
          </button>
        </div>
      )}

      {/* Doctor Tracks Switcher (term tab only, multi-doctor subjects only) */}
      {visibleSection === 'term' && activeSubject?.doctors && activeSubject.doctors.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
          {activeSubject.doctors.map((doc) => {
            const isSelected = selectedDoctor === doc;
            const count = subjectLectures.filter((l) => l.doctor === doc).length;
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
                <span className="text-[11px] opacity-75 tabular-nums">
                  {count > 0 ? count : 'قريباً'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal-Premium Lecture List / Grid */}
      {isLoadingLectures && allNonFailedLectures.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-[72px] rounded-2xl border animate-pulse"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            />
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
          {examNightLectures.map((lec, i) => renderLectureRow(lec, i + 1, 'exam-night'))}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
          {filteredTermLectures.map((lec) => renderLectureRow(lec, lec.lecture_num, 'term'))}
        </div>
      )}

      {/* Quiet Collapsible Study Tools Drawer (keeps all 7 tools accessible without clutter) */}
      <details
        className="group rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <summary
          className="flex items-center justify-between gap-2 px-4 py-3 text-xs sm:text-sm font-bold cursor-pointer select-none list-none"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="flex items-center gap-2">
            <span>🛠️</span>
            <span>أدوات المذاكرة</span>
            <span className="text-[11px] font-semibold opacity-65 tabular-nums">(7)</span>
          </span>
          <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180 opacity-65" />
        </summary>
        <div
          className="px-3 pb-3 pt-2 border-t flex flex-wrap items-center gap-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {studyTools.map((tool) => (
            <button
              key={tool.label}
              type="button"
              onClick={tool.onClick}
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span>{tool.emoji}</span>
              <span>{tool.label}</span>
            </button>
          ))}
        </div>
      </details>

      {/* Keep unused persona vars referenced cleanly without visual noise */}
      <span className="hidden" data-persona={isGirls ? 'girls' : 'boys'} data-mode={isDark ? 'dark' : 'light'} />
    </section>
  );
}
