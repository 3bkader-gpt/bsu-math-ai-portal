'use client';

import React, { useEffect } from 'react';
import {
  X,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  PlayCircle,
  CheckCheck,
} from 'lucide-react';
import { extractYoutubeEmbedUrl } from '@/data/finals-plan';

export interface ActiveVideoState {
  videoId?: string;
  title: string;
  subtitle?: string;
  url: string;
  note?: string;
  chapterId?: string;
  isMultiVideoChapter?: boolean;
}

interface FinalsVideoModalProps {
  video: ActiveVideoState | null;
  isVideoCompleted: boolean;
  isChapterCompleted?: boolean;
  onToggleVideoComplete?: () => void;
  onMarkChapterComplete?: () => void;
  onClose: () => void;
}

export default function FinalsVideoModal({
  video,
  isVideoCompleted,
  isChapterCompleted = false,
  onToggleVideoComplete,
  onMarkChapterComplete,
  onClose,
}: FinalsVideoModalProps) {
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
  const isDirectVideo =
    !embedUrl &&
    (/\/api\/stream\/\d+/i.test(video.url) || /\.(mp4|webm|m4v)(\?|$)/i.test(video.url));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 md:bg-black/75 md:backdrop-blur-sm p-3 sm:p-6"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border overflow-hidden shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="min-w-0">
            <h3
              className="font-extrabold text-sm sm:text-base truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              {video.title}
            </h3>
            {video.subtitle && (
              <p
                className="text-xs truncate mt-0.5"
                style={{ color: 'var(--text-muted)' }}
              >
                {video.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            aria-label="إغلاق المشغل"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Trap Note Bar */}
        {video.note && (
          <div
            className="px-4 py-2.5 border-b flex items-start gap-2 text-xs sm:text-sm shrink-0"
            style={{
              backgroundColor: 'var(--status-warn-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--status-warn)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-semibold leading-relaxed">{video.note}</span>
          </div>
        )}

        {/* 16:9 Responsive Player */}
        <div className="relative w-full aspect-video bg-black shrink-0">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={video.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : isDirectVideo ? (
            <video
              key={video.url}
              controls
              autoPlay
              playsInline
              preload="metadata"
              src={video.url}
              className="w-full h-full bg-black"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-white p-6 text-center">
              <PlayCircle className="w-12 h-12 opacity-80" />
              <p className="text-sm">هذا الرابط يفتح مباشرة على يوتيوب.</p>
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                فتح على يوتيوب
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}
        </div>

        {/* Smart Completion Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-t shrink-0"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:underline"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>فتح على يوتيوب</span>
          </a>

          <div className="flex flex-wrap items-center gap-2">
            {video.isMultiVideoChapter && onMarkChapterComplete && !isChapterCompleted && (
              <button
                type="button"
                onClick={onMarkChapterComplete}
                className="px-3 min-h-[40px] rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-inset)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <CheckCheck className="w-4 h-4 shrink-0" />
                <span>علّم على الباب كله تم</span>
              </button>
            )}

            {onToggleVideoComplete && (
              <button
                type="button"
                onClick={onToggleVideoComplete}
                className="px-4 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer"
                style={
                  isVideoCompleted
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
                <span>{isVideoCompleted ? 'تمت المشاهدة ✓' : 'خلصت الفيديو ده ✓'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
