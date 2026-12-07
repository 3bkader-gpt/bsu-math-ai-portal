'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Play } from 'lucide-react';
import {
  COMMON_FOUNDATION_SECTIONS,
  HISTORY_OF_NUMBERS_BONUS,
  SUBJECT_FOUNDATION_MAPS,
  type FoundationVideo,
} from '@/data/finals-plan';
import FinalsVideoModal, { type ActiveVideoState } from '@/components/finals/FinalsVideoModal';
import FinalsHeader from '@/components/finals/FinalsHeader';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

const VIDEOS_STORAGE_KEY = 'bsu_finals_done_videos_v1';

export default function FinalsFoundationPage() {
  const [filterSubjectId, setFilterSubjectId] = useState<number | null>(null);
  const [doneVideos, setDoneVideos] = useState<Record<string, boolean>>({});
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);

  useEffect(() => {
    trackFinalsActivity('finals_visit', { page: 'foundation' }, 'visit_foundation');
    try {
      const params = new URLSearchParams(window.location.search);
      const sub = Number(params.get('subject'));
      if (Number.isFinite(sub) && sub > 0) setFilterSubjectId(sub);

      const rawVideos = localStorage.getItem(VIDEOS_STORAGE_KEY);
      if (rawVideos) {
        const obj = JSON.parse(rawVideos);
        if (obj && typeof obj === 'object') setDoneVideos(obj);
      }
    } catch {}
  }, []);

  const toggleVideoDone = (videoId: string) => {
    setDoneVideos((prev) => {
      const next = { ...prev, [videoId]: !prev[videoId] };
      try {
        localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const renderVideoRow = (v: FoundationVideo, contextTitle: string, subjectId?: number) => {
    const isDone = Boolean(doneVideos[v.id]);
    const channelLabel = v.channel || 'أنا حر';

    return (
      <div
        key={v.id}
        className="rounded-xl border p-2.5 sm:p-3 flex items-center justify-between gap-2.5 transition-colors"
        style={{
          backgroundColor: 'var(--bg-inset)',
          borderColor: isDone ? 'var(--status-done)' : 'var(--border-subtle)',
        }}
      >
        {/* Watched Toggle */}
        <button
          type="button"
          onClick={() => toggleVideoDone(v.id)}
          aria-label={isDone ? 'إلغاء تحديد الفيديو' : 'تحديد الفيديو كمُشاهد'}
          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          style={{
            backgroundColor: isDone ? 'var(--status-done)' : 'var(--bg-surface)',
            color: isDone ? '#FFFFFF' : 'var(--text-muted)',
            border: isDone ? 'none' : '1px solid var(--border-subtle)',
          }}
        >
          <Check className="w-3.5 h-3.5" style={{ opacity: isDone ? 1 : 0.35 }} />
        </button>

        {/* Main Play Row */}
        <button
          type="button"
          onClick={() => {
            trackFinalsActivity('finals_video_play', {
              source: 'foundation',
              subjectId: subjectId ?? null,
              videoId: v.id,
              title: v.title,
            });
            setActiveVideo({
              videoId: v.id,
              title: v.title,
              subtitle: `${contextTitle} · ${channelLabel} (${v.duration})`,
              url: v.url,
            });
          }}
          className="flex-1 min-w-0 flex items-center justify-between gap-2.5 text-right cursor-pointer"
        >
          <div className="min-w-0">
            <div
              className={`text-xs sm:text-sm font-bold truncate ${isDone ? 'line-through opacity-70' : ''}`}
            >
              {v.title}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {channelLabel}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {v.duration}
            </span>
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
            </span>
          </div>
        </button>
      </div>
    );
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <FinalsHeader
        backHref="/finals"
        backLabel="وضع الفاينال"
        title="خريطة التأسيس"
      />

      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-6 space-y-6">
        {/* Subject Filter Pill Bar */}
        <section className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold">
              تأسيس كل مادة تخصص وسد الفجوات
            </h2>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              فيديوهات قناة «أنا حر» (@anaHr) مع بدائل عربية مفحوصة لكل مادة.
            </p>
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 pe-4"
            style={{ scrollbarWidth: 'none' }}
          >
            <button
              type="button"
              onClick={() => setFilterSubjectId(null)}
              className="shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: filterSubjectId === null ? 'var(--accent)' : 'var(--bg-surface)',
                color: filterSubjectId === null ? 'var(--accent-fg)' : 'var(--text-secondary)',
                borderColor: filterSubjectId === null ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              كل المواد ({SUBJECT_FOUNDATION_MAPS.length})
            </button>
            {SUBJECT_FOUNDATION_MAPS.map((m) => {
              const active = filterSubjectId === m.subjectId;
              return (
                <button
                  key={m.subjectId}
                  type="button"
                  onClick={() => setFilterSubjectId(m.subjectId)}
                  className="shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  {m.subjectName}
                </button>
              );
            })}
          </div>

          <div className="space-y-4">
            {SUBJECT_FOUNDATION_MAPS.filter(
              (m) => filterSubjectId === null || m.subjectId === filterSubjectId
            ).map((m) => (
              <section
                key={m.subjectId}
                className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--card-shadow)',
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-sm sm:text-base">{m.subjectName}</h3>
                    <span
                      className="text-xs font-extrabold tabular-nums"
                      style={{ color: 'var(--accent)' }}
                    >
                      تغطية أنا حر: {m.anahrCoveragePercent}%
                    </span>
                  </div>

                  {/* Coverage Progress Bar */}
                  <div
                    className="w-full h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-inset)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${m.anahrCoveragePercent}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>
                </div>

                {m.warning && (
                  <div
                    className="p-3 rounded-xl border text-xs flex items-start gap-2 font-semibold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--status-warn-bg)',
                      color: 'var(--status-warn)',
                    }}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{m.warning}</span>
                  </div>
                )}

                <div className="space-y-2">
                  {[...m.anahrVideos, ...m.gapVideos].map((v) =>
                    renderVideoRow(v, m.subjectName, m.subjectId)
                  )}
                </div>
              </section>
            ))}
          </div>
        </section>

        {/* Common Level-0 Foundation */}
        <section
          className="rounded-2xl border p-4 sm:p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <h2 className="text-base font-extrabold">
            التأسيس المشترك (المستوى صفر — قناة «أنا حر»)
          </h2>
          <div className="space-y-4">
            {COMMON_FOUNDATION_SECTIONS.map((sec) => (
              <div key={sec.id} className="space-y-2">
                <div className="font-bold text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {sec.title}
                </div>
                <div className="space-y-2">
                  {sec.videos.map((v) => renderVideoRow(v, sec.title))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bonus Section */}
        <section
          className="rounded-2xl border p-4 sm:p-5 space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <h2 className="text-sm sm:text-base font-extrabold">
            بونص — فلسفة وتاريخ الرياضيات (سلسلة History of Numbers)
          </h2>
          <div className="space-y-2">
            {HISTORY_OF_NUMBERS_BONUS.map((v) => renderVideoRow(v, 'History of Numbers'))}
          </div>
        </section>
      </main>

      <FinalsVideoModal
        video={activeVideo}
        isVideoCompleted={Boolean(activeVideo?.videoId && doneVideos[activeVideo.videoId])}
        onToggleVideoComplete={
          activeVideo?.videoId ? () => toggleVideoDone(activeVideo.videoId!) : undefined
        }
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}
