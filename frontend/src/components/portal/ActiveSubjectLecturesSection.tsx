'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Headphones,
  Video,
  HelpCircle,
  FileText,
  Layers,
  Play,
  GraduationCap,
  Clock,
} from 'lucide-react';
import content from '@/data/content.json';
import StaplePin3D from '@/components/StaplePin3D';
import SubjectFinalsPackStrip from '@/components/finals/SubjectFinalsPackStrip';
import { getBooksForSubject } from '@/data/full-books';
import { AcademicSubject } from '@/types/academic';
import { SUBJECT_THEME_STYLES, getDoctorTrackDetails, splitLecturesBySection } from '@/lib/subjectMeta';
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
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<'exam-night' | 'term'>('exam-night');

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

  // Reset active section when switching subjects so each subject opens cleanly
  useEffect(() => {
    const { examNightLectures: ex } = splitLecturesBySection(
      subjectLectures.filter((l) => l.status !== 'failed')
    );
    setActiveSection(ex.length > 0 ? 'exam-night' : 'term');
  }, [activeSubject?.id]);

  const baseActiveConfig = SUBJECT_THEME_STYLES[activeSubject?.name || ''] || {
    charm: '🎀',
    badgeTag: 'مقرر دراسي 🌸',
    darkBadge: 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-sm shadow-rose-950/60',
    lightBadge: 'bg-rose-100 text-rose-700 border-rose-200',
    glowColor: '#FB7185',
    boysCharm: '',
    boysBadgeTag: 'مقرر دراسي',
    boysDarkBadge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm shadow-cyan-950/60',
    boysLightBadge: 'bg-cyan-100 text-cyan-800 border-cyan-200',
    boysGlowColor: '#06B6D4',
  };
  const activeSubjectConfig =
    activeSubject?.theme_config && typeof activeSubject.theme_config === 'object'
      ? { ...baseActiveConfig, ...activeSubject.theme_config }
      : baseActiveConfig;
  const activeSubjectCharm = isGirls ? activeSubjectConfig.charm : activeSubjectConfig.boysCharm;
  const activeSubjectGlow = isGirls ? activeSubjectConfig.glowColor : activeSubjectConfig.boysGlowColor;
  const activeSubjectDarkBadge = isGirls ? activeSubjectConfig.darkBadge : activeSubjectConfig.boysDarkBadge;
  const activeSubjectLightBadge = isGirls ? activeSubjectConfig.lightBadge : activeSubjectConfig.boysLightBadge;

  return (
    <section
      id="active-subject-lectures"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
      className="scroll-mt-20 p-3.5 sm:p-8 rounded-2xl sm:rounded-3xl border transition-colors"
    >
      <SubjectFinalsPackStrip subjectId={Number(activeSubject?.id)} />
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="relative w-12 h-12 shrink-0">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center text-2xl shadow-sm select-none leading-none ${
                isDark ? activeSubjectDarkBadge : activeSubjectLightBadge
              }`}
            >
              <span className="flex items-center justify-center">{activeSubject?.icon || '📐'}</span>
            </div>
            {isGirls && activeSubjectCharm && (
              <div
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full border shadow-sm flex items-center justify-center text-[11px] select-none leading-none pointer-events-none"
                style={{
                  backgroundColor: isDark ? '#28162F' : '#FFFFFF',
                  borderColor: isDark ? `${activeSubjectGlow}80` : '#F2CBD5',
                }}
              >
                {activeSubjectCharm}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: activeSubjectGlow }}>
                {isGirls ? '🌸 المادة اللي اخترتيها يا شطورة' : 'المقرر المختار'}
              </span>
              {activeSubject?.canonicalDoctor && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: isDark ? `${activeSubjectGlow}20` : `${activeSubjectGlow}15`,
                    borderColor: `${activeSubjectGlow}45`,
                    color: activeSubjectGlow,
                  }}
                >
                  {activeSubject.canonicalDoctor.includes('مروة') ||
                  activeSubject.canonicalDoctor.includes('ايه') ||
                  activeSubject.canonicalDoctor.includes('ايمان')
                    ? '👩‍🏫'
                    : '👨‍🏫'}{' '}
                  {activeSubject.canonicalDoctor} {isGirls ? '🌸' : ''}
                </span>
              )}
            </div>
            <h3 className="text-xl sm:text-3xl font-black mt-1 flex items-center gap-2 flex-wrap break-words" style={{ color: 'var(--text-primary)' }}>
              <span>{activeSubject?.name || content.lecturesSection.defaultPrompt}</span>
              {isGirls && <span className="text-xl">✨</span>}
            </h3>
          </div>
        </div>

        <div
          className="text-xs sm:text-sm font-bold flex items-center gap-1.5 px-3 py-1.5 rounded-xl border shrink-0 shadow-xs self-start sm:self-auto"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          {isGirls ? <span>☕</span> : <span>🔥</span>}
          <span>متاح {displayedLectures.length} محاضرات</span>
          {isGirls ? <span>بروقان</span> : <span>جاهزة للفرم</span>}
        </div>
      </div>

      {/* Study & Synthesis Tools Ribbon */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:flex-wrap scrollbar-none mb-6">
        {[
          { onClick: onOpenExamBuilder, emoji: '⚡', label: 'محاكي الامتحانات', title: 'توليف امتحان مخصص ومحاكاة ميدترم بنطاق محاضرات مرن' },
          { onClick: onOpenFormulaSheet, emoji: '📐', label: 'كشكول القوانين', title: 'استعراض بنك القوانين والنظريات وتصديرها كـ PDF للطباعة الورقية' },
          { onClick: onOpenHurdles, emoji: '🎯', label: 'أصعب الفخاخ', title: 'استعراض أصعب أسئلة كويزات الدفعة مع الإجابات النموذجية والشرح' },
          { onClick: onOpenRecoveryPlanner, emoji: '📅', label: 'خطة الإنقاذ', title: 'توليف خطة إنقاذ وسد التراكمات اليومية وحصد نقاط XP' },
          { onClick: onOpenFocusAmbience, emoji: '🧘', label: 'ركن التركيز', title: 'بيئة صوتية طبيعية ومؤقت بومودورو للتركيز وحصد XP' },
          { onClick: onOpenMathScratchpad, emoji: '✏️', label: 'مسودة الرياضيات', title: 'مسودة بيضاء تفاعلية وحاسبة علمية لحل المعادلات والمسائل' },
          { onClick: onOpenStudentBinder, emoji: '📌', label: 'كشكول ملاحظاتي', title: 'كشكول ملاحظاتي الشخصية وقوانيني وقوالب المذاكرة' },
        ].map((tool) => (
          <button
            key={tool.label}
            type="button"
            onClick={tool.onClick}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border text-xs sm:text-sm font-bold transition-colors hover:border-[var(--border-strong)] cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            title={tool.title}
          >
            <span>{tool.emoji}</span>
            <span>{tool.label}</span>
          </button>
        ))}
        {(() => {
          const subjectBooks = getBooksForSubject(Number(activeSubject?.id));
          return subjectBooks.map((book) => (
            <a
              key={book.id}
              href={book.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border text-xs sm:text-sm font-extrabold transition-colors hover:border-[var(--border-strong)] shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
              title={`${book.title} — ${book.sizeLabel}`}
            >
              <span>📘</span>
              <span>{subjectBooks.length > 1 ? `${book.shortLabel || book.title} (${book.sizeLabel})` : `كتاب الدكتور PDF (${book.sizeLabel})`}</span>
            </a>
          ));
        })()}
      </div>

      {/* Doctor / Professor Tracks Switcher (only applies to term lectures) */}
      {visibleSection === 'term' && activeSubject?.doctors && activeSubject.doctors.length > 1 && (
        <div className="flex items-center gap-2.5 mb-6 overflow-x-auto pb-2 scrollbar-none">
          {activeSubject.doctors.map((doc) => {
            const isSelected = selectedDoctor === doc;
            const count = subjectLectures.filter((l) => l.doctor === doc).length;
            const track = getDoctorTrackDetails(activeSubject.name, doc);
            return (
              <button
                key={doc}
                type="button"
                onClick={() => onSelectDoctor(doc)}
                className={`shrink-0 min-w-fit px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all cursor-pointer flex items-center gap-2.5 shadow-sm ${
                  isSelected ? 'scale-[1.02] shadow-md' : 'opacity-85 hover:opacity-100 hover:scale-[1.01]'
                }`}
                style={{
                  backgroundColor: isSelected ? 'var(--accent-primary)' : 'var(--bg-surface-elevated)',
                  borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: isSelected
                    ? isGirls && isDark
                      ? '#0D0811'
                      : !isGirls && isDark
                      ? '#0B0F14'
                      : '#ffffff'
                    : 'var(--text-secondary)',
                }}
              >
                <span className="text-base sm:text-lg shrink-0">{track.icon}</span>
                <div className="flex flex-col text-right leading-tight">
                  <div className="flex items-center gap-1.5 font-bold">
                    <span>{track.label}</span>
                    {track.badge && (
                      <span
                        className="text-[10px] px-1.5 py-0.2 rounded font-semibold border"
                        style={{
                          backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.2)' : 'var(--bg-surface)',
                          borderColor: isSelected ? 'rgba(255, 255, 255, 0.3)' : 'var(--border-subtle)',
                          color: isSelected ? 'inherit' : 'var(--text-muted)',
                        }}
                      >
                        {track.badge}
                      </span>
                    )}
                  </div>
                  {track.subtext !== track.label && (
                    <span className="text-[11px] font-medium opacity-85 mt-0.5">{track.subtext}</span>
                  )}
                </div>
                <span
                  className="inline-flex items-center justify-center text-xs font-bold px-2 py-0.5 rounded-full shrink-0 font-mono ms-1 border"
                  style={{
                    backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.25)' : 'var(--bg-surface)',
                    borderColor: isSelected ? 'transparent' : 'var(--border-subtle)',
                    color: isSelected ? 'inherit' : 'var(--text-muted)',
                  }}
                >
                  {count > 0 ? count : track.badge === 'عملي' ? 'قريباً' : 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {isLoadingLectures ? (
        <div className="text-center py-16" style={{ color: 'var(--text-muted)' }}>
          <div
            style={{ borderColor: 'var(--accent-primary)', borderTopColor: 'transparent' }}
            className="w-10 h-10 border-3 rounded-full animate-spin mx-auto mb-3"
          />
          <span className="text-base font-semibold">{content.lecturesSection.loading}</span>
        </div>
      ) : displayedLectures.length === 0 ? (
        <div
          className="text-center py-12 px-4 rounded-3xl border border-dashed my-4 max-w-xl mx-auto backdrop-blur-xs"
          style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            style={{
              backgroundColor: isGirls ? 'rgba(236, 72, 153, 0.12)' : 'rgba(59, 130, 246, 0.12)',
              borderColor: isGirls ? 'rgba(236, 72, 153, 0.25)' : 'rgba(59, 130, 246, 0.25)',
            }}
            className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center border text-3xl shadow-inner"
          >
            {selectedDoctor.includes('ايه') ? '💻' : <GraduationCap className="w-8 h-8 opacity-60" />}
          </div>
          <p className="text-base sm:text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {selectedDoctor.includes('ايه')
              ? 'السكاشن العملية (د/ آية) - جاري التجهيز'
              : content.lecturesSection.emptyTitle}
          </p>
          <p className="text-xs sm:text-sm mt-1.5 max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {selectedDoctor.includes('ايه')
              ? 'سيتم رفع وإتاحة السكاشن العملية مع كافة ملخصاتها واختباراتها الذكية هنا فور تسليمها 🌸'
              : content.lecturesSection.emptySubtitle}
          </p>
        </div>
      ) : (
        (() => {
          const termLectures = filteredTermLectures;

          const renderLectureCard = (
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
            const mInfo = cohortMomentum[lec.id] || cohortMomentum[String(lec.id)];
            const momentumBadge = mInfo?.badge || mInfo?.badge_text;
            const isExamCard = variant === 'exam-night';

            return (
              <div
                key={lec.id}
                onClick={isReady ? () => router.push(`/lecture?id=${lec.id}`) : undefined}
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: isExamCard
                    ? 'var(--accent)'
                    : isReady
                    ? 'var(--border-subtle)'
                    : 'var(--border-prominent)',
                }}
                className={`lecture-card p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all flex flex-col justify-between shadow-sm relative overflow-hidden min-w-0 ${
                  isReady
                    ? 'cursor-pointer group hover:border-cyan-500 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0'
                    : 'opacity-85 select-none'
                }`}
              >
                {isReady && (
                  <StaplePin3D
                    isGirls={isGirls}
                    className="absolute top-3 left-3 group-hover:scale-110 group-hover:-translate-y-0.5"
                  />
                )}
                <div className="mb-4 space-y-3 min-w-0">
                  {/* Top row: number badge + doctor/section badge, clear of top-left pin */}
                  <div className="flex items-center gap-3 pl-8 min-w-0">
                    <div
                      style={{
                        backgroundColor: isExamCard
                          ? 'var(--accent-soft)'
                          : isReady
                          ? isGirls
                            ? isDark
                              ? 'rgba(255, 101, 132, 0.2)'
                              : '#FFE4EC'
                            : isDark
                            ? `${activeSubjectGlow}25`
                            : 'var(--accent-primary)'
                          : 'var(--bg-surface)',
                        color: isExamCard
                          ? 'var(--accent)'
                          : isReady
                          ? isGirls
                            ? isDark
                              ? '#FF87A2'
                              : '#C46D82'
                            : isDark
                            ? activeSubjectGlow
                            : '#ffffff'
                          : 'var(--text-muted)',
                        borderColor: isExamCard
                          ? 'var(--accent)'
                          : isReady
                          ? isGirls
                            ? isDark
                              ? 'rgba(255, 101, 132, 0.4)'
                              : '#F2CBD5'
                            : `${activeSubjectGlow}50`
                          : 'var(--border-subtle)',
                      }}
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center font-black text-base sm:text-lg shrink-0 border shadow-sm"
                    >
                      {isExamCard ? '🔥' : isGirls ? `🌸 ${displayNumber}` : displayNumber}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {isExamCard && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold border"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent)',
                          }}
                        >
                          ليلة الامتحان
                        </span>
                      )}
                      {lec.doctor && (
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold border max-w-full truncate"
                          style={{
                            backgroundColor: lec.doctor.includes('مروة')
                              ? 'rgba(236, 72, 153, 0.12)'
                              : 'rgba(59, 130, 246, 0.12)',
                            borderColor: lec.doctor.includes('مروة')
                              ? 'rgba(236, 72, 153, 0.3)'
                              : 'rgba(59, 130, 246, 0.3)',
                            color: lec.doctor.includes('مروة') ? '#ec4899' : '#3b82f6',
                          }}
                        >
                          {lec.doctor.includes('مروة') ? '👩‍🏫' : '👨‍🏫'} {lec.doctor} {isGirls ? '🌸' : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Full-width momentum badge (wraps cleanly, never clipped) */}
                  {momentumBadge && (
                    <div className="min-w-0">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border max-w-full leading-snug"
                        style={{
                          backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(254, 243, 199, 0.9)',
                          borderColor: isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.5)',
                          color: isDark ? '#FBBF24' : '#B45309',
                        }}
                        title={`نشاط طلاب الدفعة: ${mInfo.weekly_activity_count} تفاعل هذا الأسبوع`}
                      >
                        {momentumBadge}
                      </span>
                    </div>
                  )}

                  {/* Full-width title and status subtitle */}
                  <div className="space-y-1.5 min-w-0">
                    <h4
                      className="font-extrabold text-base sm:text-lg transition-colors group-hover:text-cyan-500 dark:group-hover:text-cyan-400 leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {lec.title}
                    </h4>
                    <p className="text-xs sm:text-sm font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {isReady
                        ? isQuizOnly
                          ? 'امتحان تفاعلي مع التصحيح والشرح الفوري'
                          : isVideoSeries
                          ? lec.has_video
                            ? 'فيديو الشرح وملفات المحاضرة متاحة'
                            : 'ملفات المحاضرة ومسائلها متاحة (الفيديو قريبًا)'
                          : resourceCount >= 5
                          ? isGirls
                            ? 'المحاضرة مكتملة بجميع المصادر 🎀✨'
                            : 'المحاضرة مكتملة بجميع مصادر المذاكرة (5/5)'
                          : isGirls
                          ? `متاح ${resourceCount} من 5 مصادر للمذاكرة 🌸`
                          : `متاح ${resourceCount} من 5 مصادر للمذاكرة`
                        : isGirls
                        ? 'قيد المعالجة السحابية بروقان ⏳'
                        : 'قيد المعالجة السحابية'}
                    </p>
                  </div>
                </div>

                <div
                  className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {isQuizOnly ? (
                      <>
                        <span className="flex items-center gap-1 text-amber-500 dark:text-amber-400 font-bold opacity-100">
                          <HelpCircle className="w-4 h-4" />
                          <span>امتحان تفاعلي</span>
                        </span>
                        <span
                          className="mr-1 text-xs font-bold px-2.5 py-0.5 rounded-full border shadow-2xs"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent)',
                          }}
                        >
                          تصحيح فوري
                        </span>
                      </>
                    ) : isVideoSeries ? (
                      <>
                        <span
                          className={`flex items-center gap-1 transition-opacity ${
                            lec.has_video ? 'text-purple-500 dark:text-purple-400 font-bold opacity-100' : 'opacity-65'
                          }`}
                        >
                          <Video className="w-4 h-4" />
                          <span>{lec.has_video ? 'فيديو الشرح' : 'الفيديو قريبًا'}</span>
                        </span>
                        <span
                          className="mr-1 text-xs font-bold px-2.5 py-0.5 rounded-full border shadow-2xs"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: lec.has_video ? 'var(--border-prominent)' : 'var(--border-subtle)',
                            color: lec.has_video ? 'var(--accent)' : 'var(--text-muted)',
                          }}
                        >
                          {lec.has_video ? 'فيديو + ملفات' : 'ملفات متاحة'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span
                          className={`flex items-center gap-1 transition-opacity ${
                            lec.has_audio ? 'text-cyan-500 dark:text-cyan-400 font-bold opacity-100' : 'opacity-30'
                          }`}
                          title={lec.has_audio ? 'ريكورد صوتي متاح' : 'الريكورد قيد التجهيز'}
                        >
                          <Headphones className="w-4 h-4" />
                          <span className="hidden sm:inline">{isGirls ? 'ريكورد 🌸' : 'ريكورد'}</span>
                        </span>

                        <span
                          className={`flex items-center gap-1 transition-opacity ${
                            lec.has_video ? 'text-purple-500 dark:text-purple-400 font-bold opacity-100' : 'opacity-30'
                          }`}
                          title={lec.has_video ? 'فيديو توضيحي متاح' : 'الفيديو قيد التجهيز'}
                        >
                          <Video className="w-4 h-4" />
                          <span className="hidden sm:inline">فيديو</span>
                        </span>

                        <span
                          className={`flex items-center gap-1 transition-opacity ${
                            lec.has_quiz ? 'text-amber-500 dark:text-amber-400 font-bold opacity-100' : 'opacity-30'
                          }`}
                          title={lec.has_quiz ? 'كويز تفاعلي متاح' : 'الكويز قيد التجهيز'}
                        >
                          <HelpCircle className="w-4 h-4" />
                          <span className="hidden sm:inline">كويز</span>
                        </span>

                        <span
                          className={`flex items-center gap-1 transition-opacity ${
                            lec.has_guide ? 'text-emerald-500 dark:text-emerald-400 font-bold opacity-100' : 'opacity-30'
                          }`}
                          title={lec.has_guide ? 'دليل دراسي متاح' : 'الدليل قيد التجهيز'}
                        >
                          <FileText className="w-4 h-4" />
                          <span className="hidden sm:inline">زتونة</span>
                        </span>

                        <span
                          className={`flex items-center gap-1 transition-opacity ${
                            lec.has_flashcards ? 'text-pink-500 dark:text-pink-400 font-bold opacity-100' : 'opacity-30'
                          }`}
                          title={lec.has_flashcards ? 'بطاقات استذكار متاحة' : 'البطاقات قيد التجهيز'}
                        >
                          <Layers className="w-4 h-4" />
                          <span className="hidden sm:inline">كروت</span>
                        </span>

                        <span
                          className="mr-1 text-xs font-bold px-2.5 py-0.5 rounded-full border shadow-2xs"
                          style={{
                            backgroundColor: isReady ? 'var(--bg-surface)' : 'var(--bg-surface-elevated)',
                            borderColor: isReady ? 'var(--border-prominent)' : 'var(--border-subtle)',
                            color: isReady ? 'var(--accent-primary)' : 'var(--text-muted)',
                          }}
                        >
                          {resourceCount > 0 ? `${resourceCount}/5 مصادر` : 'قيد الإنتاج'}
                        </span>
                      </>
                    )}
                  </div>

                  <Link
                    href={isReady ? `/lecture?id=${lec.id}` : '#'}
                    onClick={(e) => {
                      if (!isReady) e.preventDefault();
                    }}
                    style={{
                      backgroundColor: isReady ? 'var(--accent)' : 'var(--bg-inset)',
                      color: isReady ? 'var(--accent-fg)' : 'var(--text-muted)',
                      borderColor: isReady ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                    className={`px-4 min-h-[38px] rounded-xl text-xs sm:text-sm font-bold transition-opacity flex items-center gap-1.5 border ${
                      isReady ? 'hover:opacity-90 cursor-pointer' : 'opacity-70 cursor-not-allowed'
                    }`}
                  >
                    {isReady ? <Play className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                    <span>
                      {isReady
                        ? isGirls
                          ? 'افتحي المحاضرة 🎀'
                          : 'افتح المحاضرة'
                        : isGirls
                        ? 'بتتجهز يا شطورة ⏳'
                        : 'قيد التجهيز'}
                    </span>
                  </Link>
                </div>
              </div>
            );
          };

          return (
            <div className="space-y-5">
              {hasBothSections && (
                <div
                  className="p-1.5 rounded-2xl border grid grid-cols-2 gap-1.5"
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
                    className="min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: visibleSection === 'exam-night' ? 'var(--accent)' : 'transparent',
                      color: visibleSection === 'exam-night' ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    }}
                  >
                    <span>🔥 ليالي الامتحانات</span>
                    <span
                      className="text-[11px] px-2 py-0.5 rounded-lg tabular-nums"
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
                    className="min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: visibleSection === 'term' ? 'var(--bg-surface)' : 'transparent',
                      color: visibleSection === 'term' ? 'var(--text-primary)' : 'var(--text-secondary)',
                      boxShadow: visibleSection === 'term' ? 'var(--card-shadow)' : 'none',
                    }}
                  >
                    <span>📚 محاضرات الترم</span>
                    <span
                      className="text-[11px] px-2 py-0.5 rounded-lg tabular-nums"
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

              {visibleSection === 'exam-night' && examNightLectures.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-base border shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                        }}
                      >
                        🔥
                      </span>
                      <div>
                        <h4 className="text-base sm:text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
                          ليالي الامتحانات
                        </h4>
                        <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          مراجعات ليلة الامتحان، حل الامتحانات السابقة، والزتونة المركزة
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-xs font-extrabold px-2.5 py-1 rounded-lg border tabular-nums"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }}
                    >
                      {examNightLectures.length} {examNightLectures.length === 1 ? 'فيديو / مراجعة' : 'فيديوهات ومراجعات'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    {examNightLectures.map((lec, i) => renderLectureCard(lec, i + 1, 'exam-night'))}
                  </div>
                </div>
              )}

              {visibleSection === 'term' && termLectures.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-base border shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-inset)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        📚
                      </span>
                      <div>
                        <h4 className="text-base sm:text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
                          محاضرات الترم
                        </h4>
                        <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          شرح أبواب ومحاضرات المنهج الأساسية بالكامل
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-xs font-extrabold px-2.5 py-1 rounded-lg border tabular-nums"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {termLectures.length} {termLectures.length === 1 ? 'محاضرة' : 'محاضرات'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    {termLectures.map((lec) => renderLectureCard(lec, lec.lecture_num, 'term'))}
                  </div>
                </div>
              )}
            </div>
          );
        })()
      )}
    </section>
  );
}
