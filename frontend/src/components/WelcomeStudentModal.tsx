'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, User, GraduationCap, ArrowRight } from 'lucide-react';
import { getStudentProfileLocal, saveStudentProfileLocal, StudentProfile } from '@/lib/studentProfile';
import { triggerConfetti } from '@/lib/effects/confetti';
import { playSound } from '@/lib/audio/soundEngine';

interface WelcomeStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (profile: StudentProfile) => void;
  isInitialOnboarding?: boolean;
}

export function WelcomeStudentModal({
  isOpen,
  onClose,
  onSaved,
  isInitialOnboarding = true,
}: WelcomeStudentModalProps) {
  const [name, setName] = useState('');
  const [persona, setPersona] = useState<'boys' | 'girls'>('boys');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Initialize form state only when the modal opens (not when parent re-renders inline callbacks)
  useEffect(() => {
    if (!isOpen) return;

    const profile = getStudentProfileLocal();
    setName(profile.name || '');
    setPersona(profile.persona || 'boys');
    setError(null);

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 150);

    return () => clearTimeout(timer);
  }, [isOpen]);

  const handleSkip = () => {
    // Save as guest and proceed
    const defaultName = persona === 'girls' ? 'عاشقة الرياضيات' : 'عاشق الرياضيات';
    const saved = saveStudentProfileLocal(defaultName, persona);
    if (onSaved) onSaved(saved);
    onCloseRef.current();
  };

  const handleDismiss = () => {
    if (isInitialOnboarding) {
      handleSkip();
    } else {
      onCloseRef.current();
    }
  };

  const handleDismissRef = useRef(handleDismiss);
  handleDismissRef.current = handleDismiss;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismissRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = name.trim();

    if (!cleanName) {
      setError('من فضلك اكتب اسمك أو اسم الشهرة يا بطل');
      inputRef.current?.focus();
      return;
    }

    if (cleanName.length < 2) {
      setError('الاسم يجب أن يحتوي على حرفين على الأقل');
      inputRef.current?.focus();
      return;
    }

    const saved = saveStudentProfileLocal(cleanName, persona);
    try {
      playSound('level_up');
      triggerConfetti();
    } catch {}

    if (onSaved) onSaved(saved);
    onCloseRef.current();
  };

  const isGirls = persona === 'girls';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-student-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 md:bg-black/70 md:backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleDismiss();
        }
      }}
    >
      <div
        className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border shadow-2xl transition-all duration-200"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Always allow dismissing cleanly (saves guest profile on initial onboarding) */}
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-4 left-4 w-9 h-9 rounded-lg flex items-center justify-center transition-colors hover:opacity-80 cursor-pointer z-10"
          style={{
            backgroundColor: 'var(--bg-inset)',
            color: 'var(--text-muted)',
          }}
          title={isInitialOnboarding ? 'الدخول كزائر' : 'إغلاق'}
          aria-label={isInitialOnboarding ? 'الدخول كزائر' : 'إغلاق'}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Content */}
        <div className="p-6 text-center space-y-5">
          {/* Calm Academic Header Icon */}
          <div
            className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-inset)',
              color: 'var(--text-primary)',
            }}
          >
            <GraduationCap className="w-6 h-6" />
          </div>

          {/* Title & Subtitle */}
          <div className="space-y-1.5">
            <h2
              id="welcome-student-title"
              className="text-lg sm:text-xl font-extrabold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {isInitialOnboarding ? 'أهلاً بك في منصة المنهج' : 'تعديل الملف الشخصي'}
            </h2>
            <label
              htmlFor="student-name-input"
              className="block text-xs sm:text-sm font-normal leading-relaxed cursor-text"
              style={{ color: 'var(--text-secondary)' }}
            >
              {isInitialOnboarding
                ? 'اكتب اسمك عشان نحفظ تقدمك ومراجعاتك على جهازك.'
                : 'حدّث اسمك والثيم المناسب ليك في أي وقت.'}
            </label>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 text-right">
            {/* Name Input Field */}
            <div>
              <label htmlFor="student-name-input" className="block text-xs font-bold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                الاسم
              </label>
              <div className="relative">
                <input
                  ref={inputRef}
                  id="student-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="مثلاً: أحمد محمود أو مريم"
                  maxLength={40}
                  className="w-full px-4 min-h-[44px] rounded-xl border text-sm font-medium transition-colors outline-none focus:border-[var(--accent)]"
                  style={{
                    backgroundColor: 'var(--bg-inset)',
                    borderColor: error ? 'var(--status-urgent)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40 pointer-events-none" />
              </div>
              {error && (
                <p className="text-xs font-semibold mt-1.5" style={{ color: 'var(--status-urgent)' }}>
                  {error}
                </p>
              )}
            </div>

            {/* Persona Selector (طالب / طالبة) */}
            <div>
              <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                أسلوب المنصة والثيم
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={persona === 'boys'}
                  onClick={() => setPersona('boys')}
                  className="min-h-[44px] px-3 rounded-xl border text-xs font-bold transition-colors flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: persona === 'boys' ? 'var(--accent-soft)' : 'var(--bg-inset)',
                    borderColor: persona === 'boys' ? 'var(--accent)' : 'var(--border-subtle)',
                    color: persona === 'boys' ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <span>طالب (شباب)</span>
                </button>

                <button
                  type="button"
                  aria-pressed={persona === 'girls'}
                  onClick={() => setPersona('girls')}
                  className="min-h-[44px] px-3 rounded-xl border text-xs font-bold transition-colors flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: persona === 'girls' ? 'var(--accent-soft)' : 'var(--bg-inset)',
                    borderColor: persona === 'girls' ? 'var(--accent)' : 'var(--border-subtle)',
                    color: persona === 'girls' ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <span>طالبة (بنات)</span>
                </button>
              </div>
            </div>

            {/* Primary Submit Button */}
            <button
              type="submit"
              className="w-full min-h-[46px] px-4 rounded-xl font-extrabold text-sm transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <span>{isInitialOnboarding ? 'ابدأ المذاكرة' : 'حفظ التعديلات'}</span>
              <ArrowRight className="w-4 h-4 rotate-180" />
            </button>

            {/* Skip Option for Initial Onboarding */}
            {isInitialOnboarding && (
              <div className="text-center pt-0.5">
                <button
                  type="button"
                  onClick={handleSkip}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  الدخول كزائر
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

export default WelcomeStudentModal;
