'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { AcademicSubject } from '@/types/academic';
import { PortalLectureItem } from '@/hooks/usePortalCatalog';

const QuickMicroSessionModal = dynamic(
  () => import('@/modules/gamification/ui/QuickMicroSessionModal').then((m) => m.QuickMicroSessionModal),
  { ssr: false }
);
const EthicalWrapUpModal = dynamic(
  () => import('@/modules/gamification/ui/EthicalWrapUpModal').then((m) => m.EthicalWrapUpModal),
  { ssr: false }
);
const MistakeNotebookModal = dynamic(
  () => import('@/modules/gamification/ui/MistakeNotebookModal').then((m) => m.MistakeNotebookModal),
  { ssr: false }
);
const CohortHurdlesModal = dynamic(() => import('@/components/CohortHurdlesModal'), { ssr: false });
const CustomExamBuilderModal = dynamic(() => import('@/components/CustomExamBuilderModal'), { ssr: false });
const FormulaSheetModal = dynamic(() => import('@/components/FormulaSheetModal'), { ssr: false });
const RecoveryPlannerModal = dynamic(() => import('@/components/RecoveryPlannerModal'), { ssr: false });
const FocusAmbienceModal = dynamic(() => import('@/components/FocusAmbienceModal'), { ssr: false });
const MathScratchpadModal = dynamic(() => import('@/components/MathScratchpadModal'), { ssr: false });
const StudentBinderModal = dynamic(() => import('@/components/StudentBinderModal'), { ssr: false });

interface PortalModalsHostProps {
  activeSubject?: AcademicSubject;
  displayedLectures: PortalLectureItem[];
  subjects?: AcademicSubject[];
  onSelectSubject?: (subjectId: number) => void;
  isDark: boolean;
  isGirls: boolean;
  isMicroSessionOpen: boolean;
  setIsMicroSessionOpen: (v: boolean) => void;
  isWrapUpOpen: boolean;
  setIsWrapUpOpen: (v: boolean) => void;
  isMistakeNotebookOpen: boolean;
  setIsMistakeNotebookOpen: (v: boolean) => void;
  isHurdlesModalOpen: boolean;
  setIsHurdlesModalOpen: (v: boolean) => void;
  isExamBuilderOpen: boolean;
  setIsExamBuilderOpen: (v: boolean) => void;
  isFormulaSheetOpen: boolean;
  setIsFormulaSheetOpen: (v: boolean) => void;
  isRecoveryPlannerOpen: boolean;
  setIsRecoveryPlannerOpen: (v: boolean) => void;
  isFocusAmbienceOpen: boolean;
  setIsFocusAmbienceOpen: (v: boolean) => void;
  isMathScratchpadOpen: boolean;
  setIsMathScratchpadOpen: (v: boolean) => void;
  isStudentBinderOpen: boolean;
  setIsStudentBinderOpen: (v: boolean) => void;
}

export default function PortalModalsHost({
  activeSubject,
  displayedLectures,
  subjects,
  onSelectSubject,
  isDark,
  isGirls,
  isMicroSessionOpen,
  setIsMicroSessionOpen,
  isWrapUpOpen,
  setIsWrapUpOpen,
  isMistakeNotebookOpen,
  setIsMistakeNotebookOpen,
  isHurdlesModalOpen,
  setIsHurdlesModalOpen,
  isExamBuilderOpen,
  setIsExamBuilderOpen,
  isFormulaSheetOpen,
  setIsFormulaSheetOpen,
  isRecoveryPlannerOpen,
  setIsRecoveryPlannerOpen,
  isFocusAmbienceOpen,
  setIsFocusAmbienceOpen,
  isMathScratchpadOpen,
  setIsMathScratchpadOpen,
  isStudentBinderOpen,
  setIsStudentBinderOpen,
}: PortalModalsHostProps) {
  return (
    <>
      {isMicroSessionOpen && (
        <QuickMicroSessionModal
          isOpen={isMicroSessionOpen}
          onClose={() => setIsMicroSessionOpen(false)}
        />
      )}
      {isWrapUpOpen && (
        <EthicalWrapUpModal
          isOpen={isWrapUpOpen}
          onClose={() => setIsWrapUpOpen(false)}
        />
      )}
      {isMistakeNotebookOpen && (
        <MistakeNotebookModal
          isOpen={isMistakeNotebookOpen}
          onClose={() => setIsMistakeNotebookOpen(false)}
        />
      )}
      {isHurdlesModalOpen && (
        <CohortHurdlesModal
          isOpen={isHurdlesModalOpen}
          onClose={() => setIsHurdlesModalOpen(false)}
          isDark={isDark}
        />
      )}
      {isExamBuilderOpen && (
        <CustomExamBuilderModal
          isOpen={isExamBuilderOpen}
          onClose={() => setIsExamBuilderOpen(false)}
          activeSubject={activeSubject}
          subjectLectures={displayedLectures}
          isDark={isDark}
          isGirls={isGirls}
        />
      )}
      {isFormulaSheetOpen && (
        <FormulaSheetModal
          isOpen={isFormulaSheetOpen}
          onClose={() => setIsFormulaSheetOpen(false)}
          activeSubject={activeSubject}
          subjectLectures={displayedLectures}
          subjects={subjects}
          onSelectSubject={onSelectSubject}
          isDark={isDark}
          isGirls={isGirls}
        />
      )}
      {isRecoveryPlannerOpen && (
        <RecoveryPlannerModal
          isOpen={isRecoveryPlannerOpen}
          onClose={() => setIsRecoveryPlannerOpen(false)}
          activeSubject={activeSubject}
          subjectLectures={displayedLectures}
          isDark={isDark}
          isGirls={isGirls}
        />
      )}
      {isFocusAmbienceOpen && (
        <FocusAmbienceModal
          isOpen={isFocusAmbienceOpen}
          onClose={() => setIsFocusAmbienceOpen(false)}
          isDark={isDark}
          isGirls={isGirls}
        />
      )}
      {isMathScratchpadOpen && (
        <MathScratchpadModal
          isOpen={isMathScratchpadOpen}
          onClose={() => setIsMathScratchpadOpen(false)}
          isDark={isDark}
        />
      )}
      {isStudentBinderOpen && (
        <StudentBinderModal
          isOpen={isStudentBinderOpen}
          onClose={() => setIsStudentBinderOpen(false)}
          isDark={isDark}
          isGirls={isGirls}
        />
      )}
    </>
  );
}
