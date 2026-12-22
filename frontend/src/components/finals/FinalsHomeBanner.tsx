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
      className="relative h-full overflow-hidden rounded-[14px] border border-r-2 p-4 sm:p-5 transition-colors"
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            {studentName ? (
              <span className="text-[13px] font-semibold" style={{ color: 'var(--text-secondary)' }} suppressHydrationWarning>
                يا {studentName}
                {daysLeft !== null
                  ? daysLeft === 0
                    ? `، امتحان ${toLatin(todaySubject?.name ?? todayBlock.title)} النهارده`
                    : `، باقي ${daysLeft} يوم على ${toLatin(todaySubject?.name ?? todayBlock.title)}`
                  : ''}
              </span>
            ) : (
              <span className="text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }} suppressHydrationWarning>
                مهمتك النهارده
              </span>
            )}

            {daysLeft !== null && (
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-semibold font-num shrink-0"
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

          <div className="space-y-1">
            <h2
              className="font-display text-[24px] sm:text-[26px] font-bold leading-snug group-hover:underline"
              style={{ color: 'var(--text-primary)' }}
            >
              {toLatin(todayBlock.title)}
            </h2>
            <p
              className="text-[13px] font-medium"
              style={{ color: 'var(--text-muted)' }}
              suppressHydrationWarning
            >
              {toLatin(todayBlock.phaseLabel.replace(' — ', ' · '))} · {formatArabicDateFull(todayISO)}
              {todaySubject ? ` · ${todaySubject.doctor}` : ''}
            </p>
            <p
              className="text-[14px] sm:text-[15px] leading-relaxed pt-0.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              {toLatin(todayBlock.subtitle)}
            </p>
          </div>
        </Link>

        <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2.5 shrink-0">
          <Link
            href="/finals"
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-[8px] text-[13px] font-bold whitespace-nowrap transition-opacity hover:opacity-90"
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
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-[8px] border text-[13px] font-bold whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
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
