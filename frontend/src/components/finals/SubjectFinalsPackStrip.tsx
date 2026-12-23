'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Calendar, Download, ArrowLeft } from 'lucide-react';
import {
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
} from '@/data/finals-plan';
import { formatArabicDateFull } from '@/lib/finalsFormatters';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

interface SubjectFinalsPackStripProps {
  subjectId?: number;
}

export default function SubjectFinalsPackStrip({ subjectId }: SubjectFinalsPackStripProps) {
  const [todayISO, setTodayISO] = React.useState<string>(() => getCairoDateISO());
  React.useEffect(() => {
    setTodayISO(getCairoDateISO());
  }, []);
  const finalsSubject = useMemo(
    () => (subjectId ? getFinalsSubjectById(subjectId) : undefined),
    [subjectId]
  );

  if (!finalsSubject) return null;

  const days = daysUntil(finalsSubject.examDate, todayISO);
  const isUrgent = days >= 0 && days <= 3;

  return (
    <div
      dir="rtl"
      className="mb-5 p-3.5 sm:p-4 rounded-2xl border space-y-3"
      style={{
        backgroundColor: 'var(--bg-inset)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold"
          style={{ color: 'var(--text-primary)' }}
        >
          <span>ملفات الفاينال لهذه المادة</span>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[12px] font-bold border tabular-nums"
            style={{
              backgroundColor: isUrgent ? 'var(--status-urgent-bg)' : 'var(--bg-surface)',
              borderColor: isUrgent ? 'var(--status-urgent)' : 'var(--border-subtle)',
              color: isUrgent ? 'var(--status-urgent)' : 'var(--text-secondary)',
            }}
          >
            <Calendar className="w-3 h-3 shrink-0" />
            <span suppressHydrationWarning>
              {formatArabicDateFull(finalsSubject.examDate)} ·{' '}
              {days > 0 ? `باقي ${days} يوم` : days === 0 ? 'اليوم' : 'انتهى'}
            </span>
          </span>
        </div>

        <Link
          href={`/finals/subject?id=${finalsSubject.subjectId}`}
          className="inline-flex items-center gap-1 text-xs font-bold hover:underline"
          style={{ color: 'var(--accent)' }}
        >
          <span>خطة الفيديوهات والتأسيس</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>
      </div>

      {finalsSubject.isExternalPlatform && finalsSubject.externalPlatformNote ? (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {finalsSubject.externalPlatformNote}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {finalsSubject.subjectId === 3 && (
            <Link
              href="/finals/microteaching/cards"
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-[8px] border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <span>بطاقات الملاحظة + الاسطمبة الذهبية</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            </Link>
          )}
          {finalsSubject.files.slice(0, 4).map((fl) => (
            <a
              key={fl.key}
              href={fl.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackFinalsActivity('finals_pdf_open', {
                  subjectId: finalsSubject.subjectId,
                  fileKey: fl.key,
                  category: fl.category,
                  source: 'home_subject_pack_strip',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate max-w-[240px]">{fl.title}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
