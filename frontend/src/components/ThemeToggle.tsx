'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Sun, Moon, Check } from 'lucide-react';

export type PersonaType = 'boys' | 'girls';
export type ModeType = 'light' | 'dark';

export const THEME_PALETTES = {
  'boys-light': {
    '--bg-page': '#F6F2E9',
    '--bg-surface': '#FFFFFF',
    '--bg-surface-elevated': '#EDE8DC',
    '--bg-surface-translucent': 'rgba(255, 255, 255, 0.95)',
    '--text-primary': '#0D1919',
    '--text-secondary': '#1B3333',
    '--text-muted': '#365353',
    '--border-subtle': '#D6C7AF',
    '--border-prominent': '#C0AE92',
    '--border-interactive': '#115E59',
    '--accent-primary': '#115E59',
    '--accent-primary-hover': '#0F4C47',
    '--accent-cyan': '#0D9488',
    '--accent-emerald': '#059669',
    '--accent-amber': '#C8963E',
    '--accent-rose': '#BE123C',
    '--math-formula-color': '#0D1919',
    '--math-block-bg': '#EDE8DC',
    '--math-block-border': '#C0AE92',
    '--card-shadow': '0 4px 20px -2px rgba(17, 94, 89, 0.08), 0 1px 3px 0 rgba(0, 0, 0, 0.04)',
    '--card-shadow-hover': '0 12px 28px -4px rgba(17, 94, 89, 0.16), 0 2px 6px -1px rgba(0, 0, 0, 0.05)',
  },
  'boys-dark': {
    '--bg-canvas': '#11100E',
    '--bg-page': '#11100E',
    '--bg-surface': '#181613',
    '--bg-inset': '#211E1A',
    '--bg-surface-elevated': '#211E1A',
    '--bg-surface-translucent': 'rgba(17, 16, 14, 0.90)',
    '--text-primary': '#F2EDE4',
    '--text-secondary': '#B2AAA0',
    '--text-muted': '#7C756B',
    '--border-subtle': 'rgba(242, 237, 228, 0.08)',
    '--border-strong': 'rgba(242, 237, 228, 0.16)',
    '--border-prominent': 'rgba(242, 237, 228, 0.16)',
    '--border-interactive': '#E2A336',
    '--surface-highlight': 'rgba(242, 237, 228, 0.03)',
    '--accent': '#E2A336',
    '--accent-hover': '#ECA93F',
    '--accent-fg': '#141008',
    '--accent-soft': 'rgba(226, 163, 54, 0.12)',
    '--accent-primary': '#E2A336',
    '--accent-primary-hover': '#ECA93F',
    '--accent-cyan': '#EBB652',
    '--accent-emerald': '#47C98E',
    '--accent-amber': '#F28B3C',
    '--accent-rose': '#EF6461',
    '--status-urgent': '#EF6461',
    '--status-urgent-bg': 'rgba(239, 100, 97, 0.12)',
    '--status-done': '#47C98E',
    '--status-done-bg': 'rgba(71, 201, 142, 0.12)',
    '--status-warn': '#F28B3C',
    '--status-warn-bg': 'rgba(242, 139, 60, 0.12)',
    '--math-formula-color': '#F3D49B',
    '--math-block-bg': '#151310',
    '--math-block-border': 'rgba(226, 163, 54, 0.22)',
    '--card-shadow': '0 8px 24px -10px rgba(0, 0, 0, 0.55)',
    '--card-shadow-hover': '0 12px 28px -10px rgba(0, 0, 0, 0.65)',
  },
  'girls-light': {
    '--bg-page': '#FAF5F0',
    '--bg-surface': '#FFFFFF',
    '--bg-surface-elevated': '#FFF4F7',
    '--bg-surface-translucent': 'rgba(255, 255, 255, 0.95)',
    '--text-primary': '#240B15',
    '--text-secondary': '#441C2B',
    '--text-muted': '#6B384A',
    '--border-subtle': '#ECC8D2',
    '--border-prominent': '#E0B2C0',
    '--border-interactive': '#C46D82',
    '--accent-primary': '#C46D82',
    '--accent-primary-hover': '#A85266',
    '--accent-cyan': '#E07A9E',
    '--accent-emerald': '#059669',
    '--accent-amber': '#E08A5E',
    '--accent-rose': '#BE123C',
    '--math-formula-color': '#240B15',
    '--math-block-bg': '#FFF4F7',
    '--math-block-border': '#E0B2C0',
    '--card-shadow': '0 4px 20px -2px rgba(196, 109, 130, 0.1), 0 1px 3px 0 rgba(0, 0, 0, 0.03)',
    '--card-shadow-hover': '0 12px 28px -4px rgba(196, 109, 130, 0.18), 0 2px 6px -1px rgba(0, 0, 0, 0.05)',
  },
  'girls-dark': {
    '--bg-canvas': '#110D12',
    '--bg-page': '#110D12',
    '--bg-surface': '#19131B',
    '--bg-inset': '#231B26',
    '--bg-surface-elevated': '#231B26',
    '--bg-surface-translucent': 'rgba(17, 13, 18, 0.90)',
    '--text-primary': '#F7EEF3',
    '--text-secondary': '#C8B4C0',
    '--text-muted': '#8E7886',
    '--border-subtle': 'rgba(247, 238, 243, 0.08)',
    '--border-strong': 'rgba(247, 238, 243, 0.16)',
    '--border-prominent': 'rgba(247, 238, 243, 0.16)',
    '--border-interactive': '#E5738A',
    '--surface-highlight': 'rgba(247, 238, 243, 0.03)',
    '--accent': '#E5738A',
    '--accent-hover': '#EE889D',
    '--accent-fg': '#1F090E',
    '--accent-soft': 'rgba(229, 115, 138, 0.13)',
    '--accent-primary': '#E5738A',
    '--accent-primary-hover': '#EE889D',
    '--accent-cyan': '#F472B6',
    '--accent-emerald': '#34D399',
    '--accent-amber': '#FBBF24',
    '--accent-rose': '#FDA4AF',
    '--math-formula-color': '#FFE4EC',
    '--math-block-bg': '#1F1326',
    '--math-block-border': 'rgba(229, 115, 138, 0.24)',
    '--card-shadow': '0 8px 24px -10px rgba(0, 0, 0, 0.60)',
    '--card-shadow-hover': '0 12px 30px -10px rgba(0, 0, 0, 0.70)',
  },
};

