'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Play,
} from 'lucide-react';
import type { FinalsChapter, FinalsSubject } from '@/data/finals-plan';
import FinalsVideoModal, { type ActiveVideoState } from '@/components/finals/FinalsVideoModal';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';
import { formatChapterUnit } from '@/lib/finalsFormatters';

const CHAPTERS_STORAGE_KEY = 'bsu_finals_done_chapters_v1';
const VIDEOS_STORAGE_KEY = 'bsu_finals_done_videos_v1';

interface SubjectChaptersPlanProps {
  subject: FinalsSubject;
}

export default function SubjectChaptersPlan({ subject }: SubjectChaptersPlanProps) {
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});
  const [doneVideos, setDoneVideos] = useState<Record<string, boolean>>({});
  const [openChapterId, setOpenChapterId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);

  useEffect(() => {
    try {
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

      const firstUndone =
        subject.chapters.find((c) => !c.comingSoon && !parsedChapters[c.id]) ||
        subject.chapters[0];
      setOpenChapterId(firstUndone ? firstUndone.id : null);
    } catch {}
  }, [subject.subjectId, subject.chapters]);

  const toggleChapter = (chapterId: string, advanceToNext = false) => {
    setDoneChapters((prev) => {
      const nextVal = advanceToNext ? true : !prev[chapterId];
      const next = { ...prev, [chapterId]: nextVal };
      try {
        localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      if (nextVal) {
        trackFinalsActivity('finals_chapter_done', { subjectId: subject.subjectId, chapterId });
      }
      if (advanceToNext) {
        const idx = subject.chapters.findIndex((c) => c.id === chapterId);
        const upcoming = subject.chapters.slice(idx + 1).find((c) => !c.comingSoon && !next[c.id]);
        setOpenChapterId(upcoming ? upcoming.id : null);
      }
      return next;
    });
  };

  const toggleVideoDone = (videoId: string, chapter: FinalsChapter) => {
    setDoneVideos((prev) => {
      const nextVal = !prev[videoId];
      const next = { ...prev, [videoId]: nextVal };
      try {
        localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      if (nextVal && chapter.videos.length > 0) {
        const allWatched = chapter.videos.every((v) => Boolean(next[v.id]));
        if (allWatched && !doneChapters[chapter.id] && !chapter.comingSoon) {
          toggleChapter(chapter.id, false);
        }
      }
      return next;
    });
  };

  const totalChapters = subject.chapters.length;
  const completedCount = subject.chapters.filter((c) => !c.comingSoon && Boolean(doneChapters[c.id])).length;
  const pct = totalChapters > 0 ? Math.round((completedCount / totalChapters) * 100) : 0;
  const isLectureUnit = subject.chapterUnit === 'محاضرة';
  const unitLabel = formatChapterUnit(totalChapters, subject.chapterUnit);

  return (
    <div className="space-y-3">
      {/* Slim progress strip */}
      <div className="flex items-center gap-2.5 text-xs">
        <span className="font-bold shrink-0 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
          {completedCount} / {totalChapters} {unitLabel}
        </span>
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-inset)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              backgroundColor: pct === 100 ? 'var(--status-done)' : 'var(--accent)',
            }}
          />
        </div>
        <span
          className="font-bold tabular-nums shrink-0"
          style={{ color: pct === 100 ? 'var(--status-done)' : 'var(--text-muted)' }}
        >
          {pct}%
        </span>
      </div>

      {/* Flat editorial accordion list */}
      <div className="divide-y border-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {subject.chapters.map((chapter, idx) => {
          const checked = !chapter.comingSoon && Boolean(doneChapters[chapter.id]);
          const isOpen = openChapterId === chapter.id;
          const isNextStep =
            !chapter.comingSoon &&
            !checked &&
            subject.chapters.findIndex((c) => !c.comingSoon && !doneChapters[c.id]) === idx;
          const watchedVideosCount = chapter.videos.filter((v) => Boolean(doneVideos[v.id])).length;

          return (
            <div key={chapter.id}>
              <button
                type="button"
                onClick={() => setOpenChapterId(isOpen ? null : chapter.id)}
                className="w-full py-3 px-1.5 flex items-center justify-between gap-2.5 text-right cursor-pointer transition-colors hover:bg-[var(--bg-surface)]/60"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 tabular-nums"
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
                    {checked ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-bold text-[13.5px] sm:text-sm ${checked ? 'line-through opacity-65' : ''}`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {chapter.title}
                      </span>
                      {isNextStep && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[10.5px] font-bold"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          التالي
                        </span>
                      )}
                      {chapter.comingSoon && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[10.5px] font-semibold"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          قريبًا
                        </span>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-x-2 text-[11.5px] mt-0.5"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {chapter.pages && <span>{chapter.pages}</span>}
                      {chapter.videos.length > 0 && (
                        <>
                          {chapter.pages && <span className="opacity-50">·</span>}
                          <span className="tabular-nums">
                            {watchedVideosCount}/{chapter.videos.length} فيديو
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

              {isOpen && (
                <div className="pb-3.5 pr-9 pl-1.5 space-y-2.5">
                  {chapter.summary && (
                    <p
                      className="text-[12.5px] sm:text-[13px] leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {chapter.summary}
                    </p>
                  )}

                  {chapter.trapNote && (
                    <div
                      className="text-xs px-2.5 py-2 rounded-[8px] flex items-start gap-2 font-semibold"
                      style={{
                        backgroundColor: 'var(--status-warn-bg)',
                        color: 'var(--status-warn)',
                      }}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{chapter.trapNote}</span>
                    </div>
                  )}

                  {chapter.comingSoon && chapter.videos.length === 0 && (
                    <div
                      className="text-xs px-2.5 py-2 rounded-[8px] flex items-center gap-2 font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>قريبًا — جاري تجهيز فيديوهات هذه المحاضرة.</span>
                    </div>
                  )}

                  {chapter.videos.length > 0 && (
                    <div className="space-y-1.5">
                      {chapter.videos.map((vid, vIdx) => {
                        const vidDone = Boolean(doneVideos[vid.id]);
                        return (
                          <div
                            key={vid.id}
                            className="rounded-[8px] border flex items-center justify-between gap-2 px-2.5 py-2 transition-colors"
                            style={{
                              backgroundColor: 'var(--bg-inset)',
                              borderColor: vidDone ? 'var(--status-done)' : 'var(--border-subtle)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => toggleVideoDone(vid.id, chapter)}
                              aria-label={vidDone ? 'إلغاء تحديد الفيديو' : 'تحديد الفيديو كمُشاهد'}
                              className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-extrabold shrink-0 tabular-nums cursor-pointer"
                              style={{
                                backgroundColor: vidDone ? 'var(--status-done)' : 'var(--bg-surface)',
                                color: vidDone ? '#FFFFFF' : 'var(--text-secondary)',
                              }}
                            >
                              {vidDone ? <Check className="w-3 h-3" /> : vIdx + 1}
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
                                  className={`text-[12.5px] font-bold truncate ${vidDone ? 'opacity-65 line-through' : ''}`}
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {vid.title}
                                  {vid.isOptional && (
                                    <span className="mr-1 text-[11px] font-normal opacity-75">(اختياري)</span>
                                  )}
                                </div>
                                <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                  {vid.channel} · {vid.duration}
                                </div>
                              </div>

                              <span
                                className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent)',
                                }}
                              >
                                <Play className="w-3 h-3 fill-current" />
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {chapter.lectureIds && chapter.lectureIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {chapter.lectureIds.map((lecId, i) => (
                        <Link
                          key={lecId}
                          href={`/lecture?id=${lecId}`}
                          className="px-2.5 min-h-[32px] rounded-[8px] border text-[11.5px] font-bold inline-flex items-center gap-1 transition-colors hover:border-[var(--border-strong)]"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <span>
                            {chapter.lectureIds && chapter.lectureIds.length === 1
                              ? 'ملخص وكويز المحاضرة'
                              : `محاضرة ${i + 1}`}
                          </span>
                          <ExternalLink className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                        </Link>
                      ))}
                    </div>
                  )}

                  {!chapter.comingSoon && (
                    <button
                      type="button"
                      onClick={() => toggleChapter(chapter.id, !checked)}
                      className="w-full min-h-[36px] px-3 rounded-[8px] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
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
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {checked
                          ? isLectureUnit
                            ? 'تم إنهاء المحاضرة (اضغط للتراجع)'
                            : 'تم إنهاء الباب (اضغط للتراجع)'
                          : idx < subject.chapters.length - 1
                          ? isLectureUnit
                            ? 'خلصت المحاضرة دي ← افتح اللي بعدها'
                            : 'خلصت الباب ده ← افتح اللي بعده'
                          : isLectureUnit
                          ? 'خلصت آخر محاضرة ✓'
                          : 'خلصت آخر باب ✓'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <FinalsVideoModal
        video={activeVideo}
        isVideoCompleted={Boolean(activeVideo?.videoId && doneVideos[activeVideo.videoId])}
        isChapterCompleted={Boolean(activeVideo?.chapterId && doneChapters[activeVideo.chapterId])}
        onToggleVideoComplete={() => {
          if (!activeVideo?.videoId || !activeVideo.chapterId) return;
          const ch = subject.chapters.find((c) => c.id === activeVideo.chapterId);
          if (ch) toggleVideoDone(activeVideo.videoId, ch);
        }}
        onMarkChapterComplete={() => {
          if (!activeVideo?.chapterId) return;
          toggleChapter(activeVideo.chapterId, true);
          setActiveVideo(null);
        }}
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}
