'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  FINALS_SUBJECTS,
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
  getSubjectFoundationById,
  type FinalsChapter,
  type FinalsFile,
} from '@/data/finals-plan';
import FinalsVideoModal, { type ActiveVideoState } from '@/components/finals/FinalsVideoModal';
import FinalsHeader from '@/components/finals/FinalsHeader';
import { getBooksForSubject } from '@/data/full-books';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';
import { formatArabicDateFull, formatChapterUnit, formatVideoHours } from '@/lib/finalsFormatters';

const CHAPTERS_STORAGE_KEY = 'bsu_finals_done_chapters_v1';
const VIDEOS_STORAGE_KEY = 'bsu_finals_done_videos_v1';

function fileCategoryMeta(cat: FinalsFile['category']): { label: string; tone: 'accent' | 'urgent' | 'warn' } {
  switch (cat) {
    case 'zatouna':
      return { label: 'الزتونة', tone: 'warn' };
    case 'exam':
      return { label: 'امتحان', tone: 'urgent' };
    case 'guide':
      return { label: 'دليل تقفيل', tone: 'accent' };
    default:
      return { label: 'شيت / حل', tone: 'accent' };
  }
}

export default function FinalsSubjectPage() {
  const [subjectId, setSubjectId] = useState<number>(FINALS_SUBJECTS[0].subjectId);
  const [tab, setTab] = useState<'rescue' | 'full'>('full');
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});
  const [doneVideos, setDoneVideos] = useState<Record<string, boolean>>({});
  const [openChapterId, setOpenChapterId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);

  const activePillRef = useRef<HTMLButtonElement | null>(null);
  const todayISO = useMemo(() => getCairoDateISO(), []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const idParam = Number(params.get('id'));
      let resolvedId = FINALS_SUBJECTS[0].subjectId;
      if (Number.isFinite(idParam) && getFinalsSubjectById(idParam)) {
        resolvedId = idParam;
        setSubjectId(idParam);
      }
      const modeParam = params.get('mode');
      if (modeParam === 'rescue' || modeParam === 'full') {
        setTab(modeParam);
      }

      let parsedChapters: Record<string, boolean> = {};
      const rawChapters = localStorage.getItem(CHAPTERS_STORAGE_KEY);
      if (rawChapters) {
        const obj = JSON.parse(rawChapters);
        if (obj && typeof obj === 'object') parsedChapters = obj;
      }
      setDoneChapters(parsedChapters);

      const rawVideos = localStorage.getItem(VIDEOS_STORAGE_KEY);
      if (rawVideos) {
        const obj = JSON.parse(rawVideos);
        if (obj && typeof obj === 'object') setDoneVideos(obj);
      }

      const sub = getFinalsSubjectById(resolvedId) || FINALS_SUBJECTS[0];
      trackFinalsActivity('finals_visit', { page: 'subject', subjectId: sub.subjectId }, `visit_sub_${sub.subjectId}`);
      const firstUndone = sub.chapters.find((c) => !c.comingSoon && !parsedChapters[c.id]) || sub.chapters[0];
      if (firstUndone) setOpenChapterId(firstUndone.id);
    } catch {}
  }, []);

  // Auto-scroll active subject pill into view on switch/mount
  useEffect(() => {
    if (activePillRef.current) {
      activePillRef.current.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [subjectId]);

  const subject = useMemo(
    () => getFinalsSubjectById(subjectId) || FINALS_SUBJECTS[0],
    [subjectId]
  );

  const syncUrlParams = (nextId: number, nextMode: 'full' | 'rescue') => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('id', String(nextId));
      url.searchParams.set('mode', nextMode);
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    } catch {}
  };

  const handleSelectSubject = (nextId: number) => {
    if (nextId === subjectId) return;
    setSubjectId(nextId);
    syncUrlParams(nextId, tab);
    const sub = getFinalsSubjectById(nextId);
    if (sub) {
      trackFinalsActivity('finals_visit', { page: 'subject', subjectId: sub.subjectId }, `visit_sub_${sub.subjectId}`);
      const firstUndone = sub.chapters.find((c) => !c.comingSoon && !doneChapters[c.id]) || sub.chapters[0];
      setOpenChapterId(firstUndone ? firstUndone.id : null);
    }
  };

  const handleTabChange = (nextTab: 'full' | 'rescue') => {
    setTab(nextTab);
    syncUrlParams(subjectId, nextTab);
  };

  const toggleChapter = (chapterId: string, advanceToNext = false) => {
    setDoneChapters((prev) => {
      const nextVal = advanceToNext ? true : !prev[chapterId];
      const next = { ...prev, [chapterId]: nextVal };
      try {
        localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      if (nextVal) {
        trackFinalsActivity('finals_chapter_done', { subjectId, chapterId });
      }
      if (advanceToNext) {
        const idx = subject.chapters.findIndex((c) => c.id === chapterId);
        const nextChap = subject.chapters[idx + 1];
        if (nextChap) setOpenChapterId(nextChap.id);
      }
      return next;
    });
  };

  const toggleVideoDone = (videoId: string, chapter?: FinalsChapter) => {
    setDoneVideos((prev) => {
      const nextVal = !prev[videoId];
      const next = { ...prev, [videoId]: nextVal };
      try {
        localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(next));
      } catch {}

      // If this video just completed and all videos in the chapter are now done, mark chapter done
      if (nextVal && chapter && chapter.videos.length > 0) {
        const allWatched = chapter.videos.every((v) => Boolean(next[v.id]));
        if (allWatched && !doneChapters[chapter.id]) {
          toggleChapter(chapter.id, true);
        }
      }
      return next;
    });
  };

  const days = daysUntil(subject.examDate, todayISO);
  const isUrgent = days >= 0 && days <= 3;
  const isPast = days < 0;
  const doneInSubject = subject.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
  const totalInSubject = subject.chapters.length;
  const isLectureUnit = subject.chapterUnit === 'محاضرة';
  const unitLabel = formatChapterUnit(totalInSubject, subject.chapterUnit);
  const pct = totalInSubject > 0 ? Math.round((doneInSubject / totalInSubject) * 100) : 0;
  const isSubjectComplete = totalInSubject > 0 && doneInSubject === totalInSubject;
  const hasFoundation = Boolean(getSubjectFoundationById(subject.subjectId));
  const videoHours = formatVideoHours(subject.totalVideoHours);
  const quickZatounaFile = subject.files.find((f) => f.category === 'zatouna');
  const quickExamFile = subject.files.find((f) => f.category === 'exam');

  const nextUnfinishedSubject = useMemo(() => {
    return FINALS_SUBJECTS.find((s) => {
      if (s.subjectId === subject.subjectId) return false;
      const done = s.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
      return s.chapters.length > 0 && done < s.chapters.length;
    });
  }, [subject.subjectId, doneChapters]);

  const activeModalChapter = useMemo(() => {
    if (!activeVideo?.chapterId) return undefined;
    return subject.chapters.find((c) => c.id === activeVideo.chapterId);
  }, [activeVideo, subject.chapters]);

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <FinalsHeader
        backHref="/finals"
        backLabel="كل المواد"
        title={subject.shortName}
        readinessLabel={
          <>
            <span dir="ltr" className="inline-block tabular-nums">
              {pct}%
            </span>
            <span className="opacity-75">
              ({doneInSubject} من {totalInSubject})
            </span>
          </>
        }
        readinessDone={isSubjectComplete}
      />

      {/* 1-Tap Quick Subject Switcher Strip */}
      <div
        className="border-b"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto pe-4"
          style={{ scrollbarWidth: 'none' }}
          role="navigation"
          aria-label="تبديل سريع بين المواد"
        >
          {FINALS_SUBJECTS.map((sub) => {
            const isActive = sub.subjectId === subject.subjectId;
            const subDone = sub.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
            const subComplete = sub.chapters.length > 0 && subDone === sub.chapters.length;

            return (
              <button
                key={sub.subjectId}
                ref={isActive ? activePillRef : null}
                type="button"
                onClick={() => handleSelectSubject(sub.subjectId)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold transition-colors cursor-pointer"
                style={{
                  backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-inset)',
                  color: isActive ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                {subComplete && (
                  <Check
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: isActive ? 'var(--accent-fg)' : 'var(--status-done)' }}
                  />
                )}
                <span>{sub.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-6 space-y-5">
        {/* Subject Overview Card */}
        <section
          className="relative overflow-hidden rounded-2xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div
            className="absolute top-0 inset-x-0 h-[3px]"
            style={{ backgroundColor: isSubjectComplete ? 'var(--status-done)' : 'var(--accent)' }}
          />

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[12px] font-bold"
                  style={{
                    backgroundColor:
                      subject.category === 'specialty' ? 'var(--accent-soft)' : 'var(--bg-inset)',
                    color:
                      subject.category === 'specialty' ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {subject.category === 'specialty' ? 'مادة تخصص' : 'مادة تربوية'}
                </span>
                {videoHours && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[12px] font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <Clock className="w-3 h-3" />
                    {videoHours}
                  </span>
                )}
              </div>

              <h2 className="text-lg sm:text-2xl font-extrabold leading-snug">
                {subject.name}
              </h2>

              <div
                className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm"
                style={{ color: 'var(--text-muted)' }}
              >
                <span className="font-semibold">{subject.doctor}</span>
                <span className="opacity-50">·</span>
                <span>{formatArabicDateFull(subject.examDate)}</span>
              </div>
            </div>

            {/* Calendar Countdown Tile */}
            <div
              className="shrink-0 min-w-[60px] px-2.5 py-2 rounded-xl border text-center"
              style={{
                backgroundColor: isUrgent ? 'var(--status-urgent-bg)' : 'var(--bg-inset)',
                borderColor: isUrgent ? 'var(--status-urgent)' : 'var(--border-subtle)',
                color: isUrgent
                  ? 'var(--status-urgent)'
                  : isPast
                    ? 'var(--text-muted)'
                    : 'var(--text-primary)',
              }}
            >
              {days > 0 ? (
                <>
                  <div className="text-lg font-extrabold leading-none tabular-nums">{days}</div>
                  <div className="text-[10px] font-bold mt-1 opacity-85">يوم</div>
                </>
              ) : days === 0 ? (
                <div className="text-xs font-extrabold py-1">اليوم</div>
              ) : (
                <div className="text-[12px] font-bold py-1">انتهى</div>
              )}
            </div>
          </div>

          {/* Progress Bar + Quick Links */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {doneInSubject} من {totalInSubject} {unitLabel} {isLectureUnit ? 'مكتملة' : 'مكتمل'}
              </span>
              <span
                className="tabular-nums"
                style={{ color: isSubjectComplete ? 'var(--status-done)' : 'var(--accent)' }}
              >
                {pct}%
              </span>
            </div>
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-inset)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: isSubjectComplete ? 'var(--status-done)' : 'var(--accent)',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {quickZatounaFile && (
                <a
                  href={quickZatounaFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackFinalsActivity('finals_pdf_open', {
                      subjectId: subject.subjectId,
                      fileKey: quickZatounaFile.key,
                      category: quickZatounaFile.category,
                      source: 'subject_overview_quick',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold transition-opacity hover:opacity-90"
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>فتح الزتونة PDF</span>
                </a>
              )}
              {quickExamFile && (
                <a
                  href={quickExamFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackFinalsActivity('finals_pdf_open', {
                      subjectId: subject.subjectId,
                      fileKey: quickExamFile.key,
                      category: quickExamFile.category,
                      source: 'subject_overview_quick',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold transition-opacity hover:opacity-90"
                  style={{
                    borderColor: 'var(--status-urgent)',
                    backgroundColor: 'var(--status-urgent-bg)',
                    color: 'var(--status-urgent)',
                  }}
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>الامتحان المحلول</span>
                </a>
              )}
              {subject.subjectId === 3 && (
                <>
                  <Link
                    href="/finals/microteaching/cards"
                    className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-[8px] border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent)',
                    }}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>بطاقات الملاحظة والاسطمبة</span>
                  </Link>
                  <Link
                    href="/finals/grader"
                    className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-[8px] border text-xs font-extrabold transition-opacity hover:opacity-90"
                    style={{
                      borderColor: 'var(--status-done)',
                      backgroundColor: 'var(--status-done-bg)',
                      color: 'var(--status-done)',
                    }}
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>الامتحان التجريبي (AI)</span>
                  </Link>
                </>
              )}
              {(subject.subjectId === 11 || subject.subjectId === 2) && (
                <Link
                  href={subject.subjectId === 11 ? '/labs?lab=frenet' : '/labs?lab=torque'}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-[8px] border text-xs font-extrabold transition-opacity hover:opacity-90"
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  <Box className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {subject.subjectId === 11 ? 'مختبر 3D: إطار فرينيه' : 'مختبر 3D: عزم القوة'}
                  </span>
                </Link>
              )}
              {hasFoundation && (
                <Link
                  href={`/finals/foundation?subject=${subject.subjectId}`}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-inset)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>تأسيس المادة</span>
                </Link>
              )}
              <Link
                href="/finals/schedule"
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-inset)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>خطة الأيام</span>
              </Link>
            </div>
          </div>

          {/* Notices */}
          {subject.isExternalPlatform && subject.externalPlatformNote && (
            <div
              className="p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <BookOpen className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <span className="leading-relaxed">{subject.externalPlatformNote}</span>
            </div>
          )}

          {subject.bookAlerts && subject.bookAlerts.length > 0 && (
            <div
              className="p-3 rounded-xl border space-y-1.5"
              style={{
                backgroundColor: 'var(--status-warn-bg)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {subject.bookAlerts.map((alert, idx) => (
                <div
                  key={idx}
                  className="text-xs flex items-start gap-2 font-semibold"
                  style={{ color: 'var(--status-warn)' }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{alert}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Micro-Teaching Mock Exam & AI Handwritten Grader Card */}
        {subject.subjectId === 3 && (
          <section
            className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[12px] font-extrabold px-2 py-0.5 rounded-md"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  جديد · تصحيح بالصور
                </span>
                <span className="text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}>
                  45 درجة · ساعتان · أ.د/ عبد الرحمن برعي
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                الامتحان التجريبي المحاكي (نموذج أ) — التدريس المصغر (١)
              </h2>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                حل الورقة (أو سؤال واحد زي تحضير الدرس 15 درجة أو بطاقة الملاحظة)، صوّر خط إيدك، وخُد التصحيح وفحص الفخاخ الـ 6 فوراً.
              </p>
            </div>
            <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <Link
                href="/finals/microteaching/cards"
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-[8px] border text-xs sm:text-sm font-bold transition-colors hover:border-[var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg-inset)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>البطاقات والاسطمبة</span>
              </Link>
              <Link
                href="/finals/grader"
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-[8px] text-xs sm:text-sm font-extrabold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>ابدأ الامتحان والمصحح</span>
              </Link>
            </div>
          </section>
        )}

        {/* 100% Subject Completion Banner */}
        {isSubjectComplete && (
          <section
            className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--status-done-bg)',
              borderColor: 'var(--status-done)',
            }}
          >
            <div className="flex items-start gap-3">
              <Sparkles
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: 'var(--status-done)' }}
              />
              <div className="space-y-0.5">
                <div
                  className="font-extrabold text-sm sm:text-base"
                  style={{ color: 'var(--status-done)' }}
                >
                  عاش! خلّصت كل أبواب {subject.shortName}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  تقدر دلوقتي تراجع ملفات الزتونة والامتحانات أو تكمل على المادة اللي بعدها.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {subject.files.length > 0 && tab !== 'rescue' && (
                <button
                  type="button"
                  onClick={() => handleTabChange('rescue')}
                  className="px-3.5 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  راجع الزتونة
                </button>
              )}
              {nextUnfinishedSubject && (
                <button
                  type="button"
                  onClick={() => handleSelectSubject(nextUnfinishedSubject.subjectId)}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <span>المادة التالية: {nextUnfinishedSubject.shortName}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </section>
        )}

        {/* Segmented 2-Tab Control */}
        <section
          className="p-1.5 rounded-2xl border grid grid-cols-2 gap-1.5"
          style={{
            backgroundColor: 'var(--bg-inset)',
            borderColor: 'var(--border-subtle)',
          }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'full'}
            onClick={() => handleTabChange('full')}
            className="min-h-[42px] px-3 rounded-xl text-center text-xs sm:text-sm font-bold transition-all cursor-pointer"
            style={{
              backgroundColor: tab === 'full' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'full' ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: tab === 'full' ? 'var(--card-shadow)' : 'none',
            }}
          >
            خطة المذاكرة ({totalInSubject} {unitLabel})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rescue'}
            onClick={() => handleTabChange('rescue')}
            className="min-h-[42px] px-3 rounded-xl text-center text-xs sm:text-sm font-bold transition-all cursor-pointer"
            style={{
              backgroundColor: tab === 'rescue' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'rescue' ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: tab === 'rescue' ? 'var(--card-shadow)' : 'none',
            }}
          >
            الزتونة والامتحانات ({subject.files.length} ملف)
          </button>
        </section>

        {/* Tab 1: Vertical Stepper Chapters */}
        {tab === 'full' && (
          <section className="space-y-3">
            {subject.chapters.map((chapter, idx) => {
              const checked = !chapter.comingSoon && Boolean(doneChapters[chapter.id]);
              const isOpen = openChapterId === chapter.id;
              const isNextStep =
                !chapter.comingSoon &&
                !checked &&
                subject.chapters.findIndex((c) => !c.comingSoon && !doneChapters[c.id]) === idx;
              const watchedVideosCount = chapter.videos.filter((v) =>
                Boolean(doneVideos[v.id])
              ).length;

              return (
                <div
                  key={chapter.id}
                  className="rounded-2xl border overflow-hidden transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: isNextStep
                      ? 'var(--accent)'
                      : checked
                        ? 'var(--status-done)'
                        : 'var(--border-subtle)',
                    boxShadow: isNextStep ? 'var(--card-shadow)' : 'none',
                  }}
                >
                  {/* Accordion Header */}
                  <button
                    type="button"
                    onClick={() => setOpenChapterId(isOpen ? null : chapter.id)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-right cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 tabular-nums"
                        style={{
                          backgroundColor: checked
                            ? 'var(--status-done)'
                            : isNextStep
                              ? 'var(--accent)'
                              : 'var(--bg-inset)',
                          color: checked
                            ? '#FFFFFF'
                            : isNextStep
                              ? 'var(--accent-fg)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        {checked ? <Check className="w-4 h-4" /> : idx + 1}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-extrabold text-sm sm:text-base ${checked ? 'line-through opacity-65' : ''}`}
                          >
                            {chapter.title}
                          </span>
                          {isNextStep && (
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-extrabold"
                              style={{
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-fg)',
                              }}
                            >
                              ابدأ هنا
                            </span>
                          )}
                          {chapter.comingSoon && (
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-bold border"
                              style={{
                                backgroundColor: 'var(--bg-inset)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              قريبًا
                            </span>
                          )}
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mt-0.5"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {chapter.pages && <span>{chapter.pages}</span>}
                          {chapter.videos.length > 0 && (
                            <>
                              {chapter.pages && <span className="opacity-50">·</span>}
                              <span className="tabular-nums">
                                {watchedVideosCount} من {chapter.videos.length} فيديوهات
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    )}
                  </button>

                  {/* Expanded Chapter Content */}
                  {isOpen && (
                    <div
                      className="px-4 pb-4 pt-3.5 border-t space-y-4"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <p
                        className="text-xs sm:text-sm leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {chapter.summary}
                      </p>

                      {chapter.trapNote && (
                        <div
                          className="text-xs px-3 py-2.5 rounded-xl border flex items-start gap-2 font-semibold"
                          style={{
                            backgroundColor: 'var(--status-warn-bg)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--status-warn)',
                          }}
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{chapter.trapNote}</span>
                        </div>
                      )}

                      {chapter.comingSoon && chapter.videos.length === 0 && (
                        <div
                          className="text-xs px-3 py-2.5 rounded-xl border flex items-center gap-2 font-semibold"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>قريبًا — جاري تجهيز ورفع فيديوهات هذه المحاضرة تباعًا.</span>
                        </div>
                      )}

                      {/* Step 1: Per-Video List */}
                      {chapter.videos.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span style={{ color: 'var(--text-muted)' }}>
                              أولاً — شاهد الشرح بالترتيب:
                            </span>
                            <span
                              className="tabular-nums"
                              style={{
                                color:
                                  watchedVideosCount === chapter.videos.length
                                    ? 'var(--status-done)'
                                    : 'var(--text-muted)',
                              }}
                            >
                              {watchedVideosCount} من {chapter.videos.length}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {chapter.videos.map((vid, vIdx) => {
                              const vidDone = Boolean(doneVideos[vid.id]);
                              return (
                                <div
                                  key={vid.id}
                                  className="rounded-xl border flex items-center justify-between gap-2 p-2.5 sm:p-3 transition-colors"
                                  style={{
                                    backgroundColor: 'var(--bg-inset)',
                                    borderColor: vidDone
                                      ? 'var(--status-done)'
                                      : 'var(--border-subtle)',
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleVideoDone(vid.id, chapter)}
                                    aria-label={vidDone ? 'إلغاء تحديد الفيديو' : 'تحديد الفيديو كمُشاهد'}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 tabular-nums cursor-pointer transition-colors"
                                    style={{
                                      backgroundColor: vidDone
                                        ? 'var(--status-done)'
                                        : 'var(--bg-surface)',
                                      color: vidDone ? '#FFFFFF' : 'var(--text-secondary)',
                                      border: vidDone ? 'none' : '1px solid var(--border-subtle)',
                                    }}
                                  >
                                    {vidDone ? <Check className="w-3.5 h-3.5" /> : vIdx + 1}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      trackFinalsActivity('finals_video_play', {
                                        subjectId: subject.subjectId,
                                        videoId: vid.id,
                                        title: vid.title,
                                      });
                                      setActiveVideo({
                                        videoId: vid.id,
                                        title: vid.title,
                                        subtitle: `${subject.shortName} · ${vid.channel} (${vid.duration})`,
                                        url: vid.url,
                                        note: vid.note || chapter.trapNote,
                                        chapterId: chapter.id,
                                        isMultiVideoChapter: chapter.videos.length > 1,
                                      });
                                    }}
                                    className="flex-1 min-w-0 flex items-center justify-between gap-2 text-right cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div
                                        className={`text-xs sm:text-sm font-bold truncate ${vidDone ? 'opacity-70 line-through' : ''}`}
                                      >
                                        {vid.title}
                                        {vid.isOptional && (
                                          <span className="mr-1.5 text-[12px] font-normal opacity-75">
                                            (اختياري / بديل)
                                          </span>
                                        )}
                                      </div>
                                      <div
                                        className="text-[12px] tabular-nums"
                                        style={{ color: 'var(--text-muted)' }}
                                      >
                                        {vid.channel} · {vid.duration}
                                      </div>
                                    </div>

                                    <span
                                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                      style={{
                                        backgroundColor: 'var(--accent-soft)',
                                        color: 'var(--accent)',
                                      }}
                                    >
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                    </span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Step 2: Portal Lectures */}
                      {chapter.lectureIds && chapter.lectureIds.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                            {chapter.videos.length > 0
                              ? 'ثانياً — راجع الملخص والكويز على المنصة:'
                              : 'ذاكر المحاضرات والملخصات على المنصة:'}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {chapter.lectureIds.map((lecId, i) => (
                              <Link
                                key={lecId}
                                href={`/lecture?id=${lecId}`}
                                className="px-3 min-h-[38px] rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors hover:border-[var(--border-strong)]"
                                style={{
                                  backgroundColor: 'var(--bg-inset)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <span>
                                  {chapter.lectureIds && chapter.lectureIds.length === 1
                                    ? 'ملخص وكويز المحاضرة على المنصة'
                                    : `محاضرة ${i + 1}`}
                                </span>
                                <ExternalLink
                                  className="w-3.5 h-3.5"
                                  style={{ color: 'var(--accent)' }}
                                />
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Step 3: Complete & Advance CTA */}
                      {!chapter.comingSoon && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => toggleChapter(chapter.id, !checked)}
                            className="w-full min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90 cursor-pointer"
                            style={
                              checked
                                ? {
                                    backgroundColor: 'var(--bg-inset)',
                                    color: 'var(--text-secondary)',
                                    border: '1px solid var(--border-subtle)',
                                  }
                                : {
                                    backgroundColor: 'var(--accent)',
                                    color: 'var(--accent-fg)',
                                  }
                            }
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              {checked
                                ? (isLectureUnit ? 'تم إنهاء هذه المحاضرة (اضغط للتراجع)' : 'تم إنهاء هذا الباب (اضغط للتراجع)')
                                : idx < subject.chapters.length - 1
                                  ? (isLectureUnit ? 'خلصت المحاضرة دي ← افتح المحاضرة اللي بعدها' : 'خلصت الباب ده ← افتح الباب اللي بعده')
                                  : (isLectureUnit ? 'خلصت آخر محاضرة في المادة ✓' : 'خلصت آخر باب في المادة ✓')}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {/* Tab 2: Rescue (PDFs & Files + Full Textbooks) */}
        {tab === 'rescue' && (
          <section className="space-y-2.5">
            {(() => {
              const subjectBooks = getBooksForSubject(subject.subjectId);
              const hasAnyResources = subjectBooks.length > 0 || subject.files.length > 0;
              if (!hasAnyResources) {
                return (
                  <div
                    className="rounded-2xl border p-8 text-center space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <BookOpen
                      className="w-7 h-7 mx-auto"
                      style={{ color: 'var(--accent)' }}
                    />
                    <div className="font-bold text-sm">
                      هذه المادة تعتمد على منصة الدكتور ومحاضرات المنصة.
                    </div>
                  </div>
                );
              }
              return (
                <>
                  {subjectBooks.length > 0 && (
                    <div
                      className="p-4 rounded-2xl border space-y-3"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--accent)',
                        boxShadow: 'var(--card-shadow)',
                      }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            <BookOpen className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[12px] font-bold"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent)',
                                }}
                              >
                                كتاب الدكتور PDF
                              </span>
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[12px] font-bold"
                                style={{
                                  backgroundColor: 'var(--bg-inset)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                {subjectBooks.length > 1 ? 'مترجم + أصلي' : subjectBooks[0].sizeLabel}
                              </span>
                            </div>
                            <div className="text-sm sm:text-base font-extrabold truncate">
                              {subjectBooks.length > 1 ? `كتاب ${subject.name}` : subjectBooks[0].title}
                            </div>
                          </div>
                        </div>

                        {subjectBooks.length === 1 && (
                          <a
                            href={subjectBooks[0].url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackFinalsActivity('finals_pdf_open', {
                                subjectId: subject.subjectId,
                                fileKey: subjectBooks[0].key,
                                category: 'full_book',
                              })
                            }
                            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-xs font-extrabold"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-fg)',
                            }}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>افتح الكتاب</span>
                          </a>
                        )}
                      </div>

                      {subjectBooks.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {subjectBooks.map((book, idx) => (
                            <a
                              key={book.id}
                              href={book.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                trackFinalsActivity('finals_pdf_open', {
                                  subjectId: subject.subjectId,
                                  fileKey: book.key,
                                  category: 'full_book',
                                })
                              }
                              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-xl text-xs font-extrabold border transition-opacity hover:opacity-90"
                              style={
                                idx === 0
                                  ? {
                                      backgroundColor: 'var(--accent)',
                                      borderColor: 'var(--accent)',
                                      color: 'var(--accent-fg)',
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-inset)',
                                      borderColor: 'var(--border-subtle)',
                                      color: 'var(--text-primary)',
                                    }
                              }
                            >
                              <Download className="w-3.5 h-3.5 shrink-0" />
                              <span>{book.shortLabel || book.title} ({book.sizeLabel})</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {subject.files.map((file) => {
                const meta = fileCategoryMeta(file.category);
                const badgeStyle =
                  meta.tone === 'warn'
                    ? { backgroundColor: 'var(--status-warn-bg)', color: 'var(--status-warn)' }
                    : meta.tone === 'urgent'
                      ? { backgroundColor: 'var(--status-urgent-bg)', color: 'var(--status-urgent)' }
                      : { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' };

                return (
                  <a
                    key={file.key}
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackFinalsActivity('finals_pdf_open', {
                        subjectId: subject.subjectId,
                        fileKey: file.key,
                        category: file.category,
                      })
                    }
                    className="p-4 rounded-2xl border flex items-center justify-between gap-3 transition-colors hover:border-[var(--border-strong)]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      boxShadow: 'var(--card-shadow)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={badgeStyle}
                      >
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-[12px] font-bold"
                          style={badgeStyle}
                        >
                          {meta.label}
                        </span>
                        <div className="text-sm sm:text-base font-extrabold truncate">
                          {file.title}
                        </div>
                      </div>
                    </div>

                    <span
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span className="hidden xs:inline">افتح</span>
                    </span>
                  </a>
                );
              })}
                </>
              );
            })()}
          </section>
        )}
      </main>

      <FinalsVideoModal
        video={activeVideo}
        isVideoCompleted={Boolean(activeVideo?.videoId && doneVideos[activeVideo.videoId])}
        isChapterCompleted={Boolean(activeVideo?.chapterId && doneChapters[activeVideo.chapterId])}
        onToggleVideoComplete={
          activeVideo?.videoId
            ? () => toggleVideoDone(activeVideo.videoId!, activeModalChapter)
            : undefined
        }
        onMarkChapterComplete={
          activeVideo?.chapterId
            ? () => {
                toggleChapter(activeVideo.chapterId!, true);
                setActiveVideo(null);
              }
            : undefined
        }
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}
