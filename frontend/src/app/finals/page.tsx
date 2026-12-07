'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowLeft,
  Calendar,
  Layers,
  ChevronLeft,
} from 'lucide-react';
import {
  EXAM_SCHEDULE_PDF_URL,
  FINALS_SUBJECTS,
  daysUntil,
  getCairoDateISO,
  getFinalsSubjectById,
  getTodayScheduleBlock,
} from '@/data/finals-plan';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

const STORAGE_KEY = 'bsu_finals_done_chapters_v1';

export default function FinalsHubPage() {
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});

  const todayISO = useMemo(() => getCairoDateISO(), []);
  const todayBlock = useMemo(() => getTodayScheduleBlock(todayISO), [todayISO]);
  const todaySubject = useMemo(
    () => getFinalsSubjectById(todayBlock.subjectId),
    [todayBlock.subjectId]
  );

  useEffect(() => {
    trackFinalsActivity('finals_visit', { page: 'hub' }, 'visit_hub');
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') setDoneChapters(parsed);
      }
    } catch {}
  }, []);

  const totalChapters = useMemo(
    () => FINALS_SUBJECTS.reduce((acc, s) => acc + s.chapters.length, 0),
    []
  );
  const completedCount = useMemo(
    () =>
      FINALS_SUBJECTS.reduce(
        (acc, s) => acc + s.chapters.filter((c) => Boolean(doneChapters[c.id])).length,
        0
      ),
    [doneChapters]
  );
  const readinessPercent =
    totalChapters > 0 ? Math.round((completedCount / totalChapters) * 100) : 0;

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
    >
      {/* Minimal Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-75 transition-opacity"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              <ArrowRight className="w-3.5 h-3.5" />
              الرئيسية
            </Link>
            <h1 className="text-base sm:text-lg font-bold">وضع الفاينال</h1>
          </div>

          <span
            className="px-2.5 py-1 rounded-lg border text-xs font-semibold"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            جاهزيتك: {readinessPercent}%
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* 1. Today's Mission Card */}
        <section
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="space-y-1.5">
            <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {todayBlock.phaseLabel} • اليوم {todayISO}
            </div>
            <h2 className="text-lg sm:text-xl font-bold">
              مهمتك النهارده: {todayBlock.title}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {todayBlock.subtitle}
            </p>
            {todaySubject && (
              <div className="text-xs pt-0.5" style={{ color: 'var(--text-muted)' }}>
                {todaySubject.doctor} • الامتحان {todaySubject.examDate} (باقي{' '}
                {Math.max(0, daysUntil(todaySubject.examDate, todayISO))} يوم)
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/finals/subject?id=${todayBlock.subjectId}&mode=${todayBlock.modeHint}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-semibold text-sm hover:opacity-90 transition-opacity"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <span>ابدأ مهمة النهارده</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <a
              href={EXAM_SCHEDULE_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold hover:opacity-80"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <Calendar className="w-4 h-4" />
              جدول الامتحانات PDF
            </a>
          </div>
        </section>

        {/* 2. Dedicated Sub-Pages Navigation */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            href="/finals/schedule"
            className="rounded-2xl border p-4 flex items-center justify-between gap-3 hover:opacity-85 transition-opacity"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
              >
                <Calendar className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm">خطة الأيام الكاملة</div>
                <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  الجدول اليومي من 12/06 ← 01/17
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          </Link>

          <Link
            href="/finals/foundation"
            className="rounded-2xl border p-4 flex items-center justify-between gap-3 hover:opacity-85 transition-opacity"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
              >
                <Layers className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm">خريطة التأسيس (اختياري)</div>
                <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  قناة «أنا حر» + سد فجوات التخصص
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          </Link>
        </section>

        {/* 3. Clean 11-Subject Directory (Each opens its own dedicated page) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold">اختر المادة (مرتبة حسب جدول الامتحانات)</h2>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              11 مادة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FINALS_SUBJECTS.map((subject) => {
              const days = daysUntil(subject.examDate, todayISO);
              const doneInSub = subject.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
              const pct =
                subject.chapters.length > 0
                  ? Math.round((doneInSub / subject.chapters.length) * 100)
                  : 0;

              return (
                <Link
                  key={subject.subjectId}
                  href={`/finals/subject?id=${subject.subjectId}`}
                  className="rounded-2xl border p-4 space-y-3 hover:opacity-85 transition-opacity block"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm sm:text-base truncate">{subject.name}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {subject.doctor} • {subject.examDate}
                      </div>
                    </div>
                    <span
                      className="shrink-0 text-xs font-semibold"
                      style={{
                        color: days <= 3 && days >= 0 ? 'var(--accent-rose)' : 'var(--text-secondary)',
                      }}
                    >
                      {days > 0 ? `باقي ${days}ي` : days === 0 ? 'اليوم' : 'انتهى'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      <span>
                        {subject.files.length > 0 ? `${subject.files.length} ملفات فاينال` : 'منصة الدكتور + محاضرات المنصة'}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div
                      className="w-full h-1.5 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct === 100 ? 'var(--accent-emerald)' : 'var(--accent-primary)',
                        }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
