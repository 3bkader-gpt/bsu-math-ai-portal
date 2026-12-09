'use client';

import React from 'react';
import FinalsHeader from '@/components/finals/FinalsHeader';
import FullBooksSection from '@/components/books/FullBooksSection';

export default function FullBooksPage() {
  return (
    <div
      dir="rtl"
      className="min-h-screen pb-16"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <FinalsHeader
        backHref="/"
        backLabel="الرئيسية"
        title="الكتب الكاملة PDF"
        readinessLabel="١٢ كتاب"
      />

      <main className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7">
        <FullBooksSection variant="page" />
      </main>
    </div>
  );
}
