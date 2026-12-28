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
      className="pb-3 sm:pb-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <Link
        href={`/finals/subject?id=${todayBlock.subjectId}&mode=${todayBlock.modeHint}`}
        className="group flex items-center justify-between sm:justify-start gap-2.5 min-w-0"
      >
        <div className="min-w-0 flex items-baseline gap-2 flex-wrap">
          <h2
            className="text-[15px] sm:text-[17px] font-extrabold leading-snug group-hover:underline truncate"
            style={{ color: 'var(--text-primary)' }}
          >
            {toLatin(todayBlock.title)}
          </h2>
          <span
            className="text-[11.5px] sm:text-[12.5px] font-medium truncate"
            style={{ color: 'var(--text-muted)' }}
            suppressHydrationWarning
          >
            {todaySubject ? `${todaySubject.doctor} · ` : ''}
            {formatArabicDateFull(todayISO)}
          </span>
        </div>

        {daysLeft !== null && (
          <span
            className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] sm:text-[12px] font-bold font-num shrink-0"
            suppressHydrationWarning
            style={{
              backgroundColor: daysLeft <= 2 ? 'var(--status-urgent-bg)' : 'var(--bg-inset)',
              color: daysLeft <= 2 ? 'var(--status-urgent)' : 'var(--text-secondary)',
            }}
          >
            {daysLeft === 0 ? 'اليوم' : `باقي ${daysLeft} يوم`}
          </span>
        )}
      </Link>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          href="/finals"
          className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[34px] sm:min-h-[38px] rounded-[8px] text-[12px] sm:text-[13px] font-bold whitespace-nowrap transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <span>وضع الفاينال</span>
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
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
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[34px] sm:min-h-[38px] rounded-[8px] border text-[12px] sm:text-[13px] font-semibold whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
          style={{
            backgroundColor: 'transparent',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>الجدول PDF</span>
        </a>
      </div>
    </section>
  );
}
