'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import content from '@/data/content.json';
import { AcademicSubject } from '@/types/academic';
import { SUBJECT_THEME_STYLES } from '@/lib/subjectMeta';

interface SubjectsCatalogSectionProps {
  subjects: AcademicSubject[];
  filteredSubjects: AcademicSubject[];
  selectedSemester: 1 | 2;
  onSemesterChange: (sem: 1 | 2) => void;
  activeSubjectId: number | null;
  onSelectSubject: (id: number) => void;
  isLoadingSubjects: boolean;
  searchQuery: string;
  isGirls: boolean;
  isDark: boolean;
}

export default function SubjectsCatalogSection({
  subjects,
  filteredSubjects,
  selectedSemester,
  onSemesterChange,
  activeSubjectId,
  onSelectSubject,
  isLoadingSubjects,
  searchQuery,
  isGirls,
  isDark,
}: SubjectsCatalogSectionProps) {
  return (
    <section>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
        <div>
          <h3 className="text-lg sm:text-xl font-extrabold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <span>{selectedSemester === 1 ? 'مواد الترم الأول' : 'مواد الترم الثاني'}</span>
            <span
              className="text-xs font-semibold tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              ({filteredSubjects.length})
            </span>
          </h3>
          <p className="text-xs sm:text-sm font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {isGirls
              ? 'اختاري المادة واستمتعي بالمحاضرات والشرح والزتونة'
              : 'اختار المادة وتصفح المحاضرات والشرح والملخصات'}
          </p>
        </div>

        {/* Quiet Semester Switcher Tabs */}
        <div
          style={{
            backgroundColor: 'var(--bg-inset)',
          }}
          className="inline-flex items-center p-1 rounded-xl self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => onSemesterChange(1)}
            style={{
              backgroundColor: selectedSemester === 1 ? 'var(--bg-surface)' : 'transparent',
              color: selectedSemester === 1 ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: selectedSemester === 1 ? 'var(--card-shadow)' : 'none',
            }}
            className="shrink-0 whitespace-nowrap px-3.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <span className="shrink-0">الترم الأول</span>
            <span className="text-[11px] opacity-70 tabular-nums">
              {subjects.filter((s) => (s.semester ?? 1) === 1).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSemesterChange(2)}
            style={{
              backgroundColor: selectedSemester === 2 ? 'var(--bg-surface)' : 'transparent',
              color: selectedSemester === 2 ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: selectedSemester === 2 ? 'var(--card-shadow)' : 'none',
            }}
            className="shrink-0 whitespace-nowrap px-3.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <span className="shrink-0">الترم الثاني</span>
            <span className="text-[11px] opacity-70 tabular-nums">
              {subjects.filter((s) => (s.semester ?? 1) === 2).length}
            </span>
          </button>
        </div>
      </div>

      {isLoadingSubjects && filteredSubjects.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              style={{ borderColor: 'var(--border-subtle)' }}
              className="py-4 px-3 border-b animate-pulse flex items-center gap-3"
            >
              <div className="w-6 h-4 rounded bg-gray-500/15 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 bg-gray-500/15 rounded" />
                <div className="h-3 w-1/2 bg-gray-500/10 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredSubjects.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
          className="rounded-3xl border p-8 sm:p-12 text-center max-w-xl mx-auto my-6 transition-colors shadow-sm"
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-3xl select-none">
            {searchQuery ? '🔍' : selectedSemester === 2 ? '⏳' : '📚'}
          </div>
          <h4 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            {searchQuery
              ? content.semesters.searchEmpty.title
              : selectedSemester === 2
              ? content.semesters.semester2.emptyTitle
              : content.semesters.semester1.emptyTitle}
          </h4>
          <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {searchQuery
              ? content.semesters.searchEmpty.subtitle
              : selectedSemester === 2
              ? content.semesters.semester2.emptySubtitle
              : content.semesters.semester1.emptySubtitle}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-0">
          {filteredSubjects.map((sub, idx) => {
            const baseStyleConfig = SUBJECT_THEME_STYLES[sub.name] || {
              charm: '',
              badgeTag: 'مقرر دراسي',
              darkBadge: '',
              lightBadge: '',
              glowColor: '',
              boysCharm: '',
              boysBadgeTag: 'مقرر دراسي',
              boysDarkBadge: '',
              boysLightBadge: '',
              boysGlowColor: '',
            };
            const styleConfig =
              sub.theme_config && typeof sub.theme_config === 'object'
                ? { ...baseStyleConfig, ...sub.theme_config }
                : baseStyleConfig;

            const activeBadgeTag = isGirls ? styleConfig.badgeTag : styleConfig.boysBadgeTag;
            const indexLabel = String(idx + 1).padStart(2, '0');
            // Keep vars referenced quietly without lint complaints
            void activeSubjectId;
            void isDark;

            return (
              <Link
                key={sub.id}
                href={`/subject?id=${sub.id}`}
                onClick={() => onSelectSubject(sub.id)}
                className="py-4 px-3 border-b border-[var(--border-subtle)] text-right transition-colors flex items-center justify-between gap-3 cursor-pointer group min-w-0 rounded-lg hover:bg-[var(--bg-surface)]/70"
              >
                <div className="flex items-baseline gap-3 min-w-0 flex-1">
                  <span
                    className="text-xs font-mono font-semibold tabular-nums shrink-0 opacity-65 group-hover:opacity-100 transition-opacity"
                    style={{ color: 'var(--text-muted)' }}
                    dir="ltr"
                  >
                    {indexLabel}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h4
                      className="font-bold text-sm sm:text-[15px] line-clamp-1 leading-snug transition-colors group-hover:text-[var(--accent)]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {sub.name}
                    </h4>
                    <div
                      className="flex items-center gap-1.5 text-xs font-medium truncate"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {sub.canonicalDoctor && <span className="truncate">{sub.canonicalDoctor}</span>}
                      {sub.canonicalDoctor && activeBadgeTag && <span className="opacity-45">·</span>}
                      {activeBadgeTag && <span className="shrink-0 opacity-85">{activeBadgeTag}</span>}
                    </div>
                  </div>
                </div>
                <ChevronLeft
                  className="w-4 h-4 opacity-40 group-hover:opacity-100 group-hover:-translate-x-0.5 transition-all shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
