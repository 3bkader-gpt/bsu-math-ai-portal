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
 * Flat rows, 1-tap chapter check circles, zero bloated cards or step buttons.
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
    setDoneChapters((prev) => {
      const nextVal = !prev[chapter.id];
      const next = { ...prev, [chapter.id]: nextVal };
      try {
        localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      if (nextVal) {
        trackFinalsActivity('finals_chapter_done', { subjectId: subject.subjectId, chapterId: chapter.id });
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

      // Auto-complete chapter when all its videos are checked
      if (nextVal && chapter && chapter.videos.length > 0) {
        const allWatched = chapter.videos.every((v) => Boolean(next[v.id]));
        if (allWatched && !doneChapters[chapter.id]) {
          setDoneChapters((prevCh) => {
            const nextCh = { ...prevCh, [chapter.id]: true };
            try {
              localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(nextCh));
            } catch {}
            return nextCh;
          });
        }
      }
      return next;
    });
  };

  const chaptersWithVideos: FinalsChapter[] = subject.chapters.filter((c) => c.videos.length > 0);
  const allVideos = chaptersWithVideos.flatMap((c) => c.videos);
  const doneChaptersCount = chaptersWithVideos.filter((c) => Boolean(doneChapters[c.id])).length;
  const watchedCount = allVideos.filter((v) => Boolean(doneVideos[v.id])).length;
  const pct =
    allVideos.length > 0
      ? Math.round((watchedCount / allVideos.length) * 100)
      : chaptersWithVideos.length > 0
      ? Math.round((doneChaptersCount / chaptersWithVideos.length) * 100)
      : 0;
  const unitLabel = formatChapterUnit(chaptersWithVideos.length, subject.chapterUnit);

  if (chaptersWithVideos.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* Ultra-slim progress header */}
      <div className="flex items-center gap-2.5 text-xs">
        <span className="font-bold shrink-0 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
          {doneChaptersCount}/{chaptersWithVideos.length} {unitLabel}
          <span className="opacity-40 mx-1.5">·</span>
          {watchedCount}/{allVideos.length} فيديو
        </span>
        <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-inset)' }}>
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

      {/* Grouped flat video rows with minimal 1-tap chapter check */}
      <div className="space-y-4">
        {chaptersWithVideos.map((chapter) => {
          const isChDone = Boolean(doneChapters[chapter.id]);
          const chWatched = chapter.videos.filter((v) => Boolean(doneVideos[v.id])).length;

          return (
            <div key={chapter.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  onClick={() => toggleChapterDone(chapter)}
                  className="group flex items-center gap-2 min-w-0 text-right cursor-pointer"
                  aria-label={isChDone ? `إلغاء إنهاء ${chapter.title}` : `تحديد ${chapter.title} كمكتمل`}
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors"
                    style={{
                      backgroundColor: isChDone ? 'var(--status-done)' : 'transparent',
                      borderColor: isChDone ? 'var(--status-done)' : 'var(--border-strong)',
                      color: '#FFFFFF',
                    }}
                  >
                    {isChDone && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </span>
                  <h4
                    className={`text-[13px] font-extrabold truncate transition-opacity ${
                      isChDone ? 'opacity-55 line-through' : 'group-hover:opacity-80'
                    }`}
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {chapter.title}
                  </h4>
                </button>

                <span className="text-[11px] font-medium tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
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

              <div className="divide-y border-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {chapter.videos.map((vid, vIdx) => {
                  const vidDone = Boolean(doneVideos[vid.id]);
                  return (
                    <div
                      key={vid.id}
                      className="flex items-center justify-between gap-2.5 py-2.5 px-1.5 transition-colors hover:bg-[var(--bg-surface)]/60"
                    >
                      <button
                        type="button"
                        onClick={() => toggleVideoDone(vid.id, chapter)}
                        aria-label={vidDone ? 'إلغاء تحديد الفيديو' : 'تحديد الفيديو كمُشاهد'}
                        className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-extrabold shrink-0 tabular-nums cursor-pointer border transition-colors"
                        style={{
                          backgroundColor: vidDone ? 'var(--status-done)' : 'transparent',
                          borderColor: vidDone ? 'var(--status-done)' : 'var(--border-strong)',
                          color: vidDone ? '#FFFFFF' : 'var(--text-muted)',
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
                            className={`text-[13px] font-bold truncate ${vidDone ? 'opacity-55 line-through' : ''}`}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {vid.title}
                            {vid.isOptional && (
                              <span className="mr-1 text-[11px] font-normal opacity-75">(اختياري)</span>
                            )}
                          </div>
                          <div className="text-[11.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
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
