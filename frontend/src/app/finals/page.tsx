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
  toLatin,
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
          completedCount > 0 ? (
            <>
              <span>جاهزيتك:</span>
              <span dir="ltr" className="inline-block font-num">
                {readinessPercent}%
              </span>
            </>
          ) : undefined
        }
        readinessDone={readinessPercent === 100}
      />

      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-3 sm:pt-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-6 items-start">
          {/* Sticky Right Sidebar (Desktop 4 cols) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-2.5 sm:space-y-4">
            {/* 1. Hero Card: Today's Mission */}
            <section
              className="relative overflow-hidden rounded-[14px] border p-3.5 sm:p-5 space-y-2.5 sm:space-y-4"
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

              <div className="relative space-y-1.5 sm:space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className="font-display text-[18px] sm:text-[24px] font-bold leading-snug truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {toLatin(todayBlock.title)}
                  </h2>
                  {todayDaysLeft !== null && (
                    <span
                      className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-[11.5px] sm:text-[12px] font-semibold font-num shrink-0"
                      style={{
                        backgroundColor: todayDaysLeft <= 2 ? 'var(--status-urgent-bg)' : 'var(--bg-inset)',
                        color: todayDaysLeft <= 2 ? 'var(--status-urgent)' : 'var(--text-secondary)',
                      }}
                    >
                      {todayDaysLeft === 0 ? 'الامتحان اليوم' : `باقي ${todayDaysLeft} يوم`}
                    </span>
                  )}
                </div>

                <p className="text-[11.5px] sm:text-[13px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
                  {formatArabicDateFull(todayISO)}
                  {todaySubject ? ` · ${todaySubject.doctor}` : ''}
                </p>
                <p
                  className="text-[12.5px] sm:text-[14px] leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {toLatin(todayBlock.subtitle)}
                </p>
              </div>

              <div className="relative grid grid-cols-[1.35fr_1fr] lg:flex lg:flex-col gap-2 pt-0.5">
                <Link
                  href={`/finals/subject?id=${todayBlock.subjectId}&mode=${todayBlock.modeHint}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[38px] sm:min-h-[44px] rounded-[8px] font-bold text-[12px] sm:text-[13px] whitespace-nowrap transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <span>ابدأ مهمة النهارده</span>
                  <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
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
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 min-h-[38px] sm:min-h-[44px] rounded-[8px] border text-[12px] sm:text-[13px] font-bold whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-inset)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="sm:hidden">الجدول PDF</span>
                  <span className="hidden sm:inline">جدول الامتحانات PDF</span>
                </a>
              </div>
            </section>

            {/* 2. Overall Readiness Summary (compact hint at 0%) */}
            {completedCount > 0 ? (
              <section
                className="rounded-[14px] border p-3.5 sm:p-4 space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--card-shadow)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-[11.5px] sm:text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      تقدمك الإجمالي في المنهج
                    </div>
                    <div className="text-[13px] sm:text-[14px] font-bold font-num">
                      {completedCount} من {totalChapters} باب مكتمل
                    </div>
                  </div>
                  <span
                    className="text-[19px] sm:text-[22px] font-bold font-num"
                    style={{
                      color: readinessPercent === 100 ? 'var(--status-done)' : 'var(--accent)',
                    }}
                  >
                    {readinessPercent}%
                  </span>
                </div>

                <div
                  className="w-full h-1.5 sm:h-2 rounded-full overflow-hidden"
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
            ) : (
              <section
                className="rounded-[14px] border px-3.5 py-2.5 sm:p-4"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <p className="text-[12px] sm:text-[13px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>ابدأ من هنا: </strong>
                  افتح أول مادة وعلّم على كل باب تخلصه وهيتحسبلك التقدم تلقائياً.
                </p>
              </section>
            )}

            {/* 3. Tools grouped inside ONE card with divide-y rows */}
            <nav
              aria-label="روابط سريعة لوضع الفاينال"
              className="rounded-[14px] border divide-y overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <Link
                href="/finals/schedule"
                className="group px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 transition-colors hover:bg-[var(--bg-inset)]"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <div className="min-w-0">
                    <div className="font-bold text-[13px] sm:text-[14px]">خطة الأيام الكاملة</div>
                    <div className="text-[11.5px] sm:text-[12px] truncate" style={{ color: 'var(--text-muted)' }}>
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
                className="group px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 transition-colors hover:bg-[var(--bg-inset)]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <div className="min-w-0">
                    <div className="font-bold text-[13px] sm:text-[14px]">خريطة التأسيس (اختياري)</div>
                    <div className="text-[11.5px] sm:text-[12px] truncate" style={{ color: 'var(--text-muted)' }}>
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
                className="group px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 transition-colors hover:bg-[var(--bg-inset)]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <div className="min-w-0">
                    <div className="font-bold text-[13px] sm:text-[14px]">كتب الدكاترة PDF (11 مادة)</div>
                    <div className="text-[11.5px] sm:text-[12px] truncate" style={{ color: 'var(--text-muted)' }}>
                      فتح وتحميل مباشر للتخصص والتربوي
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
          <section className="lg:col-span-8 space-y-3 sm:space-y-4">
            <div className="space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] sm:text-lg font-extrabold">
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
                className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mx-1 ps-1 pe-4"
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
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 min-h-[34px] sm:min-h-[38px] rounded-xl border text-xs font-bold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                        color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <span>{opt.label}</span>
                      <span
                        className="text-xs font-extrabold tabular-nums px-1.5 py-0.5 rounded-md"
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
                className="rounded-[14px] border p-8 text-center space-y-2"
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
              <div
                className="divide-y border-y"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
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
                  const isUrgent = days >= 0 && days <= 2;
                  const isPast = days < 0;
                  const primaryFile = getPrimaryRescueFile(subject);
                  const videoHours = formatVideoHours(subject.totalVideoHours);

                  return (
                    <article
                      key={subject.subjectId}
                      className="flex items-center justify-between gap-3 py-3.5 px-2 transition-colors hover:bg-[var(--bg-surface)]/70 rounded-[8px]"
                    >
                      <Link
                        href={`/finals/subject?id=${subject.subjectId}&mode=full`}
                        className="flex-1 min-w-0 space-y-1 group"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <h3
                            className="font-bold text-[15px] leading-snug group-hover:text-[var(--accent)] transition-colors"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {toLatin(subject.name)}
                          </h3>
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-semibold shrink-0"
                            style={{
                              backgroundColor: isComplete
                                ? 'var(--status-done-bg)'
                                : isUrgent
                                  ? 'var(--status-urgent-bg)'
                                  : 'var(--bg-inset)',
                              color: isComplete
                                ? 'var(--status-done)'
                                : isUrgent
                                  ? 'var(--status-urgent)'
                                  : 'var(--text-muted)',
                            }}
                          >
                            {isComplete
                              ? 'جاهز'
                              : isPast
                                ? 'انتهى'
                                : days === 0
                                  ? 'اليوم'
                                  : `باقي ${days} يوم`}
                          </span>
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span>{subject.category === 'specialty' ? 'تخصص' : 'تربوي'}</span>
                          <span className="opacity-45">·</span>
                          <span>{subject.doctor}</span>
                          <span className="opacity-45">·</span>
                          <span>{formatArabicDateFull(subject.examDate)}</span>
                          {videoHours && (
                            <>
                              <span className="opacity-45">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {toLatin(videoHours)}
                              </span>
                            </>
                          )}
                        </div>

                        {doneInSub > 0 && (
                          <div className="flex items-center gap-2 pt-1 max-w-xs">
                            <div
                              className="flex-1 h-1.5 rounded-full overflow-hidden"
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
                            <span
                              className="text-[12px] font-semibold font-num shrink-0"
                              style={{
                                color: isComplete
                                  ? 'var(--status-done)'
                                  : 'var(--text-muted)',
                              }}
                            >
                              {doneInSub}/{totalInSub} {unitLabel}
                            </span>
                          </div>
                        )}
                      </Link>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {primaryFile && !subject.isExternalPlatform && (
                          <a
                            href={primaryFile.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={getQuickFileButtonLabel(primaryFile)}
                            aria-label={getQuickFileButtonLabel(primaryFile)}
                            onClick={() =>
                              trackFinalsActivity('finals_pdf_open', {
                                subjectId: subject.subjectId,
                                fileKey: primaryFile.key,
                                category: primaryFile.category,
                                source: 'hub_card_quick_pdf',
                              })
                            }
                            className="w-10 h-10 rounded-[8px] flex items-center justify-center transition-colors hover:bg-[var(--bg-inset)]"
                            style={{ color: 'var(--accent)' }}
                          >
                            <FileText className="w-4 h-4" />
                          </a>
                        )}
                        <Link
                          href={`/finals/subject?id=${subject.subjectId}&mode=full`}
                          aria-label={`افتح ${toLatin(subject.name)}`}
                          className="w-10 h-10 rounded-[8px] flex items-center justify-center transition-colors hover:bg-[var(--bg-inset)]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <ChevronLeft className="w-4 h-4" />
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
