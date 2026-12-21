'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, GraduationCap, Menu } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import NotificationBell from '@/components/NotificationBell';
import ActiveSubjectLecturesSection from '@/components/portal/ActiveSubjectLecturesSection';
import { usePortalCatalog } from '@/hooks/usePortalCatalog';
import { useSmartHeaderVisibility } from '@/lib/useSmartHeaderVisibility';

const MobileNavDrawer = dynamic(() => import('@/components/MobileNavDrawer'), { ssr: false });
const PortalModalsHost = dynamic(() => import('@/components/portal/PortalModalsHost'), { ssr: false });

function readSubjectIdFromUrl(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('id');
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export default function SubjectDetailPage() {
  const [urlSubjectId, setUrlSubjectId] = useState<number | null>(() => readSubjectIdFromUrl());
  const [currentPersona, setCurrentPersona] = useState<'boys' | 'girls'>('boys');
  const [currentMode, setCurrentMode] = useState<'light' | 'dark'>('light');
  const activePillRef = useRef<HTMLButtonElement | null>(null);
  const isHeaderVisible = useSmartHeaderVisibility({ threshold: 12, topBoundary: 25 });

  useEffect(() => {
    const initial = readSubjectIdFromUrl();
    if (initial !== null) setUrlSubjectId(initial);

    const onPopState = () => {
      const next = readSubjectIdFromUrl();
      if (next !== null) setUrlSubjectId(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      const p = (localStorage.getItem('bsu_portal_persona') as 'boys' | 'girls') || 'boys';
      const m =
        (localStorage.getItem('bsu_portal_mode') as 'light' | 'dark') ||
        (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      setCurrentPersona(p);
      setCurrentMode(m);
    } catch {}

    const handleThemeChange = (e: any) => {
      if (e.detail?.persona) setCurrentPersona(e.detail.persona);
      if (e.detail?.mode) setCurrentMode(e.detail.mode);
    };
    window.addEventListener('bsu_theme_changed', handleThemeChange);
    return () => window.removeEventListener('bsu_theme_changed', handleThemeChange);
  }, []);

  const isGirls = currentPersona === 'girls';
  const isDark = currentMode === 'dark';

  const {
    subjects,
    activeSubjectId,
    setActiveSubjectId,
    selectedDoctor,
    setSelectedDoctor,
    subjectLectures,
    isLoadingLectures,
    cohortMomentum,
    activeSubject,
    displayedLectures,
  } = usePortalCatalog(urlSubjectId);

  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isMicroSessionOpen, setIsMicroSessionOpen] = useState(false);
  const [isWrapUpOpen, setIsWrapUpOpen] = useState(false);
  const [isMistakeNotebookOpen, setIsMistakeNotebookOpen] = useState(false);
  const [isHurdlesModalOpen, setIsHurdlesModalOpen] = useState(false);
  const [isExamBuilderOpen, setIsExamBuilderOpen] = useState(false);
  const [isFormulaSheetOpen, setIsFormulaSheetOpen] = useState(false);
  const [isRecoveryPlannerOpen, setIsRecoveryPlannerOpen] = useState(false);
  const [isFocusAmbienceOpen, setIsFocusAmbienceOpen] = useState(false);
  const [isMathScratchpadOpen, setIsMathScratchpadOpen] = useState(false);
  const [isStudentBinderOpen, setIsStudentBinderOpen] = useState(false);

  const term1Subjects = subjects.filter((s) => (s.semester ?? 1) === (activeSubject?.semester ?? 1));

  useEffect(() => {
    if (activePillRef.current) {
      activePillRef.current.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeSubjectId]);

  const handleSwitchSubject = (nextId: number) => {
    setUrlSubjectId(nextId);
    setActiveSubjectId(nextId);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('id', String(nextId));
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    } catch {}
  };

  return (
    <div
      dir="rtl"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      className="min-h-screen flex flex-col transition-colors duration-200"
    >
      {/* Top Navigation Header */}
      <header
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
        }}
        className={`sticky top-0 z-40 border-b md:backdrop-blur-md transition-all duration-300 ease-in-out ${
          isHeaderVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] rounded-xl border text-xs sm:text-sm font-bold transition-colors hover:border-[var(--border-strong)] group shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowRight
                className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform shrink-0"
                style={{ color: 'var(--accent)' }}
              />
              <span className="hidden sm:inline">كل المواد</span>
              <span className="sm:hidden">رجوع</span>
            </Link>

            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline-flex w-8 h-8 rounded-lg border items-center justify-center shrink-0 text-base"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent)',
                }}
              >
                {activeSubject?.icon || <GraduationCap className="w-4 h-4" />}
              </span>
              <h1 className="font-extrabold text-sm sm:text-base truncate" style={{ color: 'var(--text-primary)' }}>
                {activeSubject?.name || 'تفاصيل المادة'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <NotificationBell isGirls={isGirls} isDark={isDark} />
            <div className="hidden md:inline-flex">
              <ThemeToggle />
            </div>
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
              }}
              className="w-9 h-9 rounded-xl border flex items-center justify-center transition-colors hover:border-[var(--border-strong)] cursor-pointer shrink-0"
              title="القائمة وأدوات المذاكرة"
              aria-label="القائمة وأدوات المذاكرة"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 1-Tap Subject Switcher Strip (desktop only — keeps mobile above-the-fold calm) */}
      {term1Subjects.length > 0 && (
        <div
          className="hidden md:block border-b"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto pe-4"
            style={{ scrollbarWidth: 'none' }}
            role="navigation"
            aria-label="تبديل سريع بين المواد"
          >
            {term1Subjects.map((sub) => {
              const isActive = sub.id === activeSubjectId;
              return (
                <button
                  key={sub.id}
                  ref={isActive ? activePillRef : null}
                  type="button"
                  onClick={() => handleSwitchSubject(sub.id)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-inset)',
                    color: isActive ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  <span>{sub.icon || '📘'}</span>
                  <span>{sub.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Subject Lectures & Exam-Night Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-3.5 sm:py-6">
        {activeSubject ? (
          <ActiveSubjectLecturesSection
            activeSubject={activeSubject}
            subjectLectures={subjectLectures}
            displayedLectures={displayedLectures}
            selectedDoctor={selectedDoctor}
            onSelectDoctor={setSelectedDoctor}
            isLoadingLectures={isLoadingLectures}
            cohortMomentum={cohortMomentum}
            isGirls={isGirls}
            isDark={isDark}
            onOpenExamBuilder={() => setIsExamBuilderOpen(true)}
            onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
            onOpenHurdles={() => setIsHurdlesModalOpen(true)}
            onOpenRecoveryPlanner={() => setIsRecoveryPlannerOpen(true)}
            onOpenFocusAmbience={() => setIsFocusAmbienceOpen(true)}
            onOpenMathScratchpad={() => setIsMathScratchpadOpen(true)}
            onOpenStudentBinder={() => setIsStudentBinderOpen(true)}
          />
        ) : (
          <div className="text-center py-20 space-y-3">
            <p className="font-bold text-base" style={{ color: 'var(--text-secondary)' }}>
              لم يتم العثور على المادة المطلوبة
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              العودة لكل المواد
            </Link>
          </div>
        )}
      </main>

      {isMobileNavOpen && (
        <MobileNavDrawer
          isOpen={isMobileNavOpen}
          onClose={() => setIsMobileNavOpen(false)}
          isGirls={isGirls}
          isDark={isDark}
          onOpenMistakeNotebook={() => setIsMistakeNotebookOpen(true)}
          onOpenMicroSession={() => setIsMicroSessionOpen(true)}
          onOpenWrapUp={() => setIsWrapUpOpen(true)}
          onOpenHurdles={() => setIsHurdlesModalOpen(true)}
          onOpenExamBuilder={() => setIsExamBuilderOpen(true)}
          onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
          onOpenRecoveryPlanner={() => setIsRecoveryPlannerOpen(true)}
          onOpenFocusAmbience={() => setIsFocusAmbienceOpen(true)}
          onOpenMathScratchpad={() => setIsMathScratchpadOpen(true)}
          onOpenStudentBinder={() => setIsStudentBinderOpen(true)}
        />
      )}

      <PortalModalsHost
        activeSubject={activeSubject}
        displayedLectures={displayedLectures}
        isDark={isDark}
        isGirls={isGirls}
        isMicroSessionOpen={isMicroSessionOpen}
        setIsMicroSessionOpen={setIsMicroSessionOpen}
        isWrapUpOpen={isWrapUpOpen}
        setIsWrapUpOpen={setIsWrapUpOpen}
        isMistakeNotebookOpen={isMistakeNotebookOpen}
        setIsMistakeNotebookOpen={setIsMistakeNotebookOpen}
        isHurdlesModalOpen={isHurdlesModalOpen}
        setIsHurdlesModalOpen={setIsHurdlesModalOpen}
        isExamBuilderOpen={isExamBuilderOpen}
        setIsExamBuilderOpen={setIsExamBuilderOpen}
        isFormulaSheetOpen={isFormulaSheetOpen}
        setIsFormulaSheetOpen={setIsFormulaSheetOpen}
        isRecoveryPlannerOpen={isRecoveryPlannerOpen}
        setIsRecoveryPlannerOpen={setIsRecoveryPlannerOpen}
        isFocusAmbienceOpen={isFocusAmbienceOpen}
        setIsFocusAmbienceOpen={setIsFocusAmbienceOpen}
        isMathScratchpadOpen={isMathScratchpadOpen}
        setIsMathScratchpadOpen={setIsMathScratchpadOpen}
        isStudentBinderOpen={isStudentBinderOpen}
        setIsStudentBinderOpen={setIsStudentBinderOpen}
      />
    </div>
  );
}
