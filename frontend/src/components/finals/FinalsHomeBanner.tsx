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
import { formatArabicDateFull, toLatin } from '@/lib/finalsFormatters';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

export default function FinalsHomeBanner({ studentName }: { studentName?: string } = {}) {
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
      className="relative h-full overflow-hidden rounded-[14px] border border-r-2 p-3 sm:p-5 transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        borderRightColor: 'var(--accent)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <div className="relative h-full flex flex-col justify-between gap-2.5 sm:gap-4">
        <Link
          href={`/finals/subject?id=${todayBlock.subjectId}&mode=${todayBlock.modeHint}`}
          className="group block space-y-1 sm:space-y-1.5 min-w-0 flex-1"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              className="font-display text-[18px] sm:text-[24px] font-bold leading-snug truncate group-hover:underline"
              style={{ color: 'var(--text-primary)' }}
            >
              {toLatin(todayBlock.title)}
            </h2>

            {daysLeft !== null && (
              <span
                className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-[11.5px] sm:text-[12px] font-semibold font-num shrink-0"
                suppressHydrationWarning
                style={{
                  backgroundColor: daysLeft <= 2 ? 'var(--status-urgent-bg)' : 'var(--bg-inset)',
                  color: daysLeft <= 2 ? 'var(--status-urgent)' : 'var(--text-secondary)',
                }}
              >
                {daysLeft === 0 ? 'اليوم' : `باقي ${daysLeft} يوم`}
              </span>
            )}
          </div>

          <p
            className="text-[11.5px] sm:text-[13px] font-medium truncate"
            style={{ color: 'var(--text-muted)' }}
            suppressHydrationWarning
          >
            {studentName ? `${studentName} · ` : 'مهمة اليوم · '}
            {formatArabicDateFull(todayISO)}
            {todaySubject ? ` · ${todaySubject.doctor}` : ''}
          </p>

          <p
            className="text-[12.5px] sm:text-[14px] leading-snug sm:leading-relaxed line-clamp-1 sm:line-clamp-2"
            style={{ color: 'var(--text-secondary)' }}
          >
            {toLatin(todayBlock.subtitle)}
          </p>
        </Link>

        <div className="grid grid-cols-[1.35fr_1fr] sm:flex items-center gap-2 shrink-0">
          <Link
            href="/finals"
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-5 min-h-[38px] sm:min-h-[42px] rounded-[8px] text-[12px] sm:text-[13px] font-bold whitespace-nowrap transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <span>افتح وضع الفاينال</span>
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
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
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 min-h-[38px] sm:min-h-[42px] rounded-[8px] border text-[12px] sm:text-[13px] font-bold whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="sm:hidden">الجدول PDF</span>
            <span className="hidden sm:inline">جدول الامتحانات PDF</span>
          </a>
        </div>
      </div>
    </section>
  );
}