const THEME_OPTIONS: { persona: PersonaType; mode: ModeType; label: string; dot: string }[] = [
  { persona: 'boys', mode: 'light', label: 'شبابي نهاري', dot: '#0F625B' },
  { persona: 'boys', mode: 'dark', label: 'شبابي ليلي', dot: '#E2A336' },
  { persona: 'girls', mode: 'light', label: 'بناتي نهاري', dot: '#B03E5B' },
  { persona: 'girls', mode: 'dark', label: 'بناتي ليلي', dot: '#E5738A' },
];

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [persona, setPersona] = useState<PersonaType>('boys');
  const [mode, setMode] = useState<ModeType>('light');
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const applyTheme = (p: PersonaType, m: ModeType) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    const safePersona = p === ('academic' as any) ? 'boys' : p;

    root.setAttribute('data-persona', safePersona);
    root.setAttribute('data-mode', m);

    if (m === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }

    // Ensure no stale inline CSS variable overrides block globals.css tokens
    root.removeAttribute('style');

    try {
      localStorage.setItem('bsu_portal_persona', safePersona);
      localStorage.setItem('bsu_portal_mode', m);
      localStorage.setItem('bsu_math_theme', m);
      window.dispatchEvent(new CustomEvent('bsu_theme_changed', { detail: { persona: safePersona, mode: m } }));
    } catch {
      // Ignore private browsing errors
    }
  };

  useEffect(() => {
    try {
      let savedPersona = (localStorage.getItem('bsu_portal_persona') as PersonaType) || 'boys';
      if (savedPersona === ('academic' as any)) {
        savedPersona = 'boys';
        localStorage.setItem('bsu_portal_persona', 'boys');
      }

      let savedMode = localStorage.getItem('bsu_portal_mode') as ModeType | null;

      if (!savedMode) {
        const oldTheme = localStorage.getItem('bsu_math_theme') as ModeType | null;
        savedMode = oldTheme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      }

      setPersona(savedPersona);
      setMode(savedMode);
      applyTheme(savedPersona, savedMode);
    } catch {
      // fallback
    }
    setMounted(true);

    const handleExternalThemeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ persona?: PersonaType; mode?: ModeType }>).detail;
      if (detail?.persona) setPersona(detail.persona);
      if (detail?.mode) setMode(detail.mode);
    };
    window.addEventListener('bsu_theme_changed', handleExternalThemeChange);
    return () => window.removeEventListener('bsu_theme_changed', handleExternalThemeChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelectOption = (p: PersonaType, m: ModeType) => {
    setPersona(p);
    setMode(m);
    applyTheme(p, m);
    setOpen(false);
  };

  if (!mounted) {
    return (
      <div className={`w-11 h-11 rounded-[8px] animate-pulse ${className}`} style={{ backgroundColor: 'var(--bg-inset)' }} />
    );
  }

  const isDark = mode === 'dark';

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="المظهر والنسخة"
        title="تغيير المظهر والنسخة"
        className="min-h-[44px] min-w-[44px] rounded-[8px] flex items-center justify-center transition-colors cursor-pointer hover:opacity-85"
        style={{
          backgroundColor: 'var(--bg-inset)',
          color: 'var(--text-primary)',
        }}
      >
        {isDark ? (
          <Moon className="w-[18px] h-[18px]" style={{ color: 'var(--accent)' }} aria-hidden="true" />
        ) : (
          <Sun className="w-[18px] h-[18px]" style={{ color: 'var(--accent)' }} aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="اختيارات المظهر"
          dir="rtl"
          className="absolute left-0 top-full mt-2 w-44 rounded-[14px] border p-1.5 z-50"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow-hover)',
          }}
        >
          {THEME_OPTIONS.map((opt) => {
            const active = persona === opt.persona && mode === opt.mode;
            return (
              <button
                key={`${opt.persona}-${opt.mode}`}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => handleSelectOption(opt.persona, opt.mode)}
                className="w-full min-h-[40px] px-3 rounded-[8px] flex items-center justify-between gap-2 text-[13px] font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-inset)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: opt.dot }}
                    aria-hidden="true"
                  />
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ThemeToggle;
