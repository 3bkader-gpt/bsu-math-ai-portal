'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, Menu } from 'lucide-react';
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
  const [urlSubjectId, setUrlSubjectId] = useState<number | null | undefined>(null);
  const [currentPersona, setCurrentPersona] = useState<'boys' | 'girls'>('boys');
  const [currentMode, setCurrentMode] = useState<'light' | 'dark'>('light');
  const isHeaderVisible = useSmartHeaderVisibility({ threshold: 12, topBoundary: 25 });

  useEffect(() => {
    const initial = readSubjectIdFromUrl();
    setUrlSubjectId(initial ?? undefined);

    const onPopState = () => {
      const next = readSubjectIdFromUrl();
      setUrlSubjectId(next ?? undefined);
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
    lecturesFailed,
    isLoadingSubjects,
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

  const handleSwitchSubject = (nextId: number) => {
    setUrlSubjectId(nextId);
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
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
        }}
        className={`sticky top-0 z-40 border-b transition-all duration-300 ease-in-out ${
          isHeaderVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 h-[64px] sm:h-[76px] flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link href="/" className="inline-flex items-center gap-2 min-h-[44px] font-bold text-[15px] text-[var(--accent)]">
              <ArrowRight size={19} /> كل المواد
            </Link>
            {term1Subjects.length > 0 && (
              <select aria-label="تبديل المادة" value={activeSubjectId ?? ''}
                onChange={event => handleSwitchSubject(Number(event.target.value))}
                className="hidden md:block max-w-[340px] min-h-[44px] border-s border-[var(--border-subtle)] ps-4 ms-3 bg-[var(--bg-canvas)] text-[15px] font-semibold">
                {term1Subjects.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 [&>div>button]:!bg-transparent [&>div>button]:min-h-[44px] [&>div>button]:min-w-[44px]">
            <NotificationBell isGirls={isGirls} isDark={isDark} />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
              }}
              className="min-w-[44px] min-h-[44px] !bg-transparent flex items-center justify-center transition-colors hover:border-[var(--border-strong)] cursor-pointer shrink-0"
              title="القائمة وأدوات المذاكرة"
              aria-label="القائمة وأدوات المذاكرة"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Subject Lectures & Exam-Night Content */}
      <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-8 py-5 sm:py-9">
        {urlSubjectId === null || (!activeSubject && isLoadingSubjects) ? (
          <p role="status" className="text-center py-12">جاري تحميل المحاضرات…</p>
        ) : activeSubject ? (
          <ActiveSubjectLecturesSection
            key={activeSubject.id}
            activeSubject={activeSubject}
            lecturesFailed={lecturesFailed}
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
