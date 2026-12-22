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
      className="sticky top-0 z-30 border-b md:backdrop-blur-md overflow-x-clip"
      style={{
        backgroundColor: 'var(--bg-surface-translucent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Right side (RTL start): Back link + Page title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[44px] rounded-[8px] border text-xs font-bold shrink-0 transition-colors hover:border-[var(--border-strong)]"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[80px] sm:max-w-none">{backLabel}</span>
          </Link>

          <h1
            className="text-sm sm:text-base font-extrabold tracking-tight truncate min-w-0"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </h1>

          {readinessLabel && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[12px] font-semibold tabular-nums whitespace-nowrap shrink-0"
              style={{
                borderColor: readinessDone ? 'var(--status-done)' : 'var(--border-subtle)',
                backgroundColor: readinessDone ? 'var(--status-done-bg)' : 'var(--bg-inset)',
                color: readinessDone ? 'var(--status-done)' : 'var(--text-muted)',
              }}
            >
              {readinessLabel}
            </span>
          )}
        </div>

        {/* Left side (RTL end): optional slot + compact ThemeToggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {rightSlot}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
