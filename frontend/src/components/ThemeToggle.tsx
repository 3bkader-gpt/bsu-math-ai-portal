'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon, Zap, Heart } from 'lucide-react';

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

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [persona, setPersona] = useState<PersonaType>('boys');
  const [mode, setMode] = useState<ModeType>('light');
  const [mounted, setMounted] = useState(false);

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

  const handlePersonaChange = (newPersona: PersonaType) => {
    setPersona(newPersona);
    applyTheme(newPersona, mode);
  };

  const handleModeToggle = () => {
    const newMode: ModeType = mode === 'dark' ? 'light' : 'dark';
    setMode(newMode);
    applyTheme(persona, newMode);
  };

  if (!mounted) {
    return (
      <div className={`inline-flex items-center gap-1.5 p-1 rounded-2xl border border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-slate-900/50 opacity-60 ${className}`}>
        <div className="w-18 h-7 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="w-14 h-7 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  const isDark = mode === 'dark';
  const isGirls = persona === 'girls';

  return (
    <div
      className={`inline-flex items-center gap-1 p-0.5 sm:p-1 rounded-xl border transition-all duration-300 shadow-xs ${className}`}
      style={{
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--border-subtle)',
      }}
      role="region"
      aria-label="إعدادات المظهر والنسخة"
    >
      {/* 1. Persona Selector (Boys vs Girls) */}
      <div
        className="flex items-center p-0.5 rounded-xl border shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <button
          type="button"
          onClick={() => handlePersonaChange('boys')}
          title="النسخة الشبابية: طابع أكاديمي دافئ"
          aria-label="النسخة الشبابية"
          className={`min-h-[44px] min-w-[44px] px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${!isGirls
              ? 'shadow-sm'
              : 'opacity-75 hover:opacity-100'
            }`}
          style={{
            backgroundColor: !isGirls ? (isDark ? 'var(--accent-soft)' : '#0F625B') : 'transparent',
            color: !isGirls ? (isDark ? '#EBB652' : '#FFFFFF') : 'var(--text-muted)',
            border: !isGirls && isDark ? '1px solid rgba(226, 163, 54, 0.30)' : '1px solid transparent',
          }}
        >
          <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">شبابي</span>
        </button>

        <button
          type="button"
          onClick={() => handlePersonaChange('girls')}
          title="نسخة البنات: درجات برقوقي دافئ وروز هادئ"
          aria-label="نسخة البنات"
          className={`min-h-[44px] min-w-[44px] px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${isGirls
              ? 'shadow-sm'
              : 'opacity-75 hover:opacity-100'
            }`}
          style={{
            backgroundColor: isGirls ? (isDark ? 'var(--accent-soft)' : '#B03E5B') : 'transparent',
            color: isGirls ? (isDark ? '#EE889D' : '#FFFFFF') : 'var(--text-muted)',
            border: isGirls && isDark ? '1px solid rgba(229, 115, 138, 0.32)' : '1px solid transparent',
          }}
        >
          <Heart className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">بناتي</span>
        </button>
      </div>

      {/* Vertical Divider */}
      <div
        className="h-4 w-px mx-0.5 opacity-40 shrink-0"
        style={{ backgroundColor: 'var(--border-prominent)' }}
      />

      {/* 2. Light / Dark Mode Toggle */}
      <button
        type="button"
        onClick={handleModeToggle}
        title={isDark ? 'التبديل إلى الوضع النهاري (Light Mode)' : 'التبديل إلى الوضع الليلي (Dark Mode)'}
        className="min-h-[44px] min-w-[44px] p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border shadow-xs shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">نهاري</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span className="hidden md:inline">ليلي</span>
          </>
        )}
      </button>
    </div>
  );
}

export default ThemeToggle;
