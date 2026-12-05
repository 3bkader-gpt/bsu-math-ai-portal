'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, AlertTriangle, Play } from 'lucide-react';
import {
  COMMON_FOUNDATION_SECTIONS,
  HISTORY_OF_NUMBERS_BONUS,
  SUBJECT_FOUNDATION_MAPS,
} from '@/data/finals-plan';
import FinalsVideoModal, { type ActiveVideoState } from '@/components/finals/FinalsVideoModal';

export default function FinalsFoundationPage() {
  const [filterSubjectId, setFilterSubjectId] = useState<number | null>(null);
  const [activeVideo, setActiveVideo] = useState<ActiveVideoState | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const sub = Number(params.get('subject'));
      if (Number.isFinite(sub) && sub > 0) setFilterSubjectId(sub);
    } catch {}
  }, []);

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
    >
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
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
              وضع الفاينال
            </Link>
            <h1 className="text-base sm:text-lg font-bold">خريطة التأسيس (اختياري)</h1>
          </div>

          {filterSubjectId !== null && (
            <button
              type="button"
              onClick={() => setFilterSubjectId(null)}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              عرض كل المواد
            </button>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        <section className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold">تأسيس كل مادة تخصص وسد الفجوات</h2>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              فيديوهات قناة «أنا حر» (@anaHr) مع بدائل عربية مفحوصة لكل مادة.
            </p>
          </div>

          <div className="space-y-3">
            {SUBJECT_FOUNDATION_MAPS.filter(
              (m) => filterSubjectId === null || m.subjectId === filterSubjectId
            ).map((m) => (
              <div
                key={m.subjectId}
                className="rounded-2xl border p-4 sm:p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm sm:text-base">{m.subjectName}</h3>
                  <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    تغطية أنا حر: {m.anahrCoveragePercent}%
                  </span>
                </div>

                {m.warning && (
                  <div
                    className="p-2.5 rounded-xl border text-xs flex items-start gap-2"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface-elevated)',
                    }}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                    <span style={{ color: 'var(--text-secondary)' }}>{m.warning}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {[...m.anahrVideos, ...m.gapVideos].map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        setActiveVideo({
                          title: v.title,
                          subtitle: `${m.subjectName}${v.channel ? ` • ${v.channel}` : ' • أنا حر'} (${v.duration})`,
                          url: v.url,
                        })
                      }
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-80"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <Play className="w-3.5 h-3.5 text-red-500 fill-red-500/20 shrink-0" />
                      {v.title} ({v.duration})
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-base font-bold">التأسيس المشترك (المستوى صفر — قناة «أنا حر»)</h2>
          <div className="space-y-4">
            {COMMON_FOUNDATION_SECTIONS.map((sec) => (
              <div key={sec.id} className="space-y-2">
                <div className="font-semibold text-sm">{sec.title}</div>
                <div className="flex flex-wrap gap-2">
                  {sec.videos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        setActiveVideo({
                          title: v.title,
                          subtitle: `${sec.title} (${v.duration})`,
                          url: v.url,
                        })
                      }
                      className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <Play className="w-3.5 h-3.5 text-red-500 fill-red-500/20 shrink-0" />
                      {v.title} ({v.duration})
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-sm font-bold">
            بونص — فلسفة وتاريخ الرياضيات (سلسلة History of Numbers)
          </h2>
          <div className="flex flex-wrap gap-2">
            {HISTORY_OF_NUMBERS_BONUS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() =>
                  setActiveVideo({
                    title: v.title,
                    subtitle: `History of Numbers (${v.duration})`,
                    url: v.url,
                  })
                }
                className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <Play className="w-3.5 h-3.5 text-red-500 fill-red-500/20 shrink-0" />
                {v.title} ({v.duration})
              </button>
            ))}
          </div>
        </section>
      </main>

      <FinalsVideoModal
        video={activeVideo}
        isCompleted={false}
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}
