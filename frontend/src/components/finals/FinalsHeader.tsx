'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';

export interface FinalsHeaderProps {
  backHref: string;
  backLabel: string;
  title: string;
  readinessLabel?: React.ReactNode;
  readinessDone?: boolean;
  rightSlot?: React.ReactNode;
}

export default function FinalsHeader({
  backHref,
  backLabel,
  title,
  readinessLabel,
  readinessDone = false,
  rightSlot,
}: FinalsHeaderProps) {
  return (
    <header
      className="sticky top-0 z-30 border-b md:backdrop-blur-md"
      style={{
        backgroundColor: 'var(--bg-surface-translucent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Right side (RTL start): Back link + Page title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] rounded-xl border text-xs font-bold shrink-0 transition-colors hover:border-[var(--border-strong)]"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[90px] sm:max-w-none">{backLabel}</span>
          </Link>

          <h1
            className="text-sm sm:text-base font-extrabold tracking-tight truncate"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </h1>
        </div>

        {/* Left side (RTL end): Readiness pill + optional slot + compact ThemeToggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {readinessLabel && (
            <span
              className="hidden xs:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold tabular-nums whitespace-nowrap"
              style={{
                borderColor: readinessDone ? 'var(--status-done)' : 'var(--border-subtle)',
                backgroundColor: readinessDone ? 'var(--status-done-bg)' : 'var(--bg-inset)',
                color: readinessDone ? 'var(--status-done)' : 'var(--text-secondary)',
              }}
            >
              {readinessLabel}
            </span>
          )}

          {rightSlot}

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
