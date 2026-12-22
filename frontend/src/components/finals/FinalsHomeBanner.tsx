'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Calendar, ArrowLeft } from 'lucide-react';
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
  const [todayISO, setTodayISO] = React.useState<string>(() => getCairoDateISO());
  React.useEffect(() => {
    setTodayISO(getCairoDateISO());
  }, []);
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
      className="relative h-full overflow-hidden rounded-xl border border-r-2 p-4 sm:p-5 transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        borderRightColor: 'var(--accent)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <div className="relative h-full flex flex-col justify-between gap-4">
        <Link
          href={`/finals/subject?id=${todayBlock.subjectId}&mode=${todayBlock.modeHint}`}
          className="group block space-y-2 min-w-0 flex-1"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold" style={{ color: 'var(--accent)' }} suppressHydrationWarning>
              وضع الفاينال · {todayBlock.phaseLabel.replace(' — ', ' · ')}
            </span>
            <span className="opacity-40">·</span>
            <span className="font-medium" style={{ color: 'var(--text-muted)' }} suppressHydrationWarning>
              {formatArabicDateFull(todayISO)}
            </span>
          </div>

          <div className="space-y-1">
            <h2
              className="font-display text-xl sm:text-2xl font-bold leading-snug group-hover:underline"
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
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs pt-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {todaySubject.doctor}
              </span>
              <span className="opacity-45">·</span>
              <span>الامتحان {formatArabicDateFull(todaySubject.examDate)}</span>
              {daysLeft !== null && (
                <>
                  <span className="opacity-45">·</span>
                  <span
                    className="font-bold tabular-nums"
                    suppressHydrationWarning
                    style={{
                      color: daysLeft <= 3 ? 'var(--status-urgent)' : 'var(--text-secondary)',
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
