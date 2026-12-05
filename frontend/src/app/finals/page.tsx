'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  FileText,
  Play,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  BookOpen,
} from 'lucide-react';
import {
  COMMON_FOUNDATION_SECTIONS,
  EXAM_SCHEDULE_PDF_URL,
  FINALS_SUBJECTS,
  HISTORY_OF_NUMBERS_BONUS,
  STUDY_SCHEDULE,
  SUBJECT_FOUNDATION_MAPS,
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
  getSubjectFoundationById,
  getTodayScheduleBlock,
  type FinalsFile,
  type FinalsSubject,
} from '@/data/finals-plan';
import FinalsVideoModal, { type ActiveVideoState } from '@/components/finals/FinalsVideoModal';

type StudyMode = 'rescue' | 'full' | 'foundation';

const STORAGE_KEY = 'bsu_finals_done_chapters_v1';

function fileCategoryLabel(cat: FinalsFile['category']) {
  switch (cat) {
    case 'zatouna':
      return 'الزتونة';
    case 'exam':
      return 'امتحان';
    case 'guide':
      return 'دليل تقفيل';
    default:
      return 'شيت / حل';
  }
}

export default function FinalsPage() {
  const [mode, setMode] = useState<StudyMode>('full');
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [showTimeline, setShowTimeline] = useState(false);
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);
  const [foundationFilterSubjectId, setFoundationFilterSubjectId] = useState<number | null>(null);

  const todayISO = useMemo(() => getCairoDateISO(), []);
  const todayBlock = useMemo(() => getTodayScheduleBlock(todayISO), [todayISO]);
  const todaySubject = useMemo(() => getFinalsSubjectById(todayBlock.subjectId), [todayBlock.subjectId]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') setDoneChapters(parsed);
      }
      const params = new URLSearchParams(window.location.search);
      const subParam = params.get('subject');
      if (subParam) {
        const id = Number(subParam);
        if (!Number.isNaN(id) && getFinalsSubjectById(id)) {
          setSelectedSubjectId(id);
        }
      }
    } catch {}
  }, []);

  const toggleChapter = (chapterId: string) => {
    setDoneChapters((prev) => {
      const next = { ...prev, [chapterId]: !prev[chapterId] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const totalChapters = useMemo(
    () => FINALS_SUBJECTS.reduce((acc, s) => acc + s.chapters.length, 0),
    []
  );
  const completedCount = useMemo(
    () =>
      FINALS_SUBJECTS.reduce(
        (acc, s) => acc + s.chapters.filter((c) => Boolean(doneChapters[c.id])).length,
        0
      ),
    [doneChapters]
  );
  const readinessPercent = totalChapters > 0 ? Math.round((completedCount / totalChapters) * 100) : 0;

  const displayedSubjects = useMemo(() => {
    if (selectedSubjectId !== null) {
      return FINALS_SUBJECTS.filter((s) => s.subjectId === selectedSubjectId);
    }
    return FINALS_SUBJECTS;
  }, [selectedSubjectId]);

  const jumpToSubject = (subjectId: number, targetMode: StudyMode = 'full') => {
    setMode(targetMode);
    setSelectedSubjectId(subjectId);
    if (targetMode === 'foundation') {
      setFoundationFilterSubjectId(subjectId);
    }
    const el = document.getElementById('finals-subjects-area');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-20"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
    >
      {/* Clean Sticky Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-75 transition-opacity"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              <ArrowRight className="w-3.5 h-3.5" />
              الرئيسية
            </Link>
            <h1 className="text-base sm:text-lg font-bold tracking-tight">
              وضع الفاينال
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className="px-2.5 py-1 rounded-lg border text-xs font-semibold"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface-elevated)',
                color: 'var(--text-secondary)',
              }}
            >
              جاهزيتك: {readinessPercent}% ({completedCount}/{totalChapters})
            </span>

            <a
              href={EXAM_SCHEDULE_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-semibold hover:opacity-90 transition-opacity"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Calendar className="w-3.5 h-3.5" />
              جدول الامتحانات PDF
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {/* Today's Mission — Calm Notion Card */}
        <section
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {todayBlock.phaseLabel} • اليوم {todayISO}
              </div>
              <h2 className="text-lg sm:text-xl font-bold">
                مهمتك النهارده: {todayBlock.title}
              </h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {todayBlock.subtitle}
              </p>
              {todaySubject && (
                <div className="text-xs pt-1" style={{ color: 'var(--text-muted)' }}>
                  {todaySubject.doctor} • الامتحان {todaySubject.examDate} (باقي{' '}
                  {Math.max(0, daysUntil(todaySubject.examDate, todayISO))} يوم)
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => jumpToSubject(todayBlock.subjectId, todayBlock.modeHint)}
                className="px-4 py-2.5 rounded-xl text-white font-semibold text-sm hover:opacity-90 transition-opacity"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                ابدأ مهمة النهارده
              </button>
              <button
                type="button"
                onClick={() => setShowTimeline((v) => !v)}
                className="px-3.5 py-2.5 rounded-xl border font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:opacity-80"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-elevated)',
                  color: 'var(--text-primary)',
                }}
              >
                خطة الأيام
                {showTimeline ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {showTimeline && (
            <div
              className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {STUDY_SCHEDULE.map((block) => {
                const isCurrent = block.id === todayBlock.id;
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => jumpToSubject(block.subjectId, block.modeHint)}
                    className="text-right p-3 rounded-xl border transition-colors flex items-start justify-between gap-2 hover:opacity-85"
                    style={{
                      borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      backgroundColor: isCurrent ? 'var(--bg-surface-elevated)' : 'transparent',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                        {block.startDate.slice(5)} ← {block.endDate.slice(5)}
                      </div>
                      <div className="font-semibold text-sm truncate mt-0.5">{block.title}</div>
                    </div>
                    {isCurrent && (
                      <span
                        className="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      >
                        اليوم
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Clean Segmented 3-Mode Control */}
        <section
          className="p-1.5 rounded-xl border grid grid-cols-3 gap-1.5"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(
            [
              { id: 'rescue', label: 'وضع الإنقاذ', sub: 'ليلة الامتحان' },
              { id: 'full', label: 'وضع التقفيل', sub: 'المنهج كامل' },
              { id: 'foundation', label: 'التأسيس', sub: 'اختياري' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className="py-2.5 px-3 rounded-lg text-center transition-all"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: active ? 'var(--card-shadow)' : 'none',
                }}
              >
                <div className="font-bold text-xs sm:text-sm">{tab.label}</div>
                <div className="text-[11px] opacity-75 hidden sm:block">{tab.sub}</div>
              </button>
            );
          })}
        </section>

        {/* Subjects Area (Rescue / Full) */}
        {mode !== 'foundation' && (
          <section id="finals-subjects-area" className="space-y-5">
            {/* Minimal Subject Filter Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedSubjectId(null)}
                className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors"
                style={{
                  backgroundColor: selectedSubjectId === null ? 'var(--accent-primary)' : 'var(--bg-surface)',
                  color: selectedSubjectId === null ? '#FFFFFF' : 'var(--text-secondary)',
                  borderColor: selectedSubjectId === null ? 'var(--accent-primary)' : 'var(--border-subtle)',
                }}
              >
                كل المواد (11)
              </button>
              {FINALS_SUBJECTS.map((s) => {
                const days = daysUntil(s.examDate, todayISO);
                const active = selectedSubjectId === s.subjectId;
                return (
                  <button
                    key={s.subjectId}
                    type="button"
                    onClick={() => setSelectedSubjectId(active ? null : s.subjectId)}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                      color: active ? '#FFFFFF' : 'var(--text-secondary)',
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    }}
                  >
                    {s.shortName} ({days >= 0 ? `${days}ي` : 'انتهى'})
                  </button>
                );
              })}
            </div>

            <div className="space-y-4">
              {displayedSubjects.map((subject) => (
                <SubjectFinalsCard
                  key={subject.subjectId}
                  subject={subject}
                  mode={mode}
                  todayISO={todayISO}
                  doneChapters={doneChapters}
                  onToggleChapter={toggleChapter}
                  onPlayVideo={(v) => setActiveVideo(v)}
                  onOpenFoundation={() => {
                    setFoundationFilterSubjectId(subject.subjectId);
                    setMode('foundation');
                  }}
                />
              ))}
            </div>
          </section>
        )}

        {/* Foundation Mode (Optional) */}
        {mode === 'foundation' && (
          <section id="finals-subjects-area" className="space-y-5">
            <div
              className="rounded-2xl border p-5 sm:p-6 space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold">
                    خريطة التأسيس الشاملة لمواد التخصص (اختياري)
                  </h2>
                  <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    فيديوهات قناة «أنا حر» مع بدائل عربية مفحوصة لسد الفجوات.
                  </p>
                </div>
                {foundationFilterSubjectId !== null && (
                  <button
                    type="button"
                    onClick={() => setFoundationFilterSubjectId(null)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    عرض كل المواد
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {SUBJECT_FOUNDATION_MAPS.filter(
                  (m) => foundationFilterSubjectId === null || m.subjectId === foundationFilterSubjectId
                ).map((m) => (
                  <div
                    key={m.subjectId}
                    className="rounded-xl border p-4 space-y-3"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-elevated)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm">{m.subjectName}</h3>
                      <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                        تغطية أنا حر: {m.anahrCoveragePercent}%
                      </span>
                    </div>

                    {m.warning && (
                      <div
                        className="p-2.5 rounded-lg border text-xs flex items-start gap-2"
                        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                        <span style={{ color: 'var(--text-secondary)' }}>{m.warning}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {[...m.anahrVideos, ...m.gapVideos].map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            setActiveVideo({
                              title: v.title,
                              subtitle: `${m.subjectName}${v.channel ? ` • ${v.channel}` : ' • أنا حر'} (${v.duration})`,
                              url: v.url,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Play className="w-3.5 h-3.5 text-red-500 fill-red-500/20 shrink-0" />
                          {v.title} ({v.duration})
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl border p-5 sm:p-6 space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h3 className="text-base font-bold">التأسيس المشترك (المستوى صفر — قناة «أنا حر»)</h3>
              <div className="space-y-4">
                {COMMON_FOUNDATION_SECTIONS.map((sec) => (
                  <div key={sec.id} className="space-y-2">
                    <div className="font-semibold text-sm">{sec.title}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {sec.videos.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            setActiveVideo({
                              title: v.title,
                              subtitle: `${sec.title} (${v.duration})`,
                              url: v.url,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--bg-surface-elevated)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <Play className="w-3.5 h-3.5 text-red-500 fill-red-500/20 shrink-0" />
                          {v.title} ({v.duration})
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl border p-5 sm:p-6 space-y-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h3 className="text-sm font-bold">
                بونص — فلسفة وتاريخ الرياضيات (سلسلة History of Numbers للفصل الثالث)
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {HISTORY_OF_NUMBERS_BONUS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      setActiveVideo({
                        title: v.title,
                        subtitle: `History of Numbers (${v.duration})`,
                        url: v.url,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <Play className="w-3 h-3" style={{ color: 'var(--accent-primary)' }} />
                    {v.title} ({v.duration})
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <FinalsVideoModal
        video={activeVideo}
        isCompleted={Boolean(activeVideo?.chapterId && doneChapters[activeVideo.chapterId])}
        onToggleComplete={
          activeVideo?.chapterId ? () => toggleChapter(activeVideo.chapterId!) : undefined
        }
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}

interface SubjectFinalsCardProps {
  subject: FinalsSubject;
  mode: 'rescue' | 'full';
  todayISO: string;
  doneChapters: Record<string, boolean>;
  onToggleChapter: (id: string) => void;
  onPlayVideo: (v: ActiveVideoState) => void;
  onOpenFoundation: () => void;
}

function SubjectFinalsCard({
  subject,
  mode,
  todayISO,
  doneChapters,
  onToggleChapter,
  onPlayVideo,
  onOpenFoundation,
}: SubjectFinalsCardProps) {
  const days = daysUntil(subject.examDate, todayISO);
  const doneInSubject = subject.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
  const pct =
    subject.chapters.length > 0 ? Math.round((doneInSubject / subject.chapters.length) * 100) : 0;
  const hasFoundation = Boolean(getSubjectFoundationById(subject.subjectId));

  return (
    <article
      className="rounded-2xl border p-5 sm:p-6 space-y-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base sm:text-lg font-bold">{subject.name}</h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{subject.doctor}</span>
            <span>•</span>
            <span>الامتحان: {subject.examDate}</span>
            <span>•</span>
            <span className="font-semibold" style={{ color: days <= 3 && days >= 0 ? 'var(--accent-rose)' : 'var(--text-secondary)' }}>
              {days > 0 ? `باقي ${days} يوم` : days === 0 ? 'الامتحان اليوم' : 'انتهى'}
            </span>
            {subject.totalVideoHours && (
              <>
                <span>•</span>
                <span>{subject.totalVideoHours}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasFoundation && (
            <button
              type="button"
              onClick={onOpenFoundation}
              className="px-2.5 py-1 rounded-lg border text-xs font-medium hover:opacity-80"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              تأسيس المادة
            </button>
          )}
          <span
            className="px-2.5 py-1 rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              color: pct === 100 ? 'var(--accent-emerald)' : 'var(--text-secondary)',
            }}
          >
            {pct}% ({doneInSubject}/{subject.chapters.length})
          </span>
        </div>
      </div>

      {/* Subtle Subject Progress Bar */}
      <div
        className="w-full h-1.5 rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: pct === 100 ? 'var(--accent-emerald)' : 'var(--accent-primary)',
          }}
        />
      </div>

      {/* External Platform Notice */}
      {subject.isExternalPlatform && subject.externalPlatformNote && (
        <div
          className="p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <BookOpen className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{subject.externalPlatformNote}</span>
        </div>
      )}

      {/* Book Alerts */}
      {subject.bookAlerts && subject.bookAlerts.length > 0 && (
        <div
          className="p-3 rounded-xl border space-y-1"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {subject.bookAlerts.map((alert, idx) => (
            <div key={idx} className="text-xs flex items-start gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
              <span>{alert}</span>
            </div>
          ))}
        </div>
      )}

      {/* Finals PDFs Pack */}
      {subject.files.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            ملفات الفاينال
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {subject.files.map((file) => {
              const iconColor =
                file.category === 'zatouna'
                  ? 'text-amber-500'
                  : file.category === 'exam'
                    ? 'text-rose-500'
                    : 'text-sky-500';
              return (
                <a
                  key={file.key}
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-xl border hover:opacity-80 transition-opacity flex items-center justify-between gap-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className={`w-4 h-4 shrink-0 ${iconColor}`} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                        {fileCategoryLabel(file.category)}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold truncate">{file.title}</div>
                    </div>
                  </div>
                  <Download className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                </a>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Mode: Chapters */}
      {mode === 'full' && subject.chapters.length > 0 && (
        <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            الفصول والشرح
          </div>
          {subject.chapters.map((chapter) => {
            const checked = Boolean(doneChapters[chapter.id]);
            return (
              <div
                key={chapter.id}
                className="p-3.5 rounded-xl border space-y-2.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: checked ? 'var(--bg-surface-elevated)' : 'transparent',
                }}
              >
                <button
                  type="button"
                  onClick={() => onToggleChapter(chapter.id)}
                  className="flex items-start gap-2.5 text-right w-full"
                >
                  {checked ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-1" />
                  ) : (
                    <Circle className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--text-muted)' }} />
                  )}
                  <div className="space-y-0.5">
                    <div className={`font-semibold text-sm ${checked ? 'line-through opacity-60' : ''}`}>
                      {chapter.title}
                      {chapter.pages && (
                        <span className="mr-2 text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                          ({chapter.pages})
                        </span>
                      )}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {chapter.summary}
                    </p>
                  </div>
                </button>

                {chapter.trapNote && (
                  <div className="text-xs px-2.5 py-1.5 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}>
                    {chapter.trapNote}
                  </div>
                )}

                {(chapter.videos.length > 0 || (chapter.lectureIds && chapter.lectureIds.length > 0)) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {chapter.videos.map((vid) => (
                      <button
                        key={vid.id}
                        type="button"
                        onClick={() =>
                          onPlayVideo({
                            title: vid.title,
                            subtitle: `${subject.shortName} • ${vid.channel} (${vid.duration})`,
                            url: vid.url,
                            note: vid.note || chapter.trapNote,
                            chapterId: chapter.id,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80"
                        style={{
                          backgroundColor: 'var(--bg-surface-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <Play className="w-3.5 h-3.5 text-red-500 fill-red-500/20 shrink-0" />
                        {vid.title} ({vid.duration})
                      </button>
                    ))}

                    {chapter.lectureIds?.map((lecId, i) => (
                      <Link
                        key={lecId}
                        href={`/lecture?id=${lecId}`}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 hover:opacity-80"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        محاضرة {i + 1}
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
