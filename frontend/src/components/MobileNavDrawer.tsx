'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  X, 
  Sun, 
  Moon, 
  Brain, 
  Clock, 
  Coffee, 
  Volume2, 
  VolumeX, 
  Flag,
  GraduationCap,
  ChevronLeft,
  BookOpen,
  Crosshair,
  Zap,
  Ruler,
  Calendar,
  Timer,
  PencilLine,
  Bookmark,
} from 'lucide-react';
import { isAudioMuted, setAudioMuted, playSound } from '@/lib/audio/soundEngine';
import { PersonaType, ModeType } from './ThemeToggle';
import DeveloperCreditsPill from './DeveloperCreditsPill';
import { getStudentProfileLocal, PROFILE_UPDATED_EVENT } from '@/lib/studentProfile';
import { StudentGamificationPill } from '@/components/gamification/StudentGamificationPill';

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isGirls: boolean;
  isDark: boolean;
  onOpenMistakeNotebook?: () => void;
  onOpenMicroSession?: () => void;
  onOpenWrapUp?: () => void;
  onOpenDevCredits?: () => void;
  onOpenEditProfile?: () => void;
  onOpenHurdles?: () => void;
  onOpenExamBuilder?: () => void;
  onOpenFormulaSheet?: () => void;
  onOpenRecoveryPlanner?: () => void;
  onOpenFocusAmbience?: () => void;
  onOpenMathScratchpad?: () => void;
  onOpenStudentBinder?: () => void;
}

