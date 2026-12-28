'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import NotificationBell from '@/components/NotificationBell';
import content from '@/data/content.json';
import { Search, GraduationCap, Lock, Menu, BookOpen } from 'lucide-react';
import DeveloperCreditsPill from '@/components/DeveloperCreditsPill';
import {
  getStudentProfileLocal,
  shouldPromptOnboarding,
  PROFILE_UPDATED_EVENT,
} from '@/lib/studentProfile';
import FinalsHomeBanner from '@/components/finals/FinalsHomeBanner';
import { SmartResumeCard } from '@/modules/gamification/ui/SmartResumeCard';
import { useGamificationStore } from '@/modules/gamification/store/useGamificationStore';
import { useSmartHeaderVisibility } from '@/lib/useSmartHeaderVisibility';
import {
  CANONICAL_COURSES,
  SUBJECT_THEME_STYLES,
  mergeSubjects,
  type SubjectStyleConfig,
} from '@/lib/subjectMeta';
import { usePortalCatalog } from '@/hooks/usePortalCatalog';
import SubjectsCatalogSection from '@/components/portal/SubjectsCatalogSection';

const MobileNavDrawer = dynamic(() => import('@/components/MobileNavDrawer'), { ssr: false });
const DeveloperCreditsModal = dynamic(() => import('@/components/DeveloperCreditsModal'), { ssr: false });
const WelcomeStudentModal = dynamic(() => import('@/components/WelcomeStudentModal'), { ssr: false });
const PortalModalsHost = dynamic(() => import('@/components/portal/PortalModalsHost'), { ssr: false });

export { CANONICAL_COURSES, SUBJECT_THEME_STYLES, mergeSubjects, type SubjectStyleConfig };

