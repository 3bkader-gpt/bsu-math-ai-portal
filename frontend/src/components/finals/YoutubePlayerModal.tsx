'use client';

import React, { useEffect } from 'react';
import { X, ExternalLink, CheckCircle2, AlertTriangle, PlayCircle } from 'lucide-react';
import { extractYoutubeEmbedUrl } from '@/data/finals-plan';

export interface ActiveVideoState {
  id: string;
  title: string;
  channel?: string;
  duration?: string;
  url: string;
  note?: string;
  trapNote?: string;
  chapterId?: string;
}

interface YoutubePlayerModalProps {
  video: ActiveVideoState | null;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onClose: () => void;
}

export default function YoutubePlayerModal({
  video,
  isCompleted,
  onToggleComplete,
  onClose,
}: YoutubePlayerModalProps) {
  useEffect(() => {
    if (!video) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [video, onClose]);

  if (!video) return null;
  const embedUrl = extractYoutubeEmbedUrl(video.url);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 md:bg-black/75 md:backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-4xl rounded-2xl sm:rounded-3xl border overflow-hidden shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold opacity-75">
              <PlayCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="truncate">{video.channel || 'فيديو شرح'}</span>
              {video.duration && <span>• {video.duration}</span>}
            </div>
            <h3 className="text-sm sm:text-base font-bold truncate mt-0.5">{video.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl hover:bg-black/10 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative w-full bg-black aspect-video">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={video.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-white gap-3 p-6 text-center">
              <p className="text-sm opacity-80">اضغط لفتح الفيديو مباشرة على يوتيوب</p>
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold"
              >
                <ExternalLink className="w-4 h-4" />
                فتح على يوتيوب
              </a>
            </div>
          )}
        </div>

        {(video.note || video.trapNote) && (
          <div className="px-4 py-3 sm:px-6 bg-amber-500/10 border-t border-amber-500/25 flex items-start gap-2.5 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
            <div className="space-y-1">
              {video.note && <p className="font-semibold">{video.note}</p>}
              {video.trapNote && <p>{video.trapNote}</p>}
            </div>
          </div>
        )}

        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold opacity-80 hover:opacity-100 underline underline-offset-4"
          >
            <ExternalLink className="w-4 h-4" />
            فتح في يوتيوب
          </a>

          <button
            type="button"
            onClick={onToggleComplete}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              isCompleted
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-sky-600 text-white hover:bg-sky-500'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {isCompleted ? 'خلصت الدرس ✓ (اضغط للإلغاء)' : 'علمت إني خلصت الدرس ✓'}
          </button>
        </div>
      </div>
    </div>
  );
}
