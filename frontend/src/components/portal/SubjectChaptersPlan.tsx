'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Play } from 'lucide-react';
import type { FinalsChapter, FinalsSubject } from '@/data/finals-plan';
import FinalsVideoModal, { type ActiveVideoState } from '@/components/finals/FinalsVideoModal';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';
import { formatChapterUnit } from '@/lib/finalsFormatters';

const CHAPTERS_STORAGE_KEY = 'bsu_finals_done_chapters_v1';
const VIDEOS_STORAGE_KEY = 'bsu_finals_done_videos_v1';

interface SubjectChaptersPlanProps {
  subject: FinalsSubject;
}

/**
 * Minimal Linear-style chapter & video progress tracker for Specialty subjects.
 * Unmistakable circular checkboxes, clean subtle dividers, and bidi-safe metadata.
 */
export default function SubjectChaptersPlan({ subject }: SubjectChaptersPlanProps) {
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});
  const [doneVideos, setDoneVideos] = useState<Record<string, boolean>>({});
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);

  useEffect(() => {
    try {
      const rawChapters = localStorage.getItem(CHAPTERS_STORAGE_KEY);
      if (rawChapters) {
        const obj = JSON.parse(rawChapters);
        if (obj && typeof obj === 'object') setDoneChapters(obj);
      }
      const rawVideos = localStorage.getItem(VIDEOS_STORAGE_KEY);
      if (rawVideos) {
        const obj = JSON.parse(rawVideos);
        if (obj && typeof obj === 'object') setDoneVideos(obj);
      }
    } catch {}
  }, [subject.subjectId]);

  const toggleChapterDone = (chapter: FinalsChapter) => {
    const nextVal = !doneChapters[chapter.id];
    setDoneChapters((prev) => {
      const next = { ...prev, [chapter.id]: nextVal };
      try {
        localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      if (nextVal) {
        trackFinalsActivity('finals_chapter_done', { subjectId: subject.subjectId, chapterId: chapter.id });
      }
      return next;
    });
    // Sync all videos in this chapter with the chapter toggle so progress bar stays accurate
    setDoneVideos((prev) => {
      const next = { ...prev };
      for (const v of chapter.videos) {
        next[v.id] = nextVal;
      }
      try {
        localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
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

      if (chapter && chapter.videos.length > 0) {
        const allWatched = chapter.videos.every((v) => Boolean(next[v.id]));
        setDoneChapters((prevCh) => {
          if (Boolean(prevCh[chapter.id]) === allWatched) return prevCh;
          const nextCh = { ...prevCh, [chapter.id]: allWatched };
          try {
            localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(nextCh));
          } catch {}
          return nextCh;
        });
      }
      return next;
    });
  };

  const chaptersWithVideos: FinalsChapter[] = subject.chapters.filter((c) => c.videos.length > 0);
  const allVideos = chaptersWithVideos.flatMap((c) => c.videos);
  const doneChaptersCount = chaptersWithVideos.filter((c) => Boolean(doneChapters[c.id])).length;
  const watchedCount = allVideos.filter((v) => Boolean(doneVideos[v.id])).length;
  const pct = allVideos.length > 0 ? Math.round((watchedCount / allVideos.length) * 100) : 0;
  const unitLabel = formatChapterUnit(chaptersWithVideos.length, subject.chapterUnit);

  if (chaptersWithVideos.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* Ultra-slim progress header */}
      <div className="flex items-center gap-2.5 text-xs px-0.5">
        <span className="font-bold shrink-0 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
          {doneChaptersCount}/{chaptersWithVideos.length} {unitLabel}
          <span className="opacity-35 mx-1.5">·</span>
          {watchedCount}/{allVideos.length} فيديو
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

      {/* Grouped minimal chapters */}
      <div className="space-y-5">
        {chaptersWithVideos.map((chapter) => {
          const isChDone = Boolean(doneChapters[chapter.id]);
          const chWatched = chapter.videos.filter((v) => Boolean(doneVideos[v.id])).length;

          return (
            <div key={chapter.id} className="space-y-2">
              {/* Quiet Chapter Header with 1-tap complete circle */}
              <div className="flex items-center justify-between gap-2 px-0.5">
                <button
                  type="button"
                  onClick={() => toggleChapterDone(chapter)}
                  className="group flex items-center gap-2 min-w-0 text-right cursor-pointer"
                  aria-label={isChDone ? `إلغاء إنهاء ${chapter.title}` : `تحديد ${chapter.title} كمكتمل`}
                >
                  <span
                    className="w-4.5 h-4.5 rounded-full flex items-center justify-center shrink-0 border transition-colors"
                    style={{
                      backgroundColor: isChDone ? 'var(--status-done)' : 'transparent',
                      borderColor: isChDone ? 'var(--status-done)' : 'var(--border-strong)',
                      color: '#FFFFFF',
                    }}
                  >
                    {isChDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                  <h4
                    className={`text-[12.5px] sm:text-[13px] font-bold leading-snug transition-opacity ${
                      isChDone ? 'opacity-50 line-through' : 'group-hover:opacity-80'
                    }`}
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {chapter.title}
                  </h4>
                </button>

                <span
                  className="text-[11px] font-semibold tabular-nums shrink-0"
                  style={{ color: isChDone ? 'var(--status-done)' : 'var(--text-muted)' }}
                >
                  {chapter.pages ? `${chapter.pages} · ` : ''}
                  {chWatched}/{chapter.videos.length}
                </span>
              </div>

              {chapter.trapNote && (
                <div
                  className="text-[11.5px] px-2.5 py-1.5 rounded-[8px] flex items-start gap-1.5 font-semibold"
                  style={{
                    backgroundColor: 'var(--status-warn-bg)',
                    color: 'var(--status-warn)',
                  }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="leading-snug">{chapter.trapNote}</span>
                </div>
              )}

              {/* Subtle flat video list with hairline dividers */}
              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {chapter.videos.map((vid) => {
                  const vidDone = Boolean(doneVideos[vid.id]);
                  return (
                    <div
                      key={vid.id}
                      className="flex items-center justify-between gap-2.5 py-2.5 px-1 transition-colors hover:bg-[var(--bg-surface)]/50"
                    >
                      {/* Unmistakable circular checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleVideoDone(vid.id, chapter)}
                        aria-label={vidDone ? 'إلغاء تحديد الفيديو' : 'تحديد الفيديو كمُشاهد'}
                        title={vidDone ? 'تمت المشاهدة' : 'علّم كمُشاهد'}
                        className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer border-[1.5px] transition-colors"
                        style={{
                          backgroundColor: vidDone ? 'var(--status-done)' : 'transparent',
                          borderColor: vidDone ? 'var(--status-done)' : 'var(--border-strong)',
                          color: vidDone ? '#FFFFFF' : 'transparent',
                        }}
                      >
                        <Check className="w-3 h-3 stroke-[2.75]" />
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
                        className="flex-1 min-w-0 flex items-center justify-between gap-2.5 text-right cursor-pointer"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div
                            dir="auto"
                            className={`text-[13px] font-bold leading-snug truncate ${
                              vidDone ? 'opacity-50 line-through' : ''
                            }`}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {vid.title}
                            {vid.isOptional && (
                              <span className="mr-1 text-[11px] font-normal opacity-75">(اختياري)</span>
                            )}
                          </div>
                          <div
                            className="flex items-center gap-1.5 text-[11.5px] tabular-nums"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <span dir="auto" className="truncate">{vid.channel}</span>
                            <span className="opacity-40">·</span>
                            <span dir="rtl" className="shrink-0">{vid.duration}</span>
                          </div>
                        </div>

                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-opacity hover:opacity-85"
                          style={{
                            backgroundColor: vidDone ? 'var(--bg-inset)' : 'var(--accent-soft)',
                            color: vidDone ? 'var(--text-muted)' : 'var(--accent)',
                          }}
                        >
                          <Play className="w-3 h-3 fill-current" />
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <FinalsVideoModal
        video={activeVideo}
        isVideoCompleted={Boolean(activeVideo?.videoId && doneVideos[activeVideo.videoId])}
        isChapterCompleted={Boolean(activeVideo?.chapterId && doneChapters[activeVideo.chapterId])}
        onToggleVideoComplete={() => {
          if (!activeVideo?.videoId) return;
          const ch = subject.chapters.find((c) => c.id === activeVideo.chapterId);
          toggleVideoDone(activeVideo.videoId, ch);
        }}
        onMarkChapterComplete={() => {
          if (!activeVideo?.chapterId) return;
          const ch = subject.chapters.find((c) => c.id === activeVideo.chapterId);
          if (ch && !doneChapters[ch.id]) toggleChapterDone(ch);
          setActiveVideo(null);
        }}
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}
