'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Circle,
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
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);

  const todayISO = useMemo(() => getCairoDateISO(), []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const idParam = Number(params.get('id'));
      if (Number.isFinite(idParam) && getFinalsSubjectById(idParam)) {
        setSubjectId(idParam);
      }
      const modeParam = params.get('mode');
      if (modeParam === 'rescue' || modeParam === 'full') {
        setTab(modeParam);
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') setDoneChapters(parsed);
      }
    } catch {}
  }, []);

  const subject = useMemo(
    () => getFinalsSubjectById(subjectId) || FINALS_SUBJECTS[0],
    [subjectId]
  );

  const toggleChapter = (chapterId: string) => {
    setDoneChapters((prev) => {
      const next = { ...prev, [chapterId]: !prev[chapterId] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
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

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* Subject Overview Card */}
        <section
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold">{subject.name}</h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                <span>{subject.doctor}</span>
                <span>•</span>
                <span>الامتحان: {subject.examDate}</span>
                <span>•</span>
                <span
                  className="font-semibold"
                  style={{ color: days <= 3 && days >= 0 ? 'var(--accent-rose)' : 'var(--text-secondary)' }}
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

          {/* Progress Bar */}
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
                <div key={idx} className="text-xs flex items-start gap-1.5" style={{ color: 'var(--text-secondary)' }}>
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
            onClick={() => setTab('rescue')}
            className="py-2.5 px-3 rounded-lg text-center text-xs sm:text-sm font-bold transition-all"
            style={{
              backgroundColor: tab === 'rescue' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'rescue' ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: tab === 'rescue' ? 'var(--card-shadow)' : 'none',
            }}
          >
            ليلة الامتحان (الزتونة والملفات)
          </button>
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
            المنهج كامل (الفصول والفيديوهات)
          </button>
        </section>

        {/* Tab 1: Rescue (PDFs & Files) */}
        {tab === 'rescue' && (
          <section className="space-y-3">
            {subject.files.length === 0 ? (
              <div
                className="rounded-2xl border p-6 text-center text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                هذه المادة تعتمد على منصة الدكتور ومحاضرات البوابة (افتح تبويب &quot;المنهج كامل&quot;).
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

        {/* Tab 2: Full (Chapters + Videos + Portal Lectures) */}
        {tab === 'full' && (
          <section className="space-y-3">
            {subject.chapters.map((chapter) => {
              const checked = Boolean(doneChapters[chapter.id]);
              return (
                <div
                  key={chapter.id}
                  className="p-4 sm:p-5 rounded-2xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleChapter(chapter.id)}
                    className="flex items-start gap-3 text-right w-full"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }} />
                    )}
                    <div className="space-y-1">
                      <div className={`font-bold text-sm sm:text-base ${checked ? 'line-through opacity-60' : ''}`}>
                        {chapter.title}
                        {chapter.pages && (
                          <span className="mr-2 text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                            ({chapter.pages})
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {chapter.summary}
                      </p>
                    </div>
                  </button>

                  {chapter.trapNote && (
                    <div
                      className="text-xs px-3 py-2 rounded-xl"
                      style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}
                    >
                      {chapter.trapNote}
                    </div>
                  )}

                  {(chapter.videos.length > 0 || (chapter.lectureIds && chapter.lectureIds.length > 0)) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {chapter.videos.map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() =>
                            setActiveVideo({
                              title: vid.title,
                              subtitle: `${subject.shortName} • ${vid.channel} (${vid.duration})`,
                              url: vid.url,
                              note: vid.note || chapter.trapNote,
                              chapterId: chapter.id,
                            })
                          }
                          className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-80"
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
                          className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 hover:opacity-80"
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
