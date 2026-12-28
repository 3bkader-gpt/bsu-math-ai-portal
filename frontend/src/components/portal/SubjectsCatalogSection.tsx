'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Calendar, ChevronLeft, Search, X } from 'lucide-react';
import content from '@/data/content.json';
import { AcademicSubject } from '@/types/academic';
import { toLatin } from '@/lib/finalsFormatters';
import { EXAM_SCHEDULE_PDF_URL, daysUntil, getCairoDateISO, getFinalsSubjectById } from '@/data/finals-plan';
import { trackFinalsActivity } from '@/lib/finalsTelemetry';

interface SubjectsCatalogSectionProps {
  subjects: AcademicSubject[];
  filteredSubjects: AcademicSubject[];
  selectedSemester: 1 | 2;
  onSemesterChange: (sem: 1 | 2) => void;
  onSearch: (value: string) => void;
  children: React.ReactNode;
  onSelectSubject: (id: number) => void;
  isLoadingSubjects: boolean;
  searchQuery: string;
}

export default function SubjectsCatalogSection({
  subjects,
  filteredSubjects,
  selectedSemester,
  onSemesterChange,
  onSearch,
  children,
  onSelectSubject,
  isLoadingSubjects,
  searchQuery,
}: SubjectsCatalogSectionProps) {
  const [todayISO, setToday] = React.useState('');
  React.useEffect(() => {
    const refresh = () => setToday(getCairoDateISO());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const upcoming = subjects.flatMap(subject => {
    const exam = getFinalsSubjectById(subject.id);
    return todayISO && exam && exam.examDate >= todayISO ? [{ subject, date: exam.examDate }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date))[0];
  const days = upcoming ? daysUntil(upcoming.date, todayISO) : null;
  const term2Count = useMemo(
    () => subjects.filter((s) => (s.semester ?? 1) === 2).length,
    [subjects]
  );

  // Sort subjects by nearest upcoming exam date (upcoming -> no-exam -> finished)
  const orderedSubjects = useMemo(() => {
    const rank = (sub: AcademicSubject): [number, number] => {
      const meta = getFinalsSubjectById(Number(sub.id));
      if (!meta || !todayISO) return [1, 0];
      const d = daysUntil(meta.examDate, todayISO);
      if (d >= 0) return [0, d];
      return [2, Math.abs(d)];
    };
    return [...filteredSubjects].sort((a, b) => {
      const [ga, da] = rank(a);
      const [gb, db] = rank(b);
      if (ga !== gb) return ga - gb;
      return da - db;
    });
  }, [filteredSubjects, todayISO]);


  return (
    <>
      {!todayISO && (
        <div role="status" aria-label="جاري تحميل موعد الامتحان" className="flex min-h-[212px] sm:min-h-[320px] items-center">
          <div className="w-3/5 space-y-4" aria-hidden="true">
            <div className="h-4 w-28 rounded-lg bg-[var(--border-subtle)]" />
            <div className="h-10 w-4/5 max-w-[320px] rounded-lg bg-[var(--bg-inset)]" />
            <div className="h-5 w-36 rounded-lg bg-[var(--bg-inset)]" />
          </div>
        </div>
      )}
      {upcoming && days !== null && !searchQuery && (
        <section aria-labelledby="next-exam" className="relative isolate grid grid-cols-[minmax(0,1fr)_35%] sm:grid-cols-[minmax(0,1fr)_42%] items-center py-6 sm:py-8">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-2 text-[14px] sm:text-[16px] font-bold text-[var(--accent)]">
              <span className="w-6 sm:w-10 border-t-2" />
              الامتحان الجاي
              <span className="text-[var(--text-primary)]">
                {days === 0 ? 'اليوم' : days === 1 ? 'بكرة' : days === 2 ? 'بعد يومين' : days <= 10 ? `بعد ${days} أيام` : `بعد ${days} يوم`}
              </span>
            </p>
            <h2 id="next-exam" className="font-display text-[clamp(34px,5.5vw,64px)] font-bold leading-[1.35] mt-3 mb-1 [overflow-wrap:anywhere]">
              {toLatin(upcoming.subject.name)}
            </h2>
            <time dateTime={upcoming.date} className="block text-[15px] sm:text-[18px] font-semibold text-[var(--text-secondary)]">
              {formatExam(upcoming.date, true)}
            </time>
            <Link href={`/subject?id=${upcoming.subject.id}`} onClick={() => onSelectSubject(upcoming.subject.id)}
              className="inline-flex min-h-[48px] items-center justify-center gap-5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] mt-5 sm:mt-6 px-5 sm:px-7 font-bold text-[16px] hover:bg-[var(--accent-hover)]">
              ابدأ المذاكرة <ArrowLeft size={20} aria-hidden />
            </Link>
          </div>
          <GeometryPlate />
        </section>
      )}
      {children}
      <section aria-label="دليل المواد" className="border-t-2 border-[var(--text-primary)] mt-2">
        <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-7 gap-y-1 pt-2 pb-3 sm:py-4">
          <h2 className="font-display font-bold text-[26px] sm:text-[32px] leading-normal">
            {selectedSemester === 1 ? 'مواد الترم الأول' : 'مواد الترم التاني'}
          </h2>
          <div className="ms-auto flex gap-3 sm:gap-6 text-[13px] sm:text-[15px] font-bold text-[var(--accent)]">
            <Link href="/books" className="inline-flex items-center gap-1.5 min-h-[44px] hover:underline">
              <BookOpen size={17} aria-hidden /> الكتب
            </Link>
            <a href={EXAM_SCHEDULE_PDF_URL} target="_blank" rel="noopener noreferrer"
              onClick={() => trackFinalsActivity('finals_pdf_open', {
                source: 'home_catalog_header', fileKey: 'finals/schedule/exam_schedule_jan_2027.pdf', category: 'schedule',
              })}
              className="inline-flex items-center gap-1.5 min-h-[44px] hover:underline">
              <Calendar size={16} aria-hidden /> الجدول PDF
            </a>
          </div>
          <div className="relative w-full md:w-[300px]">
            <Search size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input aria-label="ابحث عن مادة أو دكتور" value={searchQuery} onChange={e => onSearch(e.target.value)}
              placeholder="ابحث عن مادة أو دكتور" className="w-full h-[46px] border border-[var(--border-strong)] bg-[var(--bg-surface)] rounded-lg px-11 text-[16px] placeholder:text-[var(--text-muted)] focus:outline-[var(--accent)]" />
            {searchQuery && <button type="button" aria-label="مسح البحث" onClick={() => onSearch('')}
              className="absolute left-0 top-0 grid place-items-center w-[46px] h-[46px]"><X size={18} /></button>}
          </div>
        </div>
        {term2Count > 0 && <div className="flex gap-6 mb-3">
          {([1, 2] as const).map(term => (
            <button key={term} type="button" aria-pressed={selectedSemester === term} onClick={() => onSemesterChange(term)}
              className="min-h-[44px] aria-pressed:font-bold aria-pressed:text-[var(--accent)] aria-pressed:border-b-2">
              {term === 1 ? 'الترم الأول' : 'الترم التاني'}
            </button>
          ))}
        </div>}
        {!todayISO || (isLoadingSubjects && !subjects.length) ? (
          <div role="status" aria-label="جاري تحميل المواد" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6">
            {[1,2,3,4,5,6].map(n => <div key={n} className="py-6 border-t border-[var(--border-subtle)]"><div className="h-5 w-2/3 bg-[var(--bg-inset)] rounded-lg" /></div>)}
          </div>
        ) : !orderedSubjects.length ? (
          <div role="status" className="text-center py-10 border-t border-[var(--border-subtle)]">
            <h3 className="font-bold">{searchQuery ? content.semesters.searchEmpty.title : selectedSemester === 2 ? 'الترم التاني لسه فاضي' : content.semesters.semester1.emptyTitle}</h3>
            <p className="mt-2 text-[var(--text-secondary)]">{searchQuery ? content.semesters.searchEmpty.subtitle : selectedSemester === 2 ? 'لما تنزل مواد الترم التاني هتلاقيها هنا.' : content.semesters.semester1.emptySubtitle}</p>
            {selectedSemester === 2 && <button className="min-h-[44px] text-[var(--accent)]" onClick={() => onSemesterChange(1)}>العودة للترم الأول</button>}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8">
            {orderedSubjects.map(sub => {
              const date = getFinalsSubjectById(sub.id)?.examDate;
              const soon = date && todayISO && date >= todayISO;
              return (
                <Link key={sub.id} href={`/subject?id=${sub.id}`} onClick={() => onSelectSubject(sub.id)}
                  className="group flex min-w-0 items-center gap-3 min-h-[82px] sm:min-h-[96px] py-3 border-t border-[var(--border-subtle)] hover:text-[var(--accent)]">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-[16px] sm:text-[17px] leading-[1.65] [overflow-wrap:anywhere]">{toLatin(sub.name)}</h3>
                    {sub.canonicalDoctor && <p className="text-[13px] leading-relaxed mt-0.5 text-[var(--text-muted)]">{toLatin(sub.canonicalDoctor)}</p>}
                  </div>
                  {date && soon && <time dateTime={date} className="text-[13px] font-semibold text-[var(--accent)] whitespace-nowrap">{formatExam(date)}</time>}
                  <ChevronLeft size={16} className="text-[var(--text-muted)] shrink-0" aria-hidden />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function formatExam(date: string, full = false) {
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    weekday: full ? 'long' : undefined, day: 'numeric', month: 'long', timeZone: 'UTC',
  }).format(new Date(date));
}

// A ruled hyperboloid drawn from its two families of straight lines.
const GeometryPlate = React.memo(function GeometryPlate() {
  return (
    <svg viewBox="0 0 380 240" aria-hidden="true" className="w-[120%] sm:w-full max-h-[256px] justify-self-center text-[var(--accent)]" fill="none" stroke="currentColor">
      <g transform="translate(190 120) rotate(24)">
        <path d="M-174 0H174 M0 -126V126" strokeDasharray="4 5" opacity=".6"/>
        <ellipse rx="136" ry="47" opacity=".4" strokeDasharray="3 5" />
        {Array.from({length: 46}, (_, i) => {
          const t = i * Math.PI / 23;
          const x = (a: number) => (94 * Math.cos(a)).toFixed(2);
          const y = (a: number) => (29 * Math.sin(a)).toFixed(2);
          return <path key={i} strokeWidth="1" opacity=".75" d={`M${x(t)} ${Number(y(t))-76} L${x(t+2.35)} ${Number(y(t+2.35))+76} M${x(t)} ${Number(y(t))-76} L${x(t-2.35)} ${Number(y(t-2.35))+76}`} />;
        })}
        <ellipse cy="-76" rx="94" ry="29" strokeWidth="1.7"/>
        <ellipse cy="76" rx="94" ry="29" strokeWidth="1.7"/>
        <ellipse rx="36" ry="11" strokeWidth="1.3"/>
        <circle cx="136" r="3.5" fill="currentColor" />
        <circle cy="-76" cx="-94" r="3.5" fill="currentColor" />
      </g>
    </svg>
  );
});
