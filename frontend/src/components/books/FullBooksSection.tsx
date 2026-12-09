'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Download, ExternalLink, Search } from 'lucide-react';
import { FULL_COURSE_BOOK_GROUPS } from '@/data/full-books';

interface FullBooksSectionProps {
  variant?: 'home' | 'page';
}

export default function FullBooksSection({ variant = 'home' }: FullBooksSectionProps) {
  const [filter, setFilter] = useState<'all' | 'specialty' | 'pedagogy'>('all');
  const [query, setQuery] = useState('');

  const specialtyCount = useMemo(
    () => FULL_COURSE_BOOK_GROUPS.filter((g) => g.category === 'specialty').length,
    []
  );
  const pedagogyCount = useMemo(
    () => FULL_COURSE_BOOK_GROUPS.filter((g) => g.category === 'pedagogy').length,
    []
  );

  const visibleGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FULL_COURSE_BOOK_GROUPS.filter((group) => {
      if (filter !== 'all' && group.category !== filter) return false;
      if (!q) return true;
      return (
        group.title.toLowerCase().includes(q) ||
        group.doctor.toLowerCase().includes(q) ||
        group.books.some((book) => book.title.toLowerCase().includes(q))
      );
    });
  }, [filter, query]);

  return (
    <section
      id="full-books-section"
      dir="rtl"
      className="scroll-mt-20 rounded-2xl sm:rounded-3xl border p-4 sm:p-6 space-y-4 transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent)',
            }}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className="text-base sm:text-xl font-black tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                كتب الدكاترة الكاملة (PDF)
              </h3>
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold border tabular-nums"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent)',
                }}
              >
                {FULL_COURSE_BOOK_GROUPS.length} مادة
              </span>
            </div>
            <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
              جميع كتب الدكاترة والمقررات الدراسية كاملة بصيغة PDF للتحميل المباشر والمذاكرة.
            </p>
          </div>
        </div>

        {variant === 'home' && (
          <Link
            href="/books"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors hover:border-[var(--border-strong)] self-start sm:self-auto"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <span>فتح صفحة كتب الدكاترة</span>
            <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          </Link>
        )}
      </div>

      {/* Filter Tabs + Optional Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div
          className="inline-flex items-center p-1 rounded-xl border self-start"
          style={{
            backgroundColor: 'var(--bg-inset)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {[
            { id: 'all' as const, label: `الكل (${FULL_COURSE_BOOK_GROUPS.length})` },
            { id: 'specialty' as const, label: `التخصص (${specialtyCount})` },
            { id: 'pedagogy' as const, label: `التربوي (${pedagogyCount})` },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className="px-3 min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {variant === 'page' && (
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم الكتاب أو الدكتور..."
              className="w-full pr-9 pl-3 min-h-[38px] rounded-xl border text-xs sm:text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <Search
              className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
          </div>
        )}
      </div>

      {/* Books Grid */}
      {visibleGroups.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-center text-xs sm:text-sm font-semibold"
          style={{
            backgroundColor: 'var(--bg-inset)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          لا يوجد كتاب مطابق للبحث الحالي.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleGroups.map((group) => {
            const isSpecialty = group.category === 'specialty';
            const primaryBook = group.books[0];
            const extraBooks = group.books.slice(1);
            return (
              <div
                key={group.subjectId}
                className="rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors hover:border-[var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg-inset)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                      style={
                        isSpecialty
                          ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                          : { backgroundColor: 'var(--status-warn-bg)', color: 'var(--status-warn)' }
                      }
                    >
                      {isSpecialty ? 'تخصص' : 'تربوي'}
                    </span>
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md border tabular-nums"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {group.books.length > 1 ? 'مترجم + أصلي' : primaryBook.sizeLabel}
                    </span>
                  </div>

                  <h4
                    className="text-xs sm:text-sm font-extrabold leading-snug line-clamp-2"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {group.title}
                  </h4>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    <span>{group.doctor}</span>
                    {group.books.length > 1 && (
                      <>
                        <span className="opacity-50">·</span>
                        <span style={{ color: 'var(--accent)' }}>متاح الكامل المترجم والأصلي</span>
                      </>
                    )}
                  </div>
                </div>

                {extraBooks.length === 0 ? (
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={primaryBook.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>فتح / تحميل PDF</span>
                    </a>

                    <Link
                      href={`/finals/subject?id=${group.subjectId}`}
                      className="min-h-[38px] px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center shrink-0 transition-colors hover:border-[var(--border-strong)]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                      title="ملخصات وفيديوهات المادة في وضع الفاينال"
                    >
                      الفاينال
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-1">
                    <a
                      href={primaryBook.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>{primaryBook.shortLabel || 'الكامل المترجم'} ({primaryBook.sizeLabel})</span>
                    </a>

                    <div className="flex items-center gap-2">
                      {extraBooks.map((extraBook) => (
                        <a
                          key={extraBook.id}
                          href={extraBook.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors hover:border-[var(--border-strong)]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Download className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                          <span>{extraBook.shortLabel || extraBook.title} ({extraBook.sizeLabel})</span>
                        </a>
                      ))}

                      <Link
                        href={`/finals/subject?id=${group.subjectId}`}
                        className="min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center shrink-0 transition-colors hover:border-[var(--border-strong)]"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                        title="ملخصات وفيديوهات المادة في وضع الفاينال"
                      >
                        الفاينال
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
