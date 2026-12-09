'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import { StudentGamificationPill } from '@/components/gamification/StudentGamificationPill';
import NotificationBell from '@/components/NotificationBell';
import content from '@/data/content.json';
import { Search, GraduationCap, Lock, Menu } from 'lucide-react';
import DeveloperCreditsPill from '@/components/DeveloperCreditsPill';
import {
  getStudentProfileLocal,
  shouldPromptOnboarding,
  PROFILE_UPDATED_EVENT,
} from '@/lib/studentProfile';
import FinalsHomeBanner from '@/components/finals/FinalsHomeBanner';
import { useSmartHeaderVisibility } from '@/lib/useSmartHeaderVisibility';
import {
  CANONICAL_COURSES,
  SUBJECT_THEME_STYLES,
  mergeSubjects,
  type SubjectStyleConfig,
} from '@/lib/subjectMeta';
import { usePortalCatalog } from '@/hooks/usePortalCatalog';
import SubjectsCatalogSection from '@/components/portal/SubjectsCatalogSection';
import ActiveSubjectLecturesSection from '@/components/portal/ActiveSubjectLecturesSection';
import FullBooksSection from '@/components/books/FullBooksSection';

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
    selectedDoctor,
    setSelectedDoctor,
    subjectLectures,
    isLoadingLectures,
    isLoadingSubjects,
    searchQuery,
    setSearchQuery,
    cohortMomentum,
    handleSemesterChange,
    filteredSubjects,
    activeSubject,
    displayedLectures,
  } = usePortalCatalog();

  const handleSelectSubject = useCallback((id: number) => {
    setActiveSubjectId(id);
    window.setTimeout(() => {
      const el = document.getElementById('active-subject-lectures');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (window.innerWidth < 768 || rect.top > window.innerHeight * 0.65 || rect.top < 0) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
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
  const [, setTimeGreeting] = useState<{ icon: string; title: string; subtitle: string } | null>(null);
  const isHeaderVisible = useSmartHeaderVisibility({ threshold: 12, topBoundary: 25 });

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
      {/* Top Academic Header (Auto-hides on scroll-down, reveals on scroll-up) */}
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
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shrink-0"
            >
              {isGirls ? (
                <span className="text-lg sm:text-xl">🎀</span>
              ) : (
                <GraduationCap className="w-5 h-5" />
              )}
            </div>
            <div className="shrink-0">
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-sm sm:text-base tracking-tight whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                  {isGirls ? 'منصة المنهج 🎀' : 'منصة المنهج'}
                </h1>
              </div>
              <p className="text-xs font-medium leading-snug whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                <span className="sm:hidden">تربية بني سويف · رياضيات</span>
                <span className="hidden sm:inline">
                  كلية التربية · الفرقة الثانية · رياضيات
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setIsMistakeNotebookOpen(true)}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap shrink-0"
              title="كراسة الأخطاء الذكية وتكرار لايتنر"
            >
              <span>🧠</span>
              <span className="hidden xl:inline">كراسة الأخطاء</span>
            </button>
            <button
              onClick={() => setIsMicroSessionOpen(true)}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="hidden xl:inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap shrink-0"
              title="جلسة الـ 5 دقائق السريعة"
            >
              <span>⏱️ 5 دقائق</span>
            </button>
            <button
              onClick={() => setIsWrapUpOpen(true)}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="hidden xl:inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl border text-xs font-bold transition-colors hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap shrink-0"
              title="أنهيت مذاكرتي لليوم"
            >
              <span>☕ استريح</span>
            </button>
            <StudentGamificationPill isGirls={isGirls} isDark={isDark} />
            <NotificationBell isGirls={isGirls} isDark={isDark} />
            {studentName && (
              <button
                type="button"
                onClick={() => setIsWelcomeModalOpen(true)}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-xl border text-xs font-extrabold transition-colors hover:border-[var(--border-strong)] cursor-pointer select-none"
                style={{
                  backgroundColor: 'var(--bg-inset)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent)',
                }}
                title="تعديل اسمك وهويتك في المنصة"
              >
                <span>{isGirls ? '👩‍🎓' : '👨‍🎓'}</span>
                <span className="truncate max-w-[100px]">{studentName}</span>
              </button>
            )}
            <div className="hidden md:inline-flex">
              <ThemeToggle />
            </div>
            <button
              onClick={() => setIsMobileNavOpen(true)}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
              }}
              className="xl:hidden w-9 h-9 rounded-xl border flex items-center justify-center transition-colors hover:border-[var(--border-strong)] cursor-pointer shrink-0"
              title="القائمة وأدوات المذاكرة"
              aria-label="القائمة وأدوات المذاكرة"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Showcase Section */}
      <section
        style={{ borderColor: 'var(--border-subtle)' }}
        className="relative overflow-hidden pt-5 pb-6 sm:pt-8 sm:pb-9 px-3.5 sm:px-6 border-b"
      >
        <div className="max-w-3xl mx-auto text-center relative z-10 space-y-3">
          <h2
            className="fluid-h1 font-extrabold tracking-tight leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            {isGirls ? content.personas.girls.heroTitle : content.personas.boys.heroTitle}
          </h2>

          <p
            className="fluid-body max-w-2xl mx-auto leading-relaxed text-xs sm:text-sm font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            {isGirls ? content.personas.girls.heroSubtitle : content.personas.boys.heroSubtitle}
          </p>

          <div className="max-w-md mx-auto relative pt-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isGirls ? content.personas.girls.searchPlaceholder : content.personas.boys.searchPlaceholder}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              className="w-full pr-10 pl-4 min-h-[44px] rounded-xl border text-xs sm:text-sm focus:outline-none transition-colors"
            />
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 mt-0.5 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <a
              href="#full-books-section"
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl border text-xs sm:text-sm font-extrabold transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <span>📚</span>
              <span>الكتب الكاملة PDF (١٢ كتاب)</span>
            </a>
            <Link
              href="/books"
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl border text-xs sm:text-sm font-bold transition-colors hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span>🔗</span>
              <span>صفحة الكتب المستقلة</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Layout — Calm, uncluttered: Finals CTA + Subjects + Active Subject */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6" suppressHydrationWarning>
        <FinalsHomeBanner />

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

        {activeSubject && (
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
        )}

        <FullBooksSection variant="home" />
      </main>

      {/* Academic Footer with subtle Admin Link */}
      <footer
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
        className="mt-16 border-t py-8 px-4 text-center transition-colors"
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs" style={{ color: 'var(--text-muted)' }}>
          <div>
            <p className="font-semibold" style={{ color: 'var(--text-secondary)' }}>{content.footer.copyright}</p>
            <p className="mt-0.5">{content.footer.description}</p>
          </div>

          <div className="flex items-center justify-center my-2 sm:my-0">
            <DeveloperCreditsPill
              isGirls={isGirls}
              onClick={() => setIsDevCreditsOpen(true)}
            />
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-colors opacity-75 hover:opacity-100 hover:border-[var(--border-strong)]"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <Lock className="w-3 h-3" />
              <span>{content.footer.adminPortalLink}</span>
            </Link>
          </div>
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
