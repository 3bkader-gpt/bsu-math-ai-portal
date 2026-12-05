'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Flame, Calendar, ArrowLeft } from 'lucide-react';
import {
  EXAM_SCHEDULE_PDF_URL,
  getCairoDateISO,
  getTodayScheduleBlock,
} from '@/data/finals-plan';

export default function FinalsHomeBanner() {
  const todayISO = useMemo(() => getCairoDateISO(), []);
  const todayBlock = useMemo(() => getTodayScheduleBlock(todayISO), [todayISO]);

  return (
    <section
      dir="rtl"
      className="rounded-2xl sm:rounded-3xl border p-4 sm:p-5 bg-gradient-to-l from-rose-600/12 via-amber-500/8 to-sky-600/10"
      style={{
        borderColor: 'color-mix(in srgb, #e11d48 30%, var(--border-subtle))',
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-600 dark:text-rose-400">
            <Flame className="w-4 h-4 shrink-0" />
            <span>وضع الفاينال — {todayBlock.phaseLabel}</span>
          </div>
          <h2 className="text-sm sm:text-lg font-black">
            مهمتك النهارده: {todayBlock.title}
          </h2>
          <p className="text-xs opacity-80">{todayBlock.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={EXAM_SCHEDULE_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold hover:opacity-85 transition-opacity"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Calendar className="w-3.5 h-3.5 text-rose-500" />
            جدول الامتحانات
          </a>
          <Link
            href="/finals"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
          >
            <span>افتح وضع الفاينال</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
