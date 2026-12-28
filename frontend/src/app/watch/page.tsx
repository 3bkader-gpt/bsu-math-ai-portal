'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import {
  getFinalsSubjectById,
  type FinalsChapter,
  type FinalsVideo,
} from '@/data/finals-plan';
import PortalVideoPlayer from '@/components/PortalVideoPlayer';
import ThemeToggle from '@/components/ThemeToggle';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

const CHAPTERS_STORAGE_KEY = 'bsu_finals_done_chapters_v1';
const VIDEOS_STORAGE_KEY = 'bsu_finals_done_videos_v1';

interface FlattenedVideoItem {
  chapter: FinalsChapter;
  video: FinalsVideo;
}

function WatchPageContent() {
  const searchParams = useSearchParams();
  const subjectId = Number(searchParams.get('s'));
  const videoId = searchParams.get('v') || '';

  const [doneVideos, setDoneVideos] = useState<Record<string, boolean>>({});

  const subject = useMemo(
    () => (Number.isFinite(subjectId) ? getFinalsSubjectById(subjectId) : undefined),
    [subjectId]
  );

  const flatList = useMemo<FlattenedVideoItem[]>(() => {
    if (!subject) return [];
    const items: FlattenedVideoItem[] = [];
    for (const ch of subject.chapters) {
      for (const vid of ch.videos) {
        items.push({ chapter: ch, video: vid });
      }
    }
    return items;
  }, [subject]);

  const currentIdx = useMemo(() => {
    if (flatList.length === 0) return -1;
    const found = flatList.findIndex((item) => item.video.id === videoId);
    return found >= 0 ? found : 0;
  }, [flatList, videoId]);

  const current = currentIdx >= 0 ? flatList[currentIdx] : null;
  const prevItem = currentIdx > 0 ? flatList[currentIdx - 1] : null;
  const nextItem = currentIdx >= 0 && currentIdx < flatList.length - 1 ? flatList[currentIdx + 1] : null;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(VIDEOS_STORAGE_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') setDoneVideos(obj);
      }
    } catch {}
  }, [subjectId, videoId]);

  useEffect(() => {
    if (!subject || !current) return;
    trackFinalsActivity('finals_video_play', {
      subjectId: subject.subjectId,
      videoId: current.video.id,
      title: current.video.title,
    });
  }, [subject, current]);

  const toggleVideoDone = () => {
    if (!current) return;
    const vidId = current.video.id;
    const ch = current.chapter;
    setDoneVideos((prev) => {
      const nextVal = !prev[vidId];
      const next = { ...prev, [vidId]: nextVal };
      try {
        localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(next));
      } catch {}

      if (ch.videos.length > 0) {
        const allWatched = ch.videos.every((v) => Boolean(next[v.id]));
        try {
          const rawCh = localStorage.getItem(CHAPTERS_STORAGE_KEY);
          const prevCh = rawCh ? JSON.parse(rawCh) : {};
          const nextCh = { ...(prevCh && typeof prevCh === 'object' ? prevCh : {}), [ch.id]: allWatched };
          localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(nextCh));
        } catch {}
      }
      return next;
    });
  };

  if (!subject || !current) {
    return (
      <div
        dir="rtl"
        className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <p className="text-sm font-bold">الفيديو غير موجود</p>
        <Link
          href="/"
          className="px-4 py-2 rounded-[8px] text-xs font-bold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          الرجوع للرئيسية
        </Link>
      </div>
    );
  }

  const isDone = Boolean(doneVideos[current.video.id]);
  const note = current.video.note || current.chapter.trapNote;

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Sticky Minimal Header (matches /lecture) */}
      <header
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
        }}
        className="sticky top-0 z-40 border-b md:backdrop-blur-md"
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-2">
          <Link
            href={`/subject?id=${subject.subjectId}&tab=chapters`}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-[8px] border text-xs sm:text-sm font-bold transition-colors hover:border-[var(--border-strong)] shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>رجوع</span>
          </Link>

          <span
            className="text-xs sm:text-sm font-bold truncate"
            style={{ color: 'var(--text-secondary)' }}
          >
            {subject.name}
          </span>

          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-6 space-y-3 sm:space-y-4">
        {/* Flat Editorial Video Title */}
        <section
          className="pb-2.5 border-b space-y-1"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-1.5 text-[11.5px] sm:text-xs font-bold flex-wrap">
            <span style={{ color: 'var(--accent)' }}>{current.chapter.title}</span>
            <span className="opacity-40">·</span>
            <span dir="auto" style={{ color: 'var(--text-muted)' }}>
              {current.video.channel}
            </span>
            <span className="opacity-40">·</span>
            <span dir="rtl" className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {current.video.duration}
            </span>
          </div>

          <h1
            dir="auto"
            className="text-[15px] sm:text-xl font-extrabold leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            {current.video.title}
          </h1>
        </section>

        {note && (
          <div
            className="px-3 py-2 rounded-[8px] flex items-start gap-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--status-warn-bg)',
              color: 'var(--status-warn)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{note}</span>
          </div>
        )}

        {/* Full-width Player */}
        <div
          className="rounded-xl overflow-hidden border bg-black"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <PortalVideoPlayer
            key={current.video.url}
            src={current.video.url}
            title={current.video.title}
            autoPlay
          />
        </div>

        {/* Clean Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={toggleVideoDone}
            className="flex-1 sm:flex-none px-4 min-h-[40px] rounded-[8px] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
            style={
              isDone
                ? {
                    backgroundColor: 'var(--status-done-bg)',
                    color: 'var(--status-done)',
                    border: '1px solid var(--status-done)',
                  }
                : {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }
            }
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{isDone ? 'تمت المشاهدة ✓' : 'خلصت الفيديو ده ✓'}</span>
          </button>

          <a
            href={current.video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 min-h-[40px] rounded-[8px] border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors hover:border-[var(--border-strong)]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span>يوتيوب</span>
          </a>
        </div>

        {/* Next / Previous Video Navigation */}
        {(prevItem || nextItem) && (
          <div
            className="pt-3 border-t grid grid-cols-2 gap-2"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {prevItem ? (
              <Link
                href={`/watch?s=${subject.subjectId}&v=${encodeURIComponent(prevItem.video.id)}`}
                className="px-3 py-2.5 rounded-[8px] border flex items-center gap-2 text-right transition-colors hover:border-[var(--border-strong)] min-w-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    السابق
                  </div>
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                    {prevItem.video.title}
                  </div>
                </div>
              </Link>
            ) : (
              <div />
            )}

            {nextItem && (
              <Link
                href={`/watch?s=${subject.subjectId}&v=${encodeURIComponent(nextItem.video.id)}`}
                className="px-3 py-2.5 rounded-[8px] border flex items-center justify-between gap-2 text-right transition-colors hover:border-[var(--accent)] min-w-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold" style={{ color: 'var(--accent)' }}>
                    الفيديو التالي
                  </div>
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                    {nextItem.video.title}
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function WatchPage() {
  return (
    <Suspense
      fallback={
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center text-sm font-semibold"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
        >
          جاري تحميل الفيديو...
        </div>
      }
    >
      <WatchPageContent />
    </Suspense>
  );
}
