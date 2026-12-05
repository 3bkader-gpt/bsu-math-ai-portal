'use client';

import React, { useEffect } from 'react';
import { X, ExternalLink, CheckCircle2, AlertTriangle, PlayCircle } from 'lucide-react';
import { extractYoutubeEmbedUrl } from '@/data/finals-plan';

export interface ActiveVideoState {
  title: string;
  subtitle?: string;
  url: string;
  note?: string;
  chapterId?: string;
}

interface FinalsVideoModalProps {
  video: ActiveVideoState | null;
  isCompleted: boolean;
  onToggleComplete?: () => void;
  onClose: () => void;
}

export default function FinalsVideoModal({
  video,
  isCompleted,
  onToggleComplete,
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border overflow-hidden shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <h3 className="font-bold text-sm sm:text-base truncate" style={{ color: 'var(--text-primary)' }}>
              {video.title}
            </h3>
            {video.subtitle && (
              <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                {video.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
            aria-label="إغلاق المشغل"
          >
            <X className="w-5 h-5" style={{ color: 'var(--text-primary)' }} />
          </button>
        </div>

        {video.note && (
          <div className="px-4 py-2.5 bg-amber-500/15 border-b border-amber-500/30 flex items-start gap-2 text-xs sm:text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{video.note}</span>
          </div>
        )}

        <div className="relative w-full aspect-video bg-black">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={video.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-white p-6 text-center">
              <PlayCircle className="w-12 h-12 opacity-80" />
              <p className="text-sm">هذا الرابط يفتح مباشرة على يوتيوب.</p>
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center gap-2"
              >
                فتح على يوتيوب
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 hover:underline"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ExternalLink className="w-4 h-4" />
            فتح على يوتيوب في نافذة جديدة
          </a>

          {onToggleComplete && (
            <button
              type="button"
              onClick={onToggleComplete}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all ${
                isCompleted
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {isCompleted ? 'تم إنهاء الدرس ✓' : 'خلصت الدرس ✓'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
