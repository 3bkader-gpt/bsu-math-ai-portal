'use client';

import React, { useEffect, useState } from 'react';
import { Box, Compass, Move3d } from 'lucide-react';
import FinalsHeader from '@/components/finals/FinalsHeader';
import FrenetLab from './labs/FrenetLab';
import TorqueLab from './labs/TorqueLab';

type LabId = 'frenet' | 'torque';

const LAB_TABS: { id: LabId; title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  {
    id: 'frenet',
    title: 'إطار فرينيه (T, N, B)',
    subtitle: 'هندسة تفاضلية',
    icon: Compass,
  },
  {
    id: 'torque',
    title: 'عزم القوة (r × F)',
    subtitle: 'استاتيكا (٢)',
    icon: Move3d,
  },
];

export default function MathLabsClient() {
  const [activeLab, setActiveLab] = useState<LabId>('frenet');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('lab');
    if (param === 'torque' || param === 'frenet') {
      setActiveLab(param);
    }
  }, []);

  const selectLab = (id: LabId) => {
    setActiveLab(id);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('lab', id);
      window.history.replaceState({}, '', url.toString());
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <FinalsHeader
        backHref="/finals"
        backLabel="المراجعات"
        title="مختبر الرياضيات ثلاثي الأبعاد"
        readinessLabel={
          <>
            <Box className="w-3.5 h-3.5" />
            <span>تجريبي — 2 مختبر</span>
          </>
        }
      />

      <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-7 space-y-5 flex-1">
        {/* Intro & Tab Bar */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              جرّب المفاهيم الفراغية بإيدك
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              رسومات ثلاثية الأبعاد مولّدة مباشرة بالكود — بدون ملفات تحميل ثقيلة، ومتوافقة مع الموبايل والوضع الليلي.
            </p>
          </div>

          <div
            className="inline-flex p-1 rounded-[12px] border gap-1 self-start sm:self-auto"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {LAB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeLab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectLab(tab.id)}
                  className="inline-flex items-center gap-2 px-3 sm:px-4 min-h-[40px] rounded-[8px] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="flex flex-col items-start leading-tight">
                    <span>{tab.title}</span>
                    <span
                      className="text-[10px] font-semibold opacity-80"
                    >
                      {tab.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Interactive 3D Lab */}
        {activeLab === 'frenet' ? <FrenetLab /> : <TorqueLab />}
      </main>
    </div>
  );
}
