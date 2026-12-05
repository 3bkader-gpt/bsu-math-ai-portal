'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, ChevronLeft } from 'lucide-react';
import {
  EXAM_SCHEDULE_PDF_URL,
  STUDY_SCHEDULE,
  getCairoDateISO,
  getTodayScheduleBlock,
} from '@/data/finals-plan';

export default function FinalsSchedulePage() {
  const todayISO = useMemo(() => getCairoDateISO(), []);
  const todayBlock = useMemo(() => getTodayScheduleBlock(todayISO), [todayISO]);

  const phase1 = STUDY_SCHEDULE.filter((b) => b.phase === 1);
  const phase2 = STUDY_SCHEDULE.filter((b) => b.phase === 2);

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
            <h1 className="text-base sm:text-lg font-bold">خطة الأيام الكاملة</h1>
          </div>

          <a
            href={EXAM_SCHEDULE_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-semibold hover:opacity-90"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Calendar className="w-3.5 h-3.5" />
            جدول الامتحانات PDF
          </a>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-8">
        <section className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold">المرحلة 1 — معسكر التخصص (12/06 ← 12/19)</h2>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              بنخلص مواد التخصص التقيلة قبل الامتحانات عشان وقت الامتحان مفيش غير يوم واحد قبل كل مادة.
            </p>
          </div>
          <div className="space-y-2.5">
            {phase1.map((block) => {
              const isCurrent = block.id === todayBlock.id;
              return (
                <Link
                  key={block.id}
                  href={`/finals/subject?id=${block.subjectId}&mode=${block.modeHint}`}
                  className="p-4 rounded-2xl border flex items-center justify-between gap-3 hover:opacity-85 transition-opacity"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      <span>
                        {block.startDate.slice(5)} ← {block.endDate.slice(5)}
                      </span>
                      {isCurrent && (
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                          style={{ backgroundColor: 'var(--accent-primary)' }}
                        >
                          مهمة اليوم
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-sm sm:text-base">{block.title}</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {block.subtitle}
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                </Link>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold">المرحلة 2 — ماراثون الامتحانات (12/20 ← 01/17)</h2>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              مراجعة سريعة + الزتونة والامتحانات قبل كل مادة مباشرة.
            </p>
          </div>
          <div className="space-y-2.5">
            {phase2.map((block) => {
              const isCurrent = block.id === todayBlock.id;
              return (
                <Link
                  key={block.id}
                  href={`/finals/subject?id=${block.subjectId}&mode=${block.modeHint}`}
                  className="p-4 rounded-2xl border flex items-center justify-between gap-3 hover:opacity-85 transition-opacity"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      <span>
                        {block.startDate.slice(5)} ← {block.endDate.slice(5)}
                      </span>
                      {isCurrent && (
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                          style={{ backgroundColor: 'var(--accent-primary)' }}
                        >
                          مهمة اليوم
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-sm sm:text-base">{block.title}</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {block.subtitle}
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
