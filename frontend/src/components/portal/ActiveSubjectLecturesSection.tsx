'use client';
import NumberTheoryExamMap from './NumberTheoryExamMap';
import StudentPoll from '@/components/StudentPoll';

import { navigateRtlTabs } from '@/lib/rtl-tabs';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronLeft,
  ClipboardCheck,
  Clock,
  FileText,
  ArrowLeft,
  ArrowUpLeft,
  GraduationCap,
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
  lecturesFailed: boolean;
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
  return title;
}

export default function ActiveSubjectLecturesSection({
  activeSubject,
  subjectLectures,
  displayedLectures,
  selectedDoctor,
  onSelectDoctor,
  isLoadingLectures,
  lecturesFailed,
  cohortMomentum,
  isGirls,
  isDark,
}: ActiveSubjectLecturesSectionProps) {
  const [activeSection, setActiveSection] = useState<'exam-night' | 'chapters' | 'term'>('exam-night');
  const [quizHistoryMap, setQuizHistoryMap] = useState<
    Record<string, { lastScore: number; bestScore: number; total: number; attempts: number }>
  >({});
  const userSelectedTabRef = useRef<string | null>(null);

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
    if (!subKey || userSelectedTabRef.current === subKey) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const modeParam = params.get('mode');
      if ((tabParam === 'chapters' || tabParam === 'videos' || modeParam === 'full') && hasSpecialtyVideos) {
        setActiveSection('chapters');
        userSelectedTabRef.current = subKey;
        return;
      }
      if ((tabParam === 'exam-night' || modeParam === 'rescue') && hasExamNight) {
        setActiveSection('exam-night');
        userSelectedTabRef.current = subKey;
        return;
      }
      if (tabParam === 'term' && hasTerm) {
        setActiveSection('term');
        userSelectedTabRef.current = subKey;
        return;
      }
    } catch {}

    if (hasExamNight) {
      setActiveSection('exam-night');
    } else if (!isLoadingLectures && hasSpecialtyVideos) {
      setActiveSection('chapters');
    } else if (!isLoadingLectures && allNonFailedLectures.length > 0) {
      setActiveSection('term');
    }
  }, [activeSubject?.id, hasExamNight, hasSpecialtyVideos, hasTerm, allNonFailedLectures.length, isLoadingLectures]);

  const todayISO = getCairoDateISO();
  const examDays = finalsSub ? daysUntil(finalsSub.examDate, todayISO) : null;
  const subjectBooks = getBooksForSubject(Number(activeSubject?.id));
  const hasQuickFiles = Boolean((finalsSub && finalsSub.files.length > 0) || subjectBooks.length > 0);
  const populatedDoctors = (activeSubject?.doctors || []).filter(
    (doc) => allTermLectures.some((l) => l.doctor === doc)
  );

  const ready = (lec: PortalLectureItem) =>
    lec.is_ready ?? (lec.status === 'completed' && (lec.study_resources_count || lec.assets_count) > 0);
  const practice = (lec: PortalLectureItem) =>
    lec.status === 'completed' && lec.has_quiz && !lec.has_audio && !lec.has_video && !lec.has_guide && !lec.has_flashcards;
  const termRows = populatedDoctors.length === 1 ? allTermLectures : filteredTermLectures;
  const start = (visibleSection === 'term' ? termRows : examNightLectures).find(ready);
  const firstVideo = visibleSection === 'chapters'
    ? finalsSub?.chapters.find(chapter => chapter.videos.length)?.videos[0]
    : undefined;
  const quiz = examNightLectures.find(lec => ready(lec) && practice(lec));
  const renderLectureRow = (
    lec: PortalLectureItem,
    displayNumber: number,
    variant: 'exam-night' | 'term'
  ) => {
    const isReady = ready(lec);
    const resourceCount =
      lec.study_resources_count !== undefined ? lec.study_resources_count : lec.assets_count;
    const isQuizOnly = practice(lec);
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
        className={`flex items-center gap-3 sm:gap-5 py-4 sm:py-5 transition-colors min-w-0 ${
          isReady ? 'hover:bg-[var(--bg-surface)]/70 active:opacity-90' : 'opacity-60'
        }`}
      >
        <div className="w-7 shrink-0 text-center font-num text-[17px] font-medium text-[var(--accent)]" dir="ltr">
          {isQuizOnly ? <ClipboardCheck size={19} className="mx-auto" /> : String(displayNumber).padStart(2, '0')}
        </div>

        {/* Title + single quiet metadata line */}
        <div className="min-w-0 flex-1 space-y-0.5">
          <h4
            className="text-[16px] sm:text-[17px] font-bold leading-[1.7] [overflow-wrap:anywhere] transition-colors group-hover:text-[var(--accent)]"
            style={{ color: 'var(--text-primary)' }}
          >
            {isExamCard ? lec.title.replace(/^ليلة الامتحان\s*[\(（][\d٠-٩]+[\)）]\s*[:：]\s*/, '') || lec.title : lec.title}
          </h4>
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] mt-1 font-medium"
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
    <section id="active-subject-lectures" className="grid items-start gap-5 lg:grid-cols-[35%_1fr] lg:gap-12">
      <aside className="min-w-0 lg:pe-9 lg:border-e lg:border-[var(--border-subtle)]">
        {finalsSub && examDays !== null && (
          <div className="flex flex-wrap items-center gap-x-3 text-[14px] font-semibold">
            <span className="flex items-center gap-2 font-bold text-[var(--accent)]">
              <span className="w-6 border-t-2"/>
              {examDays < 0 ? 'انتهى الامتحان' : examDays === 0 ? 'الامتحان اليوم' : examDays === 1 ? 'الامتحان بكرة' :
                examDays === 2 ? 'الامتحان بعد يومين' : `الامتحان بعد ${examDays} ${examDays <= 10 ? 'أيام' : 'يوم'}`}
            </span>
            <time dateTime={finalsSub.examDate} className="text-[var(--text-secondary)]">{formatArabicDateFull(finalsSub.examDate)}</time>
          </div>
        )}
        <h1 className="font-display font-bold text-[36px] sm:text-[46px] leading-[1.4] text-balance mt-3 [overflow-wrap:anywhere]">{activeSubject.name}</h1>
        <p className="text-[13px] text-[var(--text-muted)] select-none pointer-events-none">{activeSubject.canonicalDoctor || finalsSub?.doctor}</p>
        {firstVideo && finalsSub && visibleSection === 'chapters' && (
          <Link href={`/watch?s=${finalsSub.subjectId}&v=${encodeURIComponent(firstVideo.id)}`}
            className="inline-flex mt-4 lg:mt-6 items-center gap-4 min-h-[48px] px-5 rounded-lg text-[16px] font-bold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]">
            شاهد أول شرح <ArrowLeft size={19} />
          </Link>
        )}
        {start && visibleSection !== 'chapters' && (
          <div className="mt-4 lg:mt-6 flex items-center flex-wrap gap-x-5 gap-y-1">
            <Link href={`/lecture?id=${start.id}`} className="inline-flex items-center justify-center gap-4 min-h-[48px] px-5 rounded-lg text-[16px] font-bold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]">
              {practice(start) ? 'ابدأ التدريب' : visibleSection === 'term' ? 'ابدأ المذاكرة' : 'ابدأ المراجعة'} <ArrowLeft size={19} />
            </Link>
            {quiz && quiz.id !== start.id && (
              <Link href={`/lecture?id=${quiz.id}`} className="inline-flex items-center gap-2 min-h-[44px] text-[15px] font-bold text-[var(--accent)] hover:underline">
                <ClipboardCheck size={18} /> اختبر نفسك
              </Link>
            )}
          </div>
        )}
        {hasQuickFiles && (
          <div className="mt-4 lg:mt-8 border-t border-[var(--border-strong)] pt-2 lg:pt-4">
            <h2 className="hidden lg:block font-display text-[26px] font-bold mb-2">ملفات المادة</h2>
            <div className="flex flex-wrap justify-between gap-x-3 lg:flex-col lg:divide-y lg:divide-[var(--border-subtle)]">
              {finalsSub?.files.slice(0, 2).map((file) => {
                const label = getShortFileLabel(file.category, file.title);
                return (
                  <a
                    key={file.key}
                    href={file.url}
                    title={file.title}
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
                    className="inline-flex items-center gap-1.5 lg:gap-3 min-h-[44px] lg:min-h-[54px] text-[14px] lg:text-[15px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span><ArrowUpLeft className="hidden lg:block ms-auto" size={16} />
                  </a>
                );
              })}

              {subjectBooks.map((book) => {
                const bookLabel = subjectBooks.length > 1 ? book.shortLabel || 'كتاب' : 'الكتاب PDF';
                return (
                  <a
                    key={book.id}
                    href={book.url}
                    title={book.title}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 lg:gap-3 min-h-[44px] lg:min-h-[54px] text-[14px] lg:text-[15px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>{bookLabel}</span><ArrowUpLeft className="hidden lg:block ms-auto" size={16} />
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      <div className="min-w-0 space-y-3 min-h-[360px]">
        {Number(activeSubject.id) === 10 && <NumberTheoryExamMap />}
        <StudentPoll subject={Number(activeSubject.id)} />
        {availableTabs.length > 0 && (
          <div className="flex flex-wrap items-stretch gap-x-3 sm:gap-x-8 border-b border-[var(--border-strong)]" role="tablist" aria-label="أقسام المادة"
            onKeyDown={navigateRtlTabs}>
            {availableTabs.map(tab => (
              <button type="button" key={tab} role="tab" tabIndex={tab === visibleSection ? 0 : -1} aria-selected={tab === visibleSection}
                onClick={() => {
                  userSelectedTabRef.current = String(activeSubject?.id ?? '');
                  setActiveSection(tab);
                }}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 border-b-[3px] hover:text-[var(--accent)] border-transparent text-[14px] sm:text-[17px] font-bold text-[var(--text-muted)] aria-selected:text-[var(--accent)] aria-selected:border-[var(--accent)]">
                {tab === 'exam-night' ? 'ليالي الامتحان' : tab === 'chapters' ? 'شروحات يوتيوب' : 'الترم'}
                <span className="font-num text-[13px] min-w-6 px-1 rounded-md bg-[var(--bg-inset)]">{tab === 'exam-night' ? examNightLectures.length + (activeSubject.id === 3 ? 2 : 0) : tab === 'term' ? allTermLectures.length : specialtyVideoCount}</span>
              </button>
            ))}
          </div>
        )}

      {/* Doctor Tracks Switcher (term tab only, only when 2+ tracks actually have term lectures) */}
      {visibleSection === 'term' && populatedDoctors.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 pb-0.5">
          {populatedDoctors.map((doc) => {
            const isSelected = selectedDoctor === doc;
            const count = allTermLectures.filter((l) => l.doctor === doc).length;
            const track = getDoctorTrackDetails(activeSubject.name, doc);
            return (
              <button
                key={doc}
                aria-pressed={isSelected}
                type="button"
                onClick={() => onSelectDoctor(doc)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg text-[14px] font-bold border transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                  color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <span>{track.label}{track.label !== doc && ` · ${doc}`}</span>
                <span className="text-[12px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Editorial Connected Content Area */}
      {visibleSection === 'chapters' && finalsSub ? (
        <div className="[&_a_.truncate]:whitespace-normal [&_a_.truncate]:overflow-visible [&_a]:min-h-[44px]">
          <SubjectChaptersPlan subject={finalsSub} />
        </div>
      ) : isLoadingLectures && allNonFailedLectures.length === 0 ? (
        <div className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="min-h-[72px] py-4 px-3 animate-pulse flex items-center gap-3.5">
              <div className="w-6 h-4 rounded bg-gray-500/15 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded bg-gray-500/15" />
                <div className="h-3 w-1/3 rounded bg-gray-500/10" />
              </div>
            </div>
          ))}
        </div>
      ) : lecturesFailed && subjectLectures.length === 0 ? (
        <p role="alert" className="text-center py-12">تعذّر تحميل المحاضرات. حاول تاني بعد شوية.</p>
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
          <div className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
            {examNightLectures.map((lec, i) => renderLectureRow(lec, i + 1, 'exam-night'))}
          </div>

        </div>
      ) : termRows.length === 0 ? (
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
        <div className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
          {termRows.map((lec) => renderLectureRow(lec, lec.lecture_num, 'term'))}
        </div>
      )}

          {finalsSub && finalsSub.files.length > 2 && (
            <div className="pt-5 space-y-2">
              <div className="text-[17px] font-bold" style={{ color: 'var(--text-muted)' }}>
                ملفات ومراجعات إضافية PDF
              </div>
              <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                {finalsSub.files.slice(2).map((file) => (
                  <a
                    key={file.key}
                    href={file.url}
                    title={file.title}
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
                    className="inline-flex items-center gap-3 py-3 min-h-[48px] text-[15px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span>{file.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
      </div>
      {/* Keep unused persona vars referenced cleanly without visual noise */}
      <span className="hidden" data-persona={isGirls ? 'girls' : 'boys'} data-mode={isDark ? 'dark' : 'light'} />
    </section>
  );
}
