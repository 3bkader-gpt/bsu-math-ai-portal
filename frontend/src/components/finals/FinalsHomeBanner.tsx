'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Calendar, ArrowLeft, Sparkles } from 'lucide-react';
import {
  EXAM_SCHEDULE_PDF_URL,
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
  getTodayScheduleBlock,
} from '@/data/finals-plan';
import { formatArabicDateFull } from '@/lib/finalsFormatters';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

export default function FinalsHomeBanner() {
  const todayISO = useMemo(() => getCairoDateISO(), []);
  const todayBlock = useMemo(() => getTodayScheduleBlock(todayISO), [todayISO]);
  const todaySubject = useMemo(
    () => getFinalsSubjectById(todayBlock.subjectId),
    [todayBlock.subjectId]
  );
  const daysLeft = todaySubject
    ? Math.max(0, daysUntil(todaySubject.examDate, todayISO))
    : null;

  return (
    <section
      dir="rtl"
      className="relative overflow-hidden rounded-2xl border p-4 sm:p-6 transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {/* 3px Solid Top Accent Bar */}
      <div
        className="home-mission-stripe absolute top-0 inset-x-0 h-[2px]"
        style={{ backgroundColor: 'var(--accent)' }}
      />
      {/* Subtle Corner Ambient Glow (calmed in dark mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -left-12 w-44 h-44 rounded-full blur-2xl opacity-75 dark:opacity-30"
        style={{ backgroundColor: 'var(--accent-soft)' }}
      />

      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <Link
          href={`/finals/subject?id=${todayBlock.subjectId}&mode=${todayBlock.modeHint}`}
          className="group block space-y-2 min-w-0 flex-1"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              وضع الفاينال · {todayBlock.phaseLabel.replace(' — ', ' · ')}
            </span>
            <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
              {formatArabicDateFull(todayISO)}
            </span>
          </div>

          <div className="space-y-1">
            <h2
              className="text-base sm:text-xl font-extrabold leading-snug group-hover:underline"
              style={{ color: 'var(--text-primary)' }}
            >
              مهمتك النهارده: {todayBlock.title}
            </h2>
            <p
              className="text-xs sm:text-sm leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {todayBlock.subtitle}
            </p>
          </div>

          {todaySubject && (
            <div
              className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 rounded-xl border text-xs"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span className="font-bold">{todaySubject.doctor}</span>
              <span className="opacity-50">·</span>
              <span>الامتحان {formatArabicDateFull(todaySubject.examDate)}</span>
              {daysLeft !== null && (
                <>
                  <span className="opacity-50">·</span>
                  <span
                    className="font-extrabold tabular-nums"
                    style={{
                      color: daysLeft <= 3 ? 'var(--status-urgent)' : 'var(--accent)',
                    }}
                  >
                    {daysLeft === 0 ? 'اليوم' : `باقي ${daysLeft} يوم`}
                  </span>
                </>
              )}
            </div>
          )}
        </Link>

        <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2.5 shrink-0">
          <Link
            href="/finals"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <span>افتح وضع الفاينال</span>
            <ArrowLeft className="w-4 h-4 shrink-0" />
          </Link>

          <a
            href={EXAM_SCHEDULE_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackFinalsActivity('finals_pdf_open', {
                source: 'home_banner',
                fileKey: 'finals/schedule/exam_schedule_jan_2027.pdf',
                category: 'schedule',
              })
            }
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>جدول الامتحانات PDF</span>
          </a>
        </div>
      </div>
    </section>
  );
}