export default function Home() {
  const [currentPersona, setCurrentPersona] = useState<'boys' | 'girls'>('boys');
  const [currentMode, setCurrentMode] = useState<'light' | 'dark'>('light');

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
    selectedSemester,
    activeSubjectId,
    setActiveSubjectId,
    searchQuery,
    setSearchQuery,
    isLoadingSubjects,
    handleSemesterChange,
    filteredSubjects,
    activeSubject,
    displayedLectures,
  } = usePortalCatalog();

  const handleSelectSubject = useCallback((id: number) => {
    setActiveSubjectId(id);
  }, [setActiveSubjectId]);

  const [isMicroSessionOpen, setIsMicroSessionOpen] = useState(false);
  const [isWrapUpOpen, setIsWrapUpOpen] = useState(false);
  const [isMistakeNotebookOpen, setIsMistakeNotebookOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isDevCreditsOpen, setIsDevCreditsOpen] = useState(false);
  const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState(false);
  const [isHurdlesModalOpen, setIsHurdlesModalOpen] = useState(false);
  const [isExamBuilderOpen, setIsExamBuilderOpen] = useState(false);
  const [isFormulaSheetOpen, setIsFormulaSheetOpen] = useState(false);
  const [isRecoveryPlannerOpen, setIsRecoveryPlannerOpen] = useState(false);
  const [isFocusAmbienceOpen, setIsFocusAmbienceOpen] = useState(false);
  const [isMathScratchpadOpen, setIsMathScratchpadOpen] = useState(false);
  const [isStudentBinderOpen, setIsStudentBinderOpen] = useState(false);
  const [studentName, setStudentName] = useState<string>('');
  const [hydrated, setHydrated] = useState(false);
  const [, setTimeGreeting] = useState<{ icon: string; title: string; subtitle: string } | null>(null);
  const isHeaderVisible = useSmartHeaderVisibility({ threshold: 12, topBoundary: 25 });
  const level = useGamificationStore((s) => s.level);
  const totalXp = useGamificationStore((s) => s.totalXp);
  const currentStreak = useGamificationStore((s) => s.currentStreak);

  useEffect(() => {
    setHydrated(true);
  }, []);

  // Load student profile & prompt onboarding if first visit
  useEffect(() => {
    const profile = getStudentProfileLocal();
    if (profile.name) {
      setStudentName(profile.name);
    }
    if (shouldPromptOnboarding()) {
      const timer = setTimeout(() => {
        setIsWelcomeModalOpen(true);
      }, 700);
      return () => clearTimeout(timer);
    }
  }, []);

  // Sync profile changes across components
  useEffect(() => {
    const handleProfileUpdate = (e: any) => {
      if (e.detail?.name !== undefined) {
        setStudentName(e.detail.name);
      }
      if (e.detail?.persona) {
        setCurrentPersona(e.detail.persona);
      }
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
  }, []);

  // Dynamic time-of-day greeting
  useEffect(() => {
    const hour = new Date().getHours();
    const namePrefix = studentName ? ` يا ${studentName}` : '';

    if (hour >= 5 && hour < 12) {
      setTimeGreeting({
        icon: '☕',
        title: isGirls ? `صباح الفل${namePrefix} ✨` : `صباح النشاط${namePrefix} 🎯`,
        subtitle: isGirls
          ? 'فنجان نسكافيهك الرايق ومحاضرة د/ سيد.. يومك لطيف وسالك بإذن الله 🌸'
          : 'فنجان قهوتك ومحاضرة د/ سيد.. يومك سالك وموفق بإذن الله 🚀',
      });
    } else if (hour >= 12 && hour < 17) {
      setTimeGreeting({
        icon: '⏱️',
        title: isGirls ? `شدي حيلك${namePrefix} 🌸` : `وقت الإنجاز${namePrefix} 💪`,
        subtitle: isGirls
          ? 'لميلك مسألتين في السريع واليوم هيعدي زي الفل ✨'
          : 'لملك مسألتين في السريع قبل ما اليوم يهرب، الزتونة معاك 🎯',
      });
    } else {
      setTimeGreeting({
        icon: '🌙',
        title: isGirls ? `سهرة مذاكرة رايقة${namePrefix} 🎀` : `سهرة الدحيحة${namePrefix} 🚀`,
        subtitle: isGirls
          ? 'سهرانة مع المعادلات والنظريات؟ متقلقيش، الزتونة هنا هتلملك الدنيا ✨'
          : 'سهران مع فيرما والمعادلات؟ متقلقش، الزتونة هنا هتلملك الحوار 💡',
      });
    }
  }, [isGirls, studentName]);

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
      className="min-h-screen flex flex-col transition-colors duration-200"
    >
      {/* Top Academic Header — Clean & Uncluttered (max 3 action items; secondary tools live in ☰) */}
      <header
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
        }}
        className={`sticky top-0 z-40 border-b md:backdrop-blur-md transition-all duration-300 ease-in-out ${
          isHeaderVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-12 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div
              style={{
                backgroundColor: 'var(--bg-inset)',
                color: 'var(--text-primary)',
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-[8px] flex items-center justify-center shrink-0"
            >
              <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="shrink-0">
              <h1 className="font-extrabold text-[13.5px] sm:text-base tracking-tight leading-tight whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                منصة المنهج
              </h1>
              <p className="text-[11px] sm:text-xs font-medium leading-tight whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                <span className="sm:hidden">تربية بني سويف · رياضيات</span>
                <span className="hidden sm:inline">
                  كلية التربية · الفرقة الثانية · رياضيات
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <NotificationBell isGirls={isGirls} isDark={isDark} />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              style={{
                backgroundColor: 'var(--bg-inset)',
                color: 'var(--text-primary)',
              }}
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-[8px] flex items-center justify-center transition-colors hover:opacity-85 cursor-pointer shrink-0"
              title="القائمة وأدوات المذاكرة"
              aria-label="القائمة وأدوات المذاكرة"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Focused Content Hero — Compact on mobile so Finals + Subjects appear above the fold */}
      <section
        style={{ borderColor: 'var(--border-subtle)' }}
        className="border-b"
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 sm:py-5 flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-3.5">
          <div className="text-right space-y-0.5 sm:space-y-1 min-w-0">
            <h2
              className="font-display text-[18px] sm:text-[30px] font-bold tracking-tight leading-[1.25]"
              style={{ color: 'var(--text-primary)' }}
            >
              {subjects.filter((s) => (s.semester ?? 1) === 1).length} مادة — محاضرات وملخصات وامتحانات
            </h2>
            <p
              className="text-[11.5px] sm:text-[13px] font-medium font-num flex flex-wrap items-center gap-x-2 gap-y-0.5"
              style={{ color: 'var(--text-muted)' }}
              suppressHydrationWarning
            >
              <span>
                {hydrated
                  ? `مستواك ${level} · ${totalXp} نقطة · ${currentStreak} يوم متواصل`
                  : 'مستواك 1 · 0 نقطة · 0 يوم متواصل'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3.5 w-full md:w-auto shrink-0">
            <div className="relative flex-1 sm:flex-none sm:w-64 lg:w-72">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isGirls ? content.personas.girls.searchPlaceholder : content.personas.boys.searchPlaceholder}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full pr-8 sm:pr-9 pl-3 min-h-[36px] sm:min-h-[40px] rounded-[8px] border text-[12.5px] sm:text-[13px] focus:outline-none focus:border-[var(--border-strong)] transition-colors"
              />
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
            </div>

            <Link
              href="/books"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-0 min-h-[36px] sm:min-h-0 rounded-[8px] sm:rounded-none border sm:border-0 text-[12px] sm:text-[13px] font-semibold transition-colors hover:text-[var(--accent)] shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="sm:hidden">الكتب PDF</span>
              <span className="hidden sm:inline underline underline-offset-4 decoration-[var(--border-strong)]">
                كتب الدكاترة PDF
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Layout — Bento Mission + Resume Row -> Editorial Subjects Index */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-6 space-y-4 sm:space-y-6" suppressHydrationWarning>
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-3 sm:gap-4 items-stretch [&>*:only-child]:lg:col-span-2">
          <FinalsHomeBanner studentName={hydrated ? studentName : ''} />
          <SmartResumeCard />
        </div>

        <SubjectsCatalogSection
          subjects={subjects}
          filteredSubjects={filteredSubjects}
          selectedSemester={selectedSemester}
          onSemesterChange={handleSemesterChange}
          activeSubjectId={activeSubjectId}
          onSelectSubject={handleSelectSubject}
          isLoadingSubjects={isLoadingSubjects}
          searchQuery={searchQuery}
          isGirls={isGirls}
          isDark={isDark}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-canvas)',
        }}
        className="mt-12 border-t py-6 px-4 transition-colors"
      >
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
          <DeveloperCreditsPill
            isGirls={isGirls}
            onClick={() => setIsDevCreditsOpen(true)}
          />

          <Link
            href="/admin"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-2 transition-colors opacity-80 hover:opacity-100"
            style={{ color: 'var(--text-muted)' }}
          >
            <Lock className="w-3 h-3" />
            <span>{content.footer.adminPortalLink}</span>
          </Link>
        </div>
      </footer>

      {isMobileNavOpen && (
        <MobileNavDrawer
          isOpen={isMobileNavOpen}
          onClose={() => setIsMobileNavOpen(false)}
          isGirls={isGirls}
          isDark={isDark}
          onOpenMistakeNotebook={() => setIsMistakeNotebookOpen(true)}
          onOpenMicroSession={() => setIsMicroSessionOpen(true)}
          onOpenWrapUp={() => setIsWrapUpOpen(true)}
          onOpenDevCredits={() => setIsDevCreditsOpen(true)}
          onOpenEditProfile={() => setIsWelcomeModalOpen(true)}
          onOpenHurdles={() => setIsHurdlesModalOpen(true)}
          onOpenExamBuilder={() => setIsExamBuilderOpen(true)}
          onOpenFormulaSheet={() => setIsFormulaSheetOpen(true)}
          onOpenRecoveryPlanner={() => setIsRecoveryPlannerOpen(true)}
          onOpenFocusAmbience={() => setIsFocusAmbienceOpen(true)}
          onOpenMathScratchpad={() => setIsMathScratchpadOpen(true)}
          onOpenStudentBinder={() => setIsStudentBinderOpen(true)}
        />
      )}

      {isDevCreditsOpen && (
        <DeveloperCreditsModal
          isOpen={isDevCreditsOpen}
          onClose={() => setIsDevCreditsOpen(false)}
          isGirls={isGirls}
        />
      )}

      {isWelcomeModalOpen && (
        <WelcomeStudentModal
          isOpen={isWelcomeModalOpen}
          onClose={() => setIsWelcomeModalOpen(false)}
          isInitialOnboarding={!studentName}
        />
      )}

      <PortalModalsHost
        activeSubject={activeSubject}
        displayedLectures={displayedLectures}
        subjects={subjects}
        onSelectSubject={handleSelectSubject}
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
