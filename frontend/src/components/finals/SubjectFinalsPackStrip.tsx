'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Flame, Calendar, Download, ArrowLeft } from 'lucide-react';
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
      className="mb-5 p-3.5 sm:p-4 rounded-2xl border bg-gradient-to-l from-rose-500/10 to-amber-500/5 space-y-2.5"
      style={{
        borderColor: 'color-mix(in srgb, #e11d48 25%, var(--border-subtle))',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
          <Flame className="w-4 h-4 text-rose-500 shrink-0" />
          <span>حقيبة الفاينال لهذه المادة</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-rose-500/15 text-rose-700 dark:text-rose-300">
            <Calendar className="w-3 h-3" />
            {finalsSubject.examDate} ({days > 0 ? `باقي ${days} يوم` : days === 0 ? 'اليوم!' : 'انتهى'})
          </span>
        </div>

        <Link
          href={`/finals?subject=${finalsSubject.subjectId}`}
          className="inline-flex items-center gap-1 text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:underline"
        >
          <span>خطة الفيديوهات والتأسيس</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>
      </div>

      {finalsSubject.isExternalPlatform && finalsSubject.externalPlatformNote ? (
        <p className="text-xs opacity-80">{finalsSubject.externalPlatformNote}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {finalsSubject.files.slice(0, 4).map((fl) => (
            <a
              key={fl.key}
              href={fl.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold hover:border-rose-500/60 transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Download className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span className="truncate max-w-[220px]">{fl.title}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
