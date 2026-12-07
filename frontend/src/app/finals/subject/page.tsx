'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Play,
} from 'lucide-react';
import {
  FINALS_SUBJECTS,
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
  getSubjectFoundationById,
  type FinalsFile,
} from '@/data/finals-plan';
import FinalsVideoModal, { type ActiveVideoState } from '@/components/finals/FinalsVideoModal';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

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

export default function FinalsSubjectPage() {
  const [subjectId, setSubjectId] = useState<number>(FINALS_SUBJECTS[0].subjectId);
  const [tab, setTab] = useState<'rescue' | 'full'>('full');
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});
  const [openChapterId, setOpenChapterId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);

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
      let parsed: Record<string, boolean> = {};
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') parsed = obj;
      }
      setDoneChapters(parsed);

      const sub = getFinalsSubjectById(resolvedId) || FINALS_SUBJECTS[0];
      trackFinalsActivity('finals_visit', { page: 'subject', subjectId: sub.subjectId }, `visit_sub_${sub.subjectId}`);
      const firstUndone = sub.chapters.find((c) => !parsed[c.id]) || sub.chapters[0];
      if (firstUndone) setOpenChapterId(firstUndone.id);
    } catch {}
  }, []);

  const subject = useMemo(
    () => getFinalsSubjectById(subjectId) || FINALS_SUBJECTS[0],
    [subjectId]
  );

  const toggleChapter = (chapterId: string, advanceToNext = false) => {
    setDoneChapters((prev) => {
      const nextVal = advanceToNext ? true : !prev[chapterId];
      const next = { ...prev, [chapterId]: nextVal };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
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

  const days = daysUntil(subject.examDate, todayISO);
  const doneInSubject = subject.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
  const pct =
    subject.chapters.length > 0 ? Math.round((doneInSubject / subject.chapters.length) * 100) : 0;
  const hasFoundation = Boolean(getSubjectFoundationById(subject.subjectId));

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
    >
      {/* Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <Link
            href="/finals"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-75"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowRight className="w-3.5 h-3.5" />
            كل مواد الفاينال
          </Link>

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
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-5">
        {/* Subject Overview Card */}
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold">{subject.name}</h1>
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>{subject.doctor}</span>
                <span>•</span>
                <span>الامتحان: {subject.examDate}</span>
                <span>•</span>
                <span
                  className="font-semibold"
                  style={{
                    color: days <= 3 && days >= 0 ? 'var(--accent-rose)' : 'var(--text-secondary)',
                  }}
                >
                  {days > 0 ? `باقي ${days} يوم` : days === 0 ? 'الامتحان اليوم' : 'انتهى'}
                </span>
              </div>
            </div>

            {hasFoundation && (
              <Link
                href={`/finals/foundation?subject=${subject.subjectId}`}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-80"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-elevated)',
                  color: 'var(--text-secondary)',
                }}
              >
                محتاج تأسيس للمادة؟
              </Link>
            )}
          </div>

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

          {subject.bookAlerts && subject.bookAlerts.length > 0 && (
            <div
              className="p-3 rounded-xl border space-y-1"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {subject.bookAlerts.map((alert, idx) => (
                <div
                  key={idx}
                  className="text-xs flex items-start gap-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                  <span>{alert}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Clean 2-Tab Switcher */}
        <section
          className="p-1.5 rounded-xl border grid grid-cols-2 gap-1.5"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setTab('full')}
            className="py-2.5 px-3 rounded-lg text-center text-xs sm:text-sm font-bold transition-all"
            style={{
              backgroundColor: tab === 'full' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'full' ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: tab === 'full' ? 'var(--card-shadow)' : 'none',
            }}
          >
            خطة المذاكرة خطوة بخطوة
          </button>
          <button
            type="button"
            onClick={() => setTab('rescue')}
            className="py-2.5 px-3 rounded-lg text-center text-xs sm:text-sm font-bold transition-all"
            style={{
              backgroundColor: tab === 'rescue' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'rescue' ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: tab === 'rescue' ? 'var(--card-shadow)' : 'none',
            }}
          >
            ملفات الزتونة والامتحانات ({subject.files.length})
          </button>
        </section>

        {/* Tab 1: Guided Step-by-Step Roadmap */}
        {tab === 'full' && (
          <section className="space-y-3">
            {subject.chapters.map((chapter, idx) => {
              const checked = Boolean(doneChapters[chapter.id]);
              const isOpen = openChapterId === chapter.id;
              const isNextStep =
                !checked &&
                subject.chapters.findIndex((c) => !doneChapters[c.id]) === idx;

              return (
                <div
                  key={chapter.id}
                  className="rounded-2xl border overflow-hidden transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: isNextStep ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  }}
                >
                  {/* Accordion Header */}
                  <button
                    type="button"
                    onClick={() => setOpenChapterId(isOpen ? null : chapter.id)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-right"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: checked
                            ? 'var(--accent-emerald)'
                            : isNextStep
                              ? 'var(--accent-primary)'
                              : 'var(--bg-surface-elevated)',
                          color: checked || isNextStep ? '#FFFFFF' : 'var(--text-secondary)',
                        }}
                      >
                        {checked ? '✓' : idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`font-bold text-sm sm:text-base ${checked ? 'line-through opacity-60' : ''}`}>
                            {chapter.title}
                          </span>
                          {isNextStep && (
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                              style={{ backgroundColor: 'var(--accent-primary)' }}
                            >
                              ابدأ هنا
                            </span>
                          )}
                        </div>
                        {chapter.pages && (
                          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {chapter.pages}
                          </div>
                        )}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    )}
                  </button>

                  {/* Expanded Guided Steps */}
                  {isOpen && (
                    <div
                      className="px-4 pb-4 pt-3 border-t space-y-4"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {chapter.summary}
                      </p>

                      {chapter.trapNote && (
                        <div
                          className="text-xs px-3 py-2 rounded-xl flex items-start gap-2"
                          style={{
                            backgroundColor: 'var(--bg-surface-elevated)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                          <span>{chapter.trapNote}</span>
                        </div>
                      )}

                      {/* Step 1: Ordered Videos */}
                      {chapter.videos.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                            أولاً — شاهد الشرح بالترتيب:
                          </div>
                          <div className="space-y-2">
                            {chapter.videos.map((vid, vIdx) => (
                              <button
                                key={vid.id}
                                type="button"
                                onClick={() => {
                                  trackFinalsActivity('finals_video_play', {
                                    subjectId: subject.subjectId,
                                    videoId: vid.id,
                                    title: vid.title,
                                  });
                                  setActiveVideo({
                                    title: vid.title,
                                    subtitle: `${subject.shortName} • ${vid.channel} (${vid.duration})`,
                                    url: vid.url,
                                    note: vid.note || chapter.trapNote,
                                    chapterId: chapter.id,
                                  });
                                }}
                                className="w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-right hover:opacity-85 transition-opacity"
                                style={{
                                  backgroundColor: 'var(--bg-surface-elevated)',
                                  borderColor: 'var(--border-subtle)',
                                }}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      color: 'var(--text-secondary)',
                                    }}
                                  >
                                    {vIdx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-xs sm:text-sm font-semibold truncate">
                                      {vid.title}
                                      {vid.isOptional && (
                                        <span className="mr-1.5 text-[11px] font-normal opacity-75">
                                          (اختياري / بديل)
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                      {vid.channel} • {vid.duration}
                                    </div>
                                  </div>
                                </div>
                                <Play className="w-4 h-4 text-red-500 fill-red-500/20 shrink-0" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Step 2: Portal Lectures & Quizzes */}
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
                                className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-80"
                                style={{
                                  backgroundColor: 'var(--bg-surface-elevated)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                محاضرة {i + 1}
                                <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Step 3: Complete & Advance CTA */}
                      <div className="pt-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleChapter(chapter.id, !checked)}
                          className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: checked
                              ? 'var(--bg-surface-elevated)'
                              : 'var(--accent-primary)',
                            color: checked ? 'var(--text-secondary)' : '#FFFFFF',
                          }}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {checked
                            ? 'تم إنهاء هذا الباب (اضغط للتراجع)'
                            : idx < subject.chapters.length - 1
                              ? 'خلصت الباب ده ← افتح الباب اللي بعده'
                              : 'خلصت آخر باب في المادة ✓'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {/* Tab 2: Rescue (PDFs & Files) */}
        {tab === 'rescue' && (
          <section className="space-y-2.5">
            {subject.files.length === 0 ? (
              <div
                className="rounded-2xl border p-6 text-center text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                هذه المادة تعتمد على منصة الدكتور ومحاضرات المنصة.
              </div>
            ) : (
              subject.files.map((file) => {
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
                    onClick={() =>
                      trackFinalsActivity('finals_pdf_open', {
                        subjectId: subject.subjectId,
                        fileKey: file.key,
                        category: file.category,
                      })
                    }
                    className="p-4 rounded-2xl border hover:opacity-80 transition-opacity flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className={`w-5 h-5 shrink-0 ${iconColor}`} />
                      <div className="min-w-0">
                        <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          {fileCategoryLabel(file.category)}
                        </div>
                        <div className="text-sm sm:text-base font-bold truncate">{file.title}</div>
                      </div>
                    </div>
                    <Download className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  </a>
                );
              })
            )}
          </section>
        )}
      </main>

      <FinalsVideoModal
        video={activeVideo}
        isCompleted={Boolean(activeVideo?.chapterId && doneChapters[activeVideo.chapterId])}
        onToggleComplete={
          activeVideo?.chapterId ? () => toggleChapter(activeVideo.chapterId!, true) : undefined
        }
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}
