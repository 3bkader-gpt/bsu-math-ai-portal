'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, Check, ChevronLeft } from 'lucide-react';
import {
  EXAM_SCHEDULE_PDF_URL,
  STUDY_SCHEDULE,
  getCairoDateISO,
  getFinalsSubjectById,
  getTodayScheduleBlock,
  type StudyScheduleBlock,
} from '@/data/finals-plan';
import FinalsHeader from '@/components/finals/FinalsHeader';
import { formatArabicDateRange } from '@/lib/finalsFormatters';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

const CHAPTERS_STORAGE_KEY = 'bsu_finals_done_chapters_v1';

export default function FinalsSchedulePage() {
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});
  const todayISO = useMemo(() => getCairoDateISO(), []);
  const todayBlock = useMemo(() => getTodayScheduleBlock(todayISO), [todayISO]);

  useEffect(() => {
    trackFinalsActivity('finals_visit', { page: 'schedule' }, 'visit_schedule');
    try {
      const raw = localStorage.getItem(CHAPTERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') setDoneChapters(parsed);
      }
    } catch {}
  }, []);

  const phase1 = useMemo(() => STUDY_SCHEDULE.filter((b) => b.phase === 1), []);
  const phase2 = useMemo(() => STUDY_SCHEDULE.filter((b) => b.phase === 2), []);

  const getSubjectProgress = (subjectId: number) => {
    const sub = getFinalsSubjectById(subjectId);
    if (!sub || sub.chapters.length === 0) return 0;
    const done = sub.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
    return Math.round((done / sub.chapters.length) * 100);
  };

  const renderTimelinePhase = (
    title: string,
    rangeText: string,
    description: string,
    blocks: StudyScheduleBlock[]
  ) => (
    <section className="space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base sm:text-lg font-extrabold">{title}</h2>
          <span
            className="px-2.5 py-0.5 rounded-lg text-xs font-bold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {rangeText}
          </span>
        </div>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
          {description}
        </p>
      </div>

      {/* RTL Vertical Timeline Rail */}
      <div className="relative space-y-3 ps-7 sm:ps-8">
        <div
          aria-hidden="true"
          className="absolute top-3 bottom-3 start-3 w-0.5 rounded-full"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        />

        {blocks.map((block) => {
          const isCurrent = block.id === todayBlock.id;
          const isPast = block.endDate < todayISO && !isCurrent;
          const pct = getSubjectProgress(block.subjectId);
          const isDone = pct === 100;

          return (
            <div key={block.id} className="relative">
              {/* Timeline Node */}
              <span
                aria-hidden="true"
                className="absolute -start-[25px] sm:-start-[29px] top-5 w-4 h-4 rounded-full flex items-center justify-center border-2"
                style={{
                  backgroundColor: isCurrent
                    ? 'var(--accent)'
                    : isDone || isPast
                      ? 'var(--status-done)'
                      : 'var(--bg-surface)',
                  borderColor: isCurrent
                    ? 'var(--accent)'
                    : isDone || isPast
                      ? 'var(--status-done)'
                      : 'var(--border-strong)',
                  boxShadow: isCurrent ? '0 0 0 4px var(--accent-soft)' : 'none',
                }}
              >
                {(isDone || isPast) && !isCurrent && (
                  <Check className="w-2.5 h-2.5 text-white" />
                )}
              </span>

              <Link
                href={`/subject?id=${block.subjectId}${block.modeHint === 'full' ? '&tab=chapters' : ''}`}
                className={`group block rounded-2xl border p-4 transition-colors hover:border-[var(--border-strong)] ${isPast && !isCurrent ? 'opacity-75' : ''}`}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: isCurrent ? 'var(--accent)' : 'var(--border-subtle)',
                  boxShadow: isCurrent ? 'var(--card-shadow)' : 'none',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className="font-bold"
                        style={{ color: isCurrent ? 'var(--accent)' : 'var(--text-muted)' }}
                      >
                        {formatArabicDateRange(block.startDate, block.endDate)}
                      </span>

                      {isCurrent && (
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-extrabold"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-fg)',
                          }}
                        >
                          مهمة اليوم
                        </span>
                      )}

                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                        style={{
                          backgroundColor: 'var(--bg-inset)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {block.modeHint === 'full' ? 'تأسيس وحل' : 'مراجعة سريعة'}
                      </span>

                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums"
                        style={{
                          backgroundColor: isDone ? 'var(--status-done-bg)' : 'var(--bg-inset)',
                          color: isDone ? 'var(--status-done)' : 'var(--text-muted)',
                        }}
                      >
                        {pct}%
                      </span>
                    </div>

                    <div className="font-extrabold text-sm sm:text-base leading-snug">
                      {block.title}
                    </div>
                    <div
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {block.subtitle}
                    </div>
                  </div>

                  <ChevronLeft
                    className="w-4 h-4 shrink-0 mt-1 transition-transform group-hover:-translate-x-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  />
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <FinalsHeader
        backHref="/"
        backLabel="الرئيسية"
        title="خطة الأيام الكاملة"
      />

      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-6 space-y-8">
        {/* Top Action Bar */}
        <section
          className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="space-y-0.5">
            <div className="font-extrabold text-sm sm:text-base">
              الجدول الرسمي وخطة المذاكرة اليومية
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {formatArabicDateRange('2026-12-06', '2027-01-17')} · اضغط على أي يوم لفتح المادة مباشرة
            </p>
          </div>

          <a
            href={EXAM_SCHEDULE_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackFinalsActivity('finals_pdf_open', {
                source: 'schedule_page',
                fileKey: 'finals/schedule/exam_schedule_jan_2027.pdf',
                category: 'schedule',
              })
            }
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold shrink-0 transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span>جدول الامتحانات PDF</span>
          </a>
        </section>

        {renderTimelinePhase(
          'المرحلة 1 — معسكر التخصص',
          formatArabicDateRange('2026-12-06', '2026-12-19'),
          'بنخلص مواد التخصص التقيلة قبل الامتحانات عشان وقت الامتحان مفيش غير يوم واحد قبل كل مادة.',
          phase1
        )}

        {renderTimelinePhase(
          'المرحلة 2 — ماراثون الامتحانات',
          formatArabicDateRange('2026-12-20', '2027-01-17'),
          'مراجعة سريعة + الزتونة والامتحانات قبل كل مادة مباشرة.',
          phase2
        )}
      </main>
    </div>
  );
}