export function MobileNavDrawer({
  isOpen,
  onClose,
  isGirls,
  isDark,
  onOpenMistakeNotebook,
  onOpenMicroSession,
  onOpenWrapUp,
  onOpenDevCredits,
  onOpenEditProfile,
  onOpenHurdles,
  onOpenExamBuilder,
  onOpenFormulaSheet,
  onOpenRecoveryPlanner,
  onOpenFocusAmbience,
  onOpenMathScratchpad,
  onOpenStudentBinder,
}: MobileNavDrawerProps) {
  const [isMuted, setIsMuted] = useState(false);
  const [studentName, setStudentName] = useState('');

  useEffect(() => {
    setIsMuted(isAudioMuted());
    const profile = getStudentProfileLocal();
    setStudentName(profile.name);

    const handleProfileUpdate = (e: any) => {
      if (e.detail?.name !== undefined) setStudentName(e.detail.name);
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
  }, [isOpen]);

  // Bulletproof Body Scroll Lock when Drawer is open
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    } else {
      const scrollY = document.body.style.top;
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      if (scrollY) {
        const topVal = parseInt(scrollY || '0', 10);
        window.scrollTo(0, isNaN(topVal) ? 0 : topVal * -1);
      }
    }

    return () => {
      const scrollY = document.body.style.top;
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      if (scrollY) {
        const topVal = parseInt(scrollY || '0', 10);
        window.scrollTo(0, isNaN(topVal) ? 0 : topVal * -1);
      }
    };
  }, [isOpen]);

  // Handle Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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

    root.removeAttribute('style');

    try {
      localStorage.setItem('bsu_portal_persona', safePersona);
      localStorage.setItem('bsu_portal_mode', m);
      localStorage.setItem('bsu_math_theme', m);
      window.dispatchEvent(
        new CustomEvent('bsu_theme_changed', {
          detail: { persona: safePersona, mode: m },
        })
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handlePersonaSelect = (targetPersona: 'boys' | 'girls') => {
    if ((targetPersona === 'girls' && isGirls) || (targetPersona === 'boys' && !isGirls)) return;
    const currentMode = isDark ? 'dark' : 'light';
    applyTheme(targetPersona, currentMode);
  };

  const handleModeSelect = (targetMode: 'light' | 'dark') => {
    if ((targetMode === 'dark' && isDark) || (targetMode === 'light' && !isDark)) return;
    const currentPersona = isGirls ? 'girls' : 'boys';
    applyTheme(currentPersona, targetMode);
  };

  const handleSoundSelect = (targetMuted: boolean) => {
    if (isMuted === targetMuted) return;
    setAudioMuted(targetMuted);
    setIsMuted(targetMuted);
    if (!targetMuted) {
      playSound('xp_chime');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" dir="rtl" role="dialog" aria-modal="true">
      {/* Backdrop with Blur */}
      <div 
        className="fixed inset-0 bg-black/70 md:bg-black/60 md:backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out Drawer Panel */}
      <div 
        className="relative w-full max-w-xs sm:max-w-sm h-full shadow-2xl border-r flex flex-col z-10 transition-transform animate-in slide-in-from-right duration-250 ease-out"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2">
            <div 
              className="w-8 h-8 rounded-lg flex items-center justify-center border shadow-xs"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {<GraduationCap className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />}
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight">إعدادات المنصة</h2>
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                تربية بني سويف • رياضيات
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            title="إغلاق القائمة"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body (Scrollable inside drawer without affecting background) */}
        <div className="flex-1 overflow-y-auto px-4 pt-3.5 pb-6 space-y-4">
          
          {/* Student Profile Card + XP/Streak (moved out of header navbar) */}
          <div
            className="p-3 rounded-xl border space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center font-extrabold text-sm shrink-0 select-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent)',
                  }}
                >
                  {studentName ? studentName.charAt(0) : <GraduationCap className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                    {studentName ? studentName : 'طالب تانية رياضيات'}
                  </span>
                  <span className="block text-[12px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    كلية التربية · دفعة 2026
                  </span>
                </div>
              </div>

              {onOpenEditProfile && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenEditProfile, 150);
                  }}
                  className="text-[12px] font-bold px-2.5 py-1.5 rounded-[8px] border transition-colors hover:border-[var(--border-strong)] cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  تعديل
                </button>
              )}
            </div>
            <div className="pt-1 border-t flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                تقدمك ونقاطك
              </span>
              <StudentGamificationPill isGirls={isGirls} isDark={isDark} />
            </div>
          </div>

          {/* Group 1: Revision & Exams */}
          <div className="space-y-1.5">
            <h3 className="text-[12px] font-bold tracking-wide px-1" style={{ color: 'var(--text-muted)' }}>
              المراجعة والامتحانات
            </h3>

            <div className="space-y-0.5">
              <Link
                href="/books"
                onClick={onClose}
                className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-[8px] text-[13px] font-bold transition-colors hover:bg-[var(--bg-inset)]"
                style={{ color: 'var(--text-primary)' }}
              >
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>كتب الدكاترة PDF (11 مادة)</span>
                </div>
                <ChevronLeft className="w-4 h-4 opacity-45" />
              </Link>

              {onOpenMistakeNotebook && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenMistakeNotebook, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Brain className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>كراسة الأخطاء الذكية</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenHurdles && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenHurdles, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Crosshair className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>أصعب الفخاخ (رادار الدفعة)</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenExamBuilder && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenExamBuilder, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Zap className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>محاكي الامتحانات المخصص</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenFormulaSheet && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenFormulaSheet, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Ruler className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>كشكول القوانين للطباعة</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenRecoveryPlanner && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenRecoveryPlanner, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>خطة الإنقاذ والتراكمات</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}
            </div>
          </div>

          {/* Group 2: Study Tools (separated by hairline divider) */}
          <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <h3 className="text-[12px] font-bold tracking-wide px-1" style={{ color: 'var(--text-muted)' }}>
              أدوات المذاكرة
            </h3>

            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  document.getElementById('issue-report-trigger')?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 min-h-[44px] rounded-xl text-[13px] font-semibold hover:bg-[var(--bg-inset)] cursor-pointer"
              >
                <Flag className="w-4 h-4 text-[var(--accent)]" />
                بلّغ عن مشكلة
              </button>
              {onOpenMicroSession && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenMicroSession, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>جلسة الـ 5 دقائق</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenWrapUp && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenWrapUp, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Coffee className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>استريح (ملخص اليوم)</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenFocusAmbience && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenFocusAmbience, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Timer className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>مؤقت بومودورو والتركيز</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenMathScratchpad && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenMathScratchpad, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <PencilLine className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>مسودة الرياضيات والحاسبة</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}

              {onOpenStudentBinder && (
                <button
                  onClick={() => {
                    onClose();
                    setTimeout(onOpenStudentBinder, 150);
                  }}
                  className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl text-xs sm:text-[13px] font-semibold transition-colors hover:bg-[var(--bg-inset)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <Bookmark className="w-4 h-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                    <span>كشكول ملاحظاتي</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 opacity-40" />
                </button>
              )}
            </div>
          </div>

          {/* Theme & Persona Customization */}
          <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <h3 className="text-xs font-bold px-1" style={{ color: 'var(--text-muted)' }}>
              المظهر والتفضيلات
            </h3>

            {/* 1. Persona Switcher (Boys vs Girls) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  طابع النسخة والأسلوب
                </span>
              </div>
              <div 
                className="p-1 rounded-[14px] border grid grid-cols-2 gap-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => handlePersonaSelect('boys')}
                  className={`min-h-[44px] px-3 rounded-[8px] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    !isGirls ? '' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: !isGirls ? 'var(--accent)' : 'transparent',
                    color: !isGirls ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <span>نسخة الشباب</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePersonaSelect('girls')}
                  className={`min-h-[44px] px-3 rounded-[8px] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    isGirls ? '' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: isGirls ? 'var(--accent)' : 'transparent',
                    color: isGirls ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <span>نسخة البنات</span>
                </button>
              </div>
            </div>

            {/* 2. Light / Dark Mode Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  نمط العرض والإضاءة
                </span>
              </div>
              <div 
                className="p-1 rounded-[14px] border grid grid-cols-2 gap-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleModeSelect('light')}
                  className={`min-h-[44px] px-3 rounded-[8px] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    !isDark ? '' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: !isDark ? 'var(--accent)' : 'transparent',
                    color: !isDark ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>الوضع النهاري</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeSelect('dark')}
                  className={`min-h-[44px] px-3 rounded-[8px] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    isDark ? '' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: isDark ? 'var(--accent)' : 'transparent',
                    color: isDark ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>الوضع الليلي</span>
                </button>
              </div>
            </div>

            {/* 3. Sound Effects Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  المؤثرات الصوتية
                </span>
              </div>
              <div 
                className="p-1 rounded-[14px] border grid grid-cols-2 gap-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleSoundSelect(false)}
                  className={`min-h-[44px] px-3 rounded-[8px] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    !isMuted ? '' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: !isMuted ? 'var(--accent)' : 'transparent',
                    color: !isMuted ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>مفعّلة</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSoundSelect(true)}
                  className={`min-h-[44px] px-3 rounded-[8px] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    isMuted ? '' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: isMuted ? 'var(--accent)' : 'transparent',
                    color: isMuted ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>مكتومة</span>
                </button>
              </div>
            </div>
          </div>

          {/* Developer Credits Capsule */}
          {onOpenDevCredits && (
            <DeveloperCreditsPill
              variant="drawer"
              isGirls={isGirls}
              onClick={() => {
                onClose();
                setTimeout(onOpenDevCredits, 150);
              }}
            />
          )}

          {/* Academic Info Badge */}
          <div 
            className="p-2.5 rounded-xl border text-center space-y-0.5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <p className="text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>
              جامعة بني سويف • كلية التربية
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              الفرقة الثانية • قسم الرياضيات والذكاء الاصطناعي
            </p>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="p-3 border-t text-center text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          منصة المنهج الذكية v1.2.9 • 2026
        </div>
      </div>
    </div>
  );
}
export default MobileNavDrawer;
