'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Calendar, ArrowLeft } from 'lucide-react';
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
      className="rounded-2xl border p-4 sm:p-5 transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="space-y-1 min-w-0">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            وضع الفاينال • {todayBlock.phaseLabel}
          </div>
          <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            مهمتك النهارده: {todayBlock.title}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {todayBlock.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={EXAM_SCHEDULE_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold hover:opacity-80 transition-opacity"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Calendar className="w-3.5 h-3.5" />
            جدول الامتحانات
          </a>
          <Link
            href="/finals"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <span>افتح وضع الفاينال</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
