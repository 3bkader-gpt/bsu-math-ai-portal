'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  Layers,
  Sparkles,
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
import {
  formatArabicDateFull,
  formatArabicDateRange,
  formatChapterUnit,
  formatVideoHours,
  getPrimaryRescueFile,
  getQuickFileButtonLabel,
} from '@/lib/finalsFormatters';
import FinalsHeader from '@/components/finals/FinalsHeader';

const STORAGE_KEY = 'bsu_finals_done_chapters_v1';

type SubjectFilter = 'all' | 'specialty' | 'pedagogy' | 'unfinished';

export default function FinalsHubPage() {
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<SubjectFilter>('all');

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

  const counts = useMemo(() => {
    let specialty = 0;
    let pedagogy = 0;
    let unfinished = 0;
    for (const s of FINALS_SUBJECTS) {
      if (s.category === 'specialty') specialty += 1;
      else pedagogy += 1;
      const done = s.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
      if (s.chapters.length === 0 || done < s.chapters.length) {
        unfinished += 1;
      }
    }
    return {
      all: FINALS_SUBJECTS.length,
      specialty,
      pedagogy,
      unfinished,
    };
  }, [doneChapters]);

  const filteredSubjects = useMemo(() => {
    return FINALS_SUBJECTS.filter((s) => {
      if (filter === 'specialty') return s.category === 'specialty';
      if (filter === 'pedagogy') return s.category === 'pedagogy';
      if (filter === 'unfinished') {
        const done = s.chapters.filter((c) => Boolean(doneChapters[c.id])).length;
        return s.chapters.length === 0 || done < s.chapters.length;
      }
      return true;
    });
  }, [filter, doneChapters]);

  const todayDaysLeft = todaySubject
    ? Math.max(0, daysUntil(todaySubject.examDate, todayISO))
    : null;

  const filterOptions: { key: SubjectFilter; label: string; count: number }[] = [
    { key: 'all', label: 'الكل', count: counts.all },
    { key: 'specialty', label: 'مواد التخصص', count: counts.specialty },
    { key: 'pedagogy', label: 'المواد التربوية', count: counts.pedagogy },
    { key: 'unfinished', label: 'لسه مخلصتش', count: counts.unfinished },
  ];

  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <FinalsHeader
        backHref="/"
        backLabel="الرئيسية"
        title="وضع الفاينال"
        readinessLabel={
          <>
            <span>جاهزيتك:</span>
            <span dir="ltr" className="inline-block tabular-nums">
              {readinessPercent}%
            </span>
          </>
        }
        readinessDone={readinessPercent === 100}
      />

      <main className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Sticky Right Sidebar (Desktop 4 cols) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            {/* 1. Hero Card: Today's Mission */}
            <section
              className="relative overflow-hidden rounded-2xl border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div
                className="absolute top-0 inset-x-0 h-[3px]"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -left-12 w-40 h-40 rounded-full blur-2xl opacity-75"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              />

              <div className="relative space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    {todayBlock.phaseLabel.replace(' — ', ' · ')}
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {formatArabicDateFull(todayISO)}
                  </span>
                </div>

                <div className="space-y-1">
                  <h2
                    className="text-lg sm:text-xl font-extrabold leading-snug"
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
                    className="rounded-xl px-3 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="min-w-0 truncate" style={{ color: 'var(--text-secondary)' }}>
                      <span className="font-bold">{todaySubject.doctor}</span>
                      <span className="mx-1.5 opacity-50">·</span>
                      <span>{formatArabicDateFull(todaySubject.examDate)}</span>
                    </div>
                    {todayDaysLeft !== null && (
                      <span
                        className="shrink-0 font-extrabold tabular-nums"
                        style={{
                          color: todayDaysLeft <= 3 ? 'var(--status-urgent)' : 'var(--accent)',
                        }}
                      >
                        {todayDaysLeft === 0 ? 'الامتحان اليوم' : `باقي ${todayDaysLeft} يوم`}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="relative flex flex-col xs:flex-row lg:flex-col gap-2.5 pt-1">
                <Link
                  href={`/finals/subject?id=${todayBlock.subjectId}&mode=${todayBlock.modeHint}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl font-bold text-sm whitespace-nowrap transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <span>ابدأ مهمة النهارده</span>
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                </Link>

                <a
                  href={EXAM_SCHEDULE_PDF_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackFinalsActivity('finals_pdf_open', {
                      source: 'hub_hero',
                      fileKey: 'finals/schedule/exam_schedule_jan_2027.pdf',
                      category: 'schedule',
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-inset)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>جدول الامتحانات PDF</span>
                </a>
              </div>
            </section>

            {/* 2. Overall Readiness Summary */}
            <section
              className="rounded-2xl border p-4 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    تقدمك الإجمالي في المنهج
                  </div>
                  <div className="text-sm font-extrabold tabular-nums">
                    {completedCount} من {totalChapters} باب مكتمل
                  </div>
                </div>
                <span
                  className="text-xl font-extrabold tabular-nums"
                  style={{
                    color: readinessPercent === 100 ? 'var(--status-done)' : 'var(--accent)',
                  }}
                >
                  {readinessPercent}%
                </span>
              </div>

              <div
                className="w-full h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-inset)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${readinessPercent}%`,
                    backgroundColor:
                      readinessPercent === 100 ? 'var(--status-done)' : 'var(--accent)',
                  }}
                />
              </div>
            </section>

            {/* 3. Compact 2-Row Quick Links */}
            <nav aria-label="روابط سريعة لوضع الفاينال" className="space-y-2.5">
              <Link
                href="/finals/schedule"
                className="group rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-colors hover:border-[var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm">خطة الأيام الكاملة</div>
                    <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {formatArabicDateRange('2026-12-06', '2027-01-17')}
                    </div>
                  </div>
                </div>
                <ChevronLeft
                  className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5"
                  style={{ color: 'var(--text-muted)' }}
                />
              </Link>

              <Link
                href="/finals/foundation"
                className="group rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-colors hover:border-[var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Layers className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm">خريطة التأسيس (اختياري)</div>
                    <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      قناة «أنا حر» + سد فجوات التخصص
                    </div>
                  </div>
                </div>
                <ChevronLeft
                  className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5"
                  style={{ color: 'var(--text-muted)' }}
                />
              </Link>

              <Link
                href="/books"
                className="group rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-colors hover:border-[var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm">كتب الدكاترة PDF (١١ مادة)</div>
                    <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      كل كتب الدكاترة للتخصص والتربوي — فتح وتحميل مباشر
                    </div>
                  </div>
                </div>
                <ChevronLeft
                  className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5"
                  style={{ color: 'var(--text-muted)' }}
                />
              </Link>
            </nav>
          </aside>

          {/* Main Left Area (Desktop 8 cols): Filter Bar + 11-Subject Directory */}
          <section className="lg:col-span-8 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold">
                  المقررات حسب ترتيب الامتحانات
                </h2>
                <span
                  className="text-xs font-bold tabular-nums"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {filteredSubjects.length} مادة
                </span>
              </div>

              <div
                className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 ps-1 pe-4"
                style={{ scrollbarWidth: 'none' }}
                role="tablist"
                aria-label="تصفية المواد"
              >
                {filterOptions.map((opt) => {
                  const active = filter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(opt.key)}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl border text-xs font-bold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                        color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <span>{opt.label}</span>
                      <span
                        className="text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md"
                        style={{
                          backgroundColor: active ? 'rgba(0, 0, 0, 0.14)' : 'var(--bg-inset)',
                          color: active ? 'var(--accent-fg)' : 'var(--text-muted)',
                        }}
                      >
                        {opt.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredSubjects.length === 0 ? (
              <div
                className="rounded-2xl border p-8 text-center space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <CheckCircle2
                  className="w-8 h-8 mx-auto"
                  style={{ color: 'var(--status-done)' }}
                />
                <div className="font-bold text-sm">ممتاز! مفيش مواد ناقصة هنا</div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  خلصت كل المواد في التصنيف ده. تقدر تعرض كل المواد للمراجعة.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredSubjects.map((subject) => {
                  const days = daysUntil(subject.examDate, todayISO);
                  const doneInSub = subject.chapters.filter((c) =>
                    Boolean(doneChapters[c.id])
                  ).length;
                  const totalInSub = subject.chapters.length;
                  const unitLabel = formatChapterUnit(totalInSub, subject.chapterUnit);
                  const pct =
                    totalInSub > 0 ? Math.round((doneInSub / totalInSub) * 100) : 0;
                  const isComplete = pct === 100 && totalInSub > 0;
                  const isUrgent = days >= 0 && days <= 3;
                  const isPast = days < 0;
                  const primaryFile = getPrimaryRescueFile(subject);
                  const videoHours = formatVideoHours(subject.totalVideoHours);

                  return (
                    <article
                      key={subject.subjectId}
                      className="rounded-2xl border flex flex-col justify-between transition-colors hover:border-[var(--border-strong)]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: isComplete
                          ? 'var(--status-done)'
                          : 'var(--border-subtle)',
                        boxShadow: 'var(--card-shadow)',
                      }}
                    >
                      <Link
                        href={`/finals/subject?id=${subject.subjectId}&mode=full`}
                        className="block p-4 space-y-3.5 flex-1"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold"
                                style={{
                                  backgroundColor:
                                    subject.category === 'specialty'
                                      ? 'var(--accent-soft)'
                                      : 'var(--bg-inset)',
                                  color:
                                    subject.category === 'specialty'
                                      ? 'var(--accent)'
                                      : 'var(--text-muted)',
                                }}
                              >
                                {subject.category === 'specialty' ? 'تخصص' : 'تربوي'}
                              </span>
                              {isComplete && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold"
                                  style={{
                                    backgroundColor: 'var(--status-done-bg)',
                                    color: 'var(--status-done)',
                                  }}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  جاهز
                                </span>
                              )}
                            </div>

                            <h3
                              className="font-extrabold text-sm sm:text-base leading-snug line-clamp-2"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {subject.name}
                            </h3>
                          </div>

                          <div
                            className="shrink-0 min-w-[54px] px-2 py-1.5 rounded-xl border text-center"
                            style={{
                              backgroundColor: isUrgent
                                ? 'var(--status-urgent-bg)'
                                : 'var(--bg-inset)',
                              borderColor: isUrgent
                                ? 'var(--status-urgent)'
                                : 'var(--border-subtle)',
                              color: isUrgent
                                ? 'var(--status-urgent)'
                                : isPast
                                  ? 'var(--text-muted)'
                                  : 'var(--text-primary)',
                            }}
                          >
                            {days > 0 ? (
                              <>
                                <div className="text-base font-extrabold leading-none tabular-nums">
                                  {days}
                                </div>
                                <div className="text-[10px] font-bold mt-1 opacity-85">
                                  يوم
                                </div>
                              </>
                            ) : days === 0 ? (
                              <div className="text-xs font-extrabold py-1">اليوم</div>
                            ) : (
                              <div className="text-[11px] font-bold py-1">انتهى</div>
                            )}
                          </div>
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span className="font-semibold">{subject.doctor}</span>
                          <span className="opacity-50">·</span>
                          <span>{formatArabicDateFull(subject.examDate)}</span>
                          {videoHours && (
                            <>
                              <span className="opacity-50">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {videoHours}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <div
                            className="flex items-center justify-between text-xs font-bold"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <span className="tabular-nums">
                              {doneInSub} من {totalInSub} {unitLabel}
                            </span>
                            <span
                              className="tabular-nums"
                              style={{
                                color: isComplete
                                  ? 'var(--status-done)'
                                  : 'var(--text-muted)',
                              }}
                            >
                              {pct}%
                            </span>
                          </div>
                          <div
                            className="w-full h-1.5 rounded-full overflow-hidden"
                            style={{ backgroundColor: 'var(--bg-inset)' }}
                          >
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: isComplete
                                  ? 'var(--status-done)'
                                  : 'var(--accent)',
                              }}
                            />
                          </div>
                        </div>
                      </Link>

                      <div
                        className="px-4 py-2.5 border-t flex items-center justify-between gap-2"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {subject.isExternalPlatform ? (
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'var(--bg-inset)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            منصة الدكتور + محاضرات المنصة
                          </span>
                        ) : primaryFile ? (
                          <a
                            href={primaryFile.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackFinalsActivity('finals_pdf_open', {
                                subjectId: subject.subjectId,
                                fileKey: primaryFile.key,
                                category: primaryFile.category,
                                source: 'hub_card_quick_pdf',
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-lg border text-xs font-bold transition-colors hover:border-[var(--border-strong)]"
                            style={{
                              backgroundColor: 'var(--bg-inset)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <FileText
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--accent)' }}
                            />
                            <span>{getQuickFileButtonLabel(primaryFile)}</span>
                          </a>
                        ) : (
                          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            خطة المذاكرة جاهزة
                          </span>
                        )}

                        <Link
                          href={`/finals/subject?id=${subject.subjectId}&mode=full`}
                          className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg text-xs font-bold transition-opacity hover:opacity-80"
                          style={{ color: 'var(--accent)' }}
                        >
                          <span>افتح المادة</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
