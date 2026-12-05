'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Calendar, Download, ArrowLeft } from 'lucide-react';
import {
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
} from '@/data/finals-plan';

interface SubjectFinalsPackStripProps {
  subjectId?: number;
}

export default function SubjectFinalsPackStrip({ subjectId }: SubjectFinalsPackStripProps) {
  const todayISO = useMemo(() => getCairoDateISO(), []);
  const finalsSubject = useMemo(
    () => (subjectId ? getFinalsSubjectById(subjectId) : undefined),
    [subjectId]
  );

  if (!finalsSubject) return null;

  const days = daysUntil(finalsSubject.examDate, todayISO);

  return (
    <div
      dir="rtl"
      className="mb-5 p-3.5 sm:p-4 rounded-xl border space-y-2.5"
      style={{
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
          <span>ملفات الفاينال لهذه المادة</span>
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Calendar className="w-3 h-3" />
            {finalsSubject.examDate} • {days > 0 ? `باقي ${days} يوم` : days === 0 ? 'اليوم' : 'انتهى'}
          </span>
        </div>

        <Link
          href={`/finals/subject?id=${finalsSubject.subjectId}`}
          className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
          style={{ color: 'var(--accent-primary)' }}
        >
          <span>خطة الفيديوهات والتأسيس</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>
      </div>

      {finalsSubject.isExternalPlatform && finalsSubject.externalPlatformNote ? (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {finalsSubject.externalPlatformNote}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {finalsSubject.files.slice(0, 4).map((fl) => (
            <a
              key={fl.key}
              href={fl.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:opacity-80 transition-opacity"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <span className="truncate max-w-[240px]">{fl.title}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
