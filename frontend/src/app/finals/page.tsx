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
  Flame,
  GraduationCap,
  Layers,
  Play,
  ShieldAlert,
  Sparkles,
  BookOpen,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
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

function fileBadgeMeta(cat: FinalsFile['category']) {
  switch (cat) {
    case 'zatouna':
      return { label: 'الزتونة', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' };
    case 'exam':
      return { label: 'امتحان', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' };
    case 'guide':
      return { label: 'دليل تقفيل', cls: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' };
    default:
      return { label: 'شيت / حل', cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30' };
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
        const parsedId = Number(subParam);
        if (Number.isFinite(parsedId) && parsedId > 0) {
          setSelectedSubjectId(parsedId);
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
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold hover:opacity-80 transition-opacity"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <ArrowRight className="w-4 h-4" />
              الرئيسية
            </Link>
            <div>
              <h1 className="text-base sm:text-xl font-extrabold flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-500" />
                وضع الفاينال — رياضيات 2026/2027
              </h1>
              <p className="text-[11px] sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
                خطة ذكية باليوم + الزتونة والامتحانات + مشغل الشرح المدمج
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>جاهزيتك:</span>
              <span className="text-emerald-600 dark:text-emerald-400">{readinessPercent}%</span>
              <span className="text-[11px] opacity-70">
                ({completedCount}/{totalChapters})
              </span>
            </div>

            <a
              href={EXAM_SCHEDULE_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold transition-colors"
            >
              <Calendar className="w-4 h-4" />
              جدول الامتحانات PDF
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
        {/* Today's Mission Hero Card */}
        <section
          className="rounded-3xl border p-5 sm:p-6 relative overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-orange-500/15 text-orange-600 dark:text-orange-300 border border-orange-500/30">
                  {todayBlock.phaseLabel}
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  تاريخ اليوم: {todayISO}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black">
                مهمتك النهارده: {todayBlock.title}
              </h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {todayBlock.subtitle}
              </p>

              {todaySubject && (
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                    📅 امتحانها: {todaySubject.examDate} (باقي {Math.max(0, daysUntil(todaySubject.examDate, todayISO))} يوم)
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    👨‍🏫 {todaySubject.doctor}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => jumpToSubject(todayBlock.subjectId, todayBlock.modeHint)}
                className="px-5 py-3 rounded-2xl bg-gradient-to-l from-orange-500 to-rose-600 hover:opacity-95 text-white font-bold text-sm shadow-lg inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                ابدأ مهمة النهارده
              </button>
              <button
                type="button"
                onClick={() => setShowTimeline((v) => !v)}
                className="px-4 py-3 rounded-2xl border font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:opacity-80"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Calendar className="w-4 h-4" />
                خطة الأيام كاملة (12/06 ← 01/17)
                {showTimeline ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Collapsible 2-Phase Timeline */}
          {showTimeline && (
            <div className="mt-5 pt-5 border-t grid grid-cols-1 md:grid-cols-2 gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
              {STUDY_SCHEDULE.map((block) => {
                const isCurrent = block.id === todayBlock.id;
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => jumpToSubject(block.subjectId, block.modeHint)}
                    className={`text-right p-3 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                      isCurrent
                        ? 'border-orange-500 bg-orange-500/10'
                        : 'hover:border-indigo-400/60'
                    }`}
                    style={!isCurrent ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold opacity-75">
                        {block.startDate.slice(5)} ← {block.endDate.slice(5)} •{' '}
                        {block.phase === 1 ? 'معسكر التخصص' : 'ماراثون الامتحانات'}
                      </div>
                      <div className="font-bold text-sm truncate mt-0.5">{block.title}</div>
                      <div className="text-xs opacity-75 truncate">{block.subtitle}</div>
                    </div>
                    {isCurrent && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500 text-white">
                        اليوم
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 3-Mode Switcher */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setMode('rescue')}
            className={`p-4 rounded-2xl border text-right transition-all ${
              mode === 'rescue'
                ? 'border-rose-500 bg-rose-500/10 shadow-md'
                : 'hover:opacity-90'
            }`}
            style={mode !== 'rescue' ? { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' } : undefined}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
              وضع الإنقاذ (ليلة الامتحان)
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              الزتونة + امتحان المنصة + الشيت المحلول + تنبيهات الكتاب فقط بدون زحمة.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('full')}
            className={`p-4 rounded-2xl border text-right transition-all ${
              mode === 'full'
                ? 'border-indigo-500 bg-indigo-500/10 shadow-md'
                : 'hover:opacity-90'
            }`}
            style={mode !== 'full' ? { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' } : undefined}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
              <GraduationCap className="w-5 h-5 text-indigo-500" />
              وضع التقفيل (المنهج كامل)
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              فيديوهات الشرح + قوائم الفصول التفاعلية + روابط محاضرات البوابة + كل الملفات.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('foundation')}
            className={`p-4 rounded-2xl border text-right transition-all ${
              mode === 'foundation'
                ? 'border-emerald-500 bg-emerald-500/10 shadow-md'
                : 'hover:opacity-90'
            }`}
            style={mode !== 'foundation' ? { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' } : undefined}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
              <Layers className="w-5 h-5 text-emerald-500" />
              وضع التأسيس (اختياري)
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              خريطة «أنا حر» + سد الفجوات لكل مادة تخصص لو محتاج تظبط الأساسيات الأول.
            </p>
          </button>
        </section>

        {/* Subject Quick-Filter Pills (for rescue / full modes) */}
        {mode !== 'foundation' && (
          <section id="finals-subjects-area" className="space-y-5">
            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              <button
                type="button"
                onClick={() => setSelectedSubjectId(null)}
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  selectedSubjectId === null
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'hover:opacity-80'
                }`}
                style={selectedSubjectId !== null ? { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' } : undefined}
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
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'hover:opacity-80'
                    }`}
                    style={!active ? { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <span>{s.shortName}</span>
                    <span className="opacity-75 text-[10px]">
                      ({days >= 0 ? `${days}ي` : 'انتهى'})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Subject Cards */}
            <div className="space-y-5">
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
          <section id="finals-subjects-area" className="space-y-6">
            <div
              className="rounded-3xl border p-5 sm:p-6 space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-black">
                    خريطة التأسيس الشاملة لمواد التخصص (اختياري)
                  </h2>
                  <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                    تجمع فيديوهات قناة «أنا حر» (@anaHr) مع سد الفجوات الغائبة ببدائل عربية مفحوصة لكل مادة تخصص.
                  </p>
                </div>
                {foundationFilterSubjectId !== null && (
                  <button
                    type="button"
                    onClick={() => setFoundationFilterSubjectId(null)}
                    className="px-3 py-1.5 rounded-xl border text-xs font-bold"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    عرض كل مواد التخصص
                  </button>
                )}
              </div>

              {/* Per-Subject Coverage & Gaps */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {SUBJECT_FOUNDATION_MAPS.filter(
                  (m) => foundationFilterSubjectId === null || m.subjectId === foundationFilterSubjectId
                ).map((m) => (
                  <div
                    key={m.subjectId}
                    className="rounded-2xl border p-4 space-y-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-sm sm:text-base">{m.subjectName}</h3>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        تغطية أنا حر: {m.anahrCoveragePercent}%
                      </span>
                    </div>

                    {m.warning && (
                      <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{m.warning}</span>
                      </div>
                    )}

                    {m.anahrVideos.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold opacity-75">من قناة «أنا حر»:</div>
                        <div className="flex flex-wrap gap-2">
                          {m.anahrVideos.map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() =>
                                setActiveVideo({
                                  title: v.title,
                                  subtitle: `${m.subjectName} • أنا حر (${v.duration})`,
                                  url: v.url,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Play className="w-3.5 h-3.5" />
                              {v.title} ({v.duration})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="text-xs font-bold opacity-75">سد الفجوات (بدائل عربية):</div>
                      <div className="flex flex-wrap gap-2">
                        {m.gapVideos.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() =>
                              setActiveVideo({
                                title: v.title,
                                subtitle: `${m.subjectName}${v.channel ? ` • ${v.channel}` : ''} (${v.duration})`,
                                url: v.url,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {v.title} ({v.duration})
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Common Level 0 Foundation */}
            <div
              className="rounded-3xl border p-5 sm:p-6 space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h3 className="text-base sm:text-lg font-black">
                التأسيس المشترك (المستوى صفر — قناة «أنا حر»)
              </h3>
              <div className="space-y-4">
                {COMMON_FOUNDATION_SECTIONS.map((sec) => (
                  <div key={sec.id} className="space-y-2">
                    <div className="font-bold text-sm">{sec.title}</div>
                    <div className="flex flex-wrap gap-2">
                      {sec.videos.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            setActiveVideo({
                              title: v.title,
                              subtitle: `${sec.title} • ${sec.subtitle} (${v.duration})`,
                              url: v.url,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:border-indigo-500 transition-colors"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <Play className="w-3.5 h-3.5 text-indigo-500" />
                          {v.title} ({v.duration})
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bonus: History of Numbers */}
            <div
              className="rounded-3xl border p-5 sm:p-6 space-y-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h3 className="text-base font-black">
                بونص — فلسفة وتاريخ الرياضيات (سلسلة History of Numbers للفصل الثالث)
              </h3>
              <div className="flex flex-wrap gap-2">
                {HISTORY_OF_NUMBERS_BONUS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      setActiveVideo({
                        title: v.title,
                        subtitle: `History of Numbers — أنا حر (${v.duration})`,
                        url: v.url,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {v.title} ({v.duration})
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Embedded YouTube Player Modal */}
      <FinalsVideoModal
        video={activeVideo}
        isCompleted={Boolean(activeVideo?.chapterId && doneChapters[activeVideo.chapterId])}
        onToggleComplete={
          activeVideo?.chapterId
            ? () => toggleChapter(activeVideo.chapterId!)
            : undefined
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
    subject.chapters.length > 0
      ? Math.round((doneInSubject / subject.chapters.length) * 100)
      : 0;
  const hasFoundation = Boolean(getSubjectFoundationById(subject.subjectId));

  return (
    <article
      className="rounded-3xl border p-4 sm:p-6 space-y-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg sm:text-xl font-black">{subject.name}</h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                subject.category === 'specialty'
                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
              }`}
            >
              {subject.category === 'specialty' ? 'تخصص' : 'تربوي'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <span>👨‍🏫 {subject.doctor}</span>
            <span>📅 الامتحان: {subject.examDate}</span>
            <span className="font-bold text-rose-600 dark:text-rose-400">
              {days > 0 ? `باقي ${days} يوم` : days === 0 ? 'الامتحان اليوم!' : 'انتهى الامتحان'}
            </span>
            {subject.totalVideoHours && <span>🎬 {subject.totalVideoHours}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasFoundation && (
            <button
              type="button"
              onClick={onOpenFoundation}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold hover:border-emerald-500 text-emerald-700 dark:text-emerald-300"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              🧱 محتاج تأسيس؟
            </button>
          )}
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            {pct}% ({doneInSubject}/{subject.chapters.length})
          </div>
        </div>
      </div>

      {/* External Platform Notice (Number Theory) */}
      {subject.isExternalPlatform && subject.externalPlatformNote && (
        <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-xs sm:text-sm text-sky-800 dark:text-sky-200 flex items-start gap-2">
          <BookOpen className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{subject.externalPlatformNote}</span>
        </div>
      )}

      {/* Book Alerts */}
      {subject.bookAlerts && subject.bookAlerts.length > 0 && (
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1">
          {subject.bookAlerts.map((alert, idx) => (
            <div key={idx} className="text-xs text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{alert}</span>
            </div>
          ))}
        </div>
      )}

      {/* Finals PDFs Pack (Always visible in both Rescue & Full modes) */}
      {subject.files.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-extrabold opacity-75 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-amber-500" />
            ملفات الفاينال والزتونة (تحميل مباشر):
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {subject.files.map((file) => {
              const meta = fileBadgeMeta(file.category);
              return (
                <a
                  key={file.key}
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-2xl border hover:border-indigo-500 transition-all flex items-center justify-between gap-2 group"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0 space-y-1">
                    <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${meta.cls}`}>
                      {meta.label}
                    </span>
                    <div className="text-xs font-bold leading-snug line-clamp-2 group-hover:text-indigo-500 transition-colors">
                      {file.title}
                    </div>
                  </div>
                  <Download className="w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100 group-hover:text-indigo-500" />
                </a>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Mode: Chapters + Videos + Portal Lecture Links */}
      {mode === 'full' && subject.chapters.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-xs font-extrabold opacity-75">خريطة الفصول والشرح:</div>
          {subject.chapters.map((chapter) => {
            const checked = Boolean(doneChapters[chapter.id]);
            return (
              <div
                key={chapter.id}
                className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${
                  checked ? 'border-emerald-500/40 bg-emerald-500/5' : ''
                }`}
                style={!checked ? { borderColor: 'var(--border-subtle)' } : undefined}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleChapter(chapter.id)}
                    className="flex items-start gap-2.5 text-right flex-1"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 opacity-40 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <div className={`font-bold text-sm ${checked ? 'line-through opacity-70' : ''}`}>
                        {chapter.title}
                        {chapter.pages && (
                          <span className="mr-2 text-[11px] font-normal opacity-75">({chapter.pages})</span>
                        )}
                      </div>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {chapter.summary}
                      </p>
                    </div>
                  </button>
                </div>

                {chapter.trapNote && (
                  <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-xl">
                    {chapter.trapNote}
                  </div>
                )}

                {/* Videos + Portal Lectures */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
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
                      className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {vid.title} ({vid.duration})
                    </button>
                  ))}

                  {chapter.lectureIds && chapter.lectureIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {chapter.lectureIds.map((lecId, i) => (
                        <Link
                          key={lecId}
                          href={`/lecture?id=${lecId}`}
                          className="px-2.5 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          محاضرة {i + 1}
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
