import { describe, it, expect } from 'vitest';
import { parseQuizMarkdown, resolveQuizDisplaySlots } from '@/lib/lecture-utils';
import { isExamNightLecture } from '@/lib/subjectMeta';

const KM_LEC_124_SAMPLE = `
## Question 1
تستند المعرفة .......... إلى الأسلوب العلمي في التفكير وتثبت صحتها من خلال التجربة والبرهان.
- [x] العلمية
- [ ] الضمنية
- [ ] الفلسفية النظرية
- [ ] الموروثة
**Hint:** راجع خصائص المعرفة التي ظهرت في أوروبا — الكتاب ص 7، الكشكول ص 4 و20.
**Steps:**
- ظهرت المعرفة العلمية في أوروبا وتختلف عن الفلسفة النظرية لأنها تخضع دائماً للتجربة والبرهان.

## Question 2
أكدت نظرية .......... ضمن المدرسة الكلاسيكية على تحديد وظائف المدير، ويُعد هنري فايول أبرز روادها.
- [ ] الإدارة العلمية
- [x] التقسيمات الإدارية
- [ ] البيروقراطية
- [ ] العلاقات الإنسانية
**Hint:** راجع رواد المدرسة الكلاسيكية الثلاثة وما اختص به كل رائد — الكتاب ص 7، الكشكول ص 4.
**Steps:**
- الكتاب ص 7 والكشكول ص 4: التقسيمات الإدارية لهنري فايول الذي حدد وظائف المدير، بينما الإدارة العلمية لفريدريك تايلور، والبيروقراطية لماكس ويبر.
`;

describe('Knowledge Management exam quiz hint vs worked steps separation', () => {
  it('classifies all 6 KM exam titles as minimal exam-night lectures', () => {
    const kmExamTitles = [
      'ليلة الامتحان (٦): امتحان إدارة المعرفة 2026 — النموذج الأول (من الكتاب + كشكول المحاضرات)',
      'ليلة الامتحان (٧): امتحان إدارة المعرفة 2026 — النموذج الثاني: الأفخاخ والنماذج والتطبيقات',
      'ليلة الامتحان (٨): امتحان إدارة المعرفة 2026 — النموذج الثالث: أسئلة ما بين السطور + صح وغلط',
      'ليلة الامتحان (٩): امتحان الميد — إدارة المعرفة 2026',
      'امتحان سابق (2024–2025) — إدارة المعرفة (د. عزام عبد النبي)',
      'تدريب إضافي (من بين سطور الكتاب — 35 سؤال)',
    ];
    for (const title of kmExamTitles) {
      expect(isExamNightLecture(title)).toBe(true);
    }
    expect(isExamNightLecture('مدخل إلى إدارة المعرفة ورأس المال الفكري')).toBe(false);
  });

  it('parses hint and steps independently without swapping or conflating fields', () => {
    const parsed = parseQuizMarkdown(KM_LEC_124_SAMPLE);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].hint).toBe('راجع خصائص المعرفة التي ظهرت في أوروبا — الكتاب ص 7، الكشكول ص 4 و20.');
    expect(parsed[0].steps).toEqual([
      'ظهرت المعرفة العلمية في أوروبا وتختلف عن الفلسفة النظرية لأنها تخضع دائماً للتجربة والبرهان.',
    ]);
  });

  it('minimal exam: offers optional pre-answer hint while hiding worked steps; reveals steps & reference separately after answering or in review reveal-all; hides again on retry', () => {
    const [q] = parseQuizMarkdown(KM_LEC_124_SAMPLE);

    // 1. Before answering: hint toggle available, steps completely hidden
    const beforeAnswer = resolveQuizDisplaySlots({
      question: q,
      isMinimalExam: true,
      isAnswered: false,
      showAsRevealed: false,
    });
    expect(beforeAnswer.showMinimalHintToggle).toBe(true);
    expect(beforeAnswer.showRegularHintToggle).toBe(false);
    expect(beforeAnswer.showPreAnswerWorkedSteps).toBe(false);
    expect(beforeAnswer.revealedSteps).toEqual([]);
    expect(beforeAnswer.revealedReference).toBeNull();

    // 2. After answering: worked steps rendered as explanation, hint rendered separately as reference
    const afterAnswer = resolveQuizDisplaySlots({
      question: q,
      isMinimalExam: true,
      isAnswered: true,
      showAsRevealed: true,
    });
    expect(afterAnswer.showMinimalHintToggle).toBe(false);
    expect(afterAnswer.revealedSteps).toEqual(q.steps);
    expect(afterAnswer.revealedReference).toBe(q.hint);
    expect(afterAnswer.useLegacyHintAsExplanation).toBe(false);
    expect(afterAnswer.showDefaultCorrectOptionFallback).toBe(false);

    // 3. Explicit Review Mode with Reveal All (unanswered): shows both steps & reference in their distinct slots
    const reviewReveal = resolveQuizDisplaySlots({
      question: q,
      isMinimalExam: true,
      isAnswered: false,
      showAsRevealed: true,
    });
    expect(reviewReveal.showMinimalHintToggle).toBe(false);
    expect(reviewReveal.revealedSteps).toEqual(q.steps);
    expect(reviewReveal.revealedReference).toBe(q.hint);

    // 4. Retry (or navigating to next unanswered question): hides worked steps again
    const afterRetry = resolveQuizDisplaySlots({
      question: q,
      isMinimalExam: true,
      isAnswered: false,
      showAsRevealed: false,
    });
    expect(afterRetry.revealedSteps).toEqual([]);
    expect(afterRetry.revealedReference).toBeNull();
    expect(afterRetry.showMinimalHintToggle).toBe(true);
  });

  it('handles missing hint or missing steps gracefully without inventing explanations', () => {
    // Only steps, no hint
    const stepsOnly = resolveQuizDisplaySlots({
      question: { hint: '', steps: ['خطوة 1', 'خطوة 2'] },
      isMinimalExam: true,
      isAnswered: true,
      showAsRevealed: true,
    });
    expect(stepsOnly.showMinimalHintToggle).toBe(false);
    expect(stepsOnly.revealedSteps).toEqual(['خطوة 1', 'خطوة 2']);
    expect(stepsOnly.revealedReference).toBeNull();
    expect(stepsOnly.showDefaultCorrectOptionFallback).toBe(false);

    // Only hint, no steps on minimal exam -> shown as reference, NOT mislabeled as worked steps
    const hintOnly = resolveQuizDisplaySlots({
      question: { hint: 'راجع الفصل الأول ص 6.', steps: undefined },
      isMinimalExam: true,
      isAnswered: true,
      showAsRevealed: true,
    });
    expect(hintOnly.revealedSteps).toEqual([]);
    expect(hintOnly.revealedReference).toBe('راجع الفصل الأول ص 6.');
    expect(hintOnly.useLegacyHintAsExplanation).toBe(false);
    expect(hintOnly.showDefaultCorrectOptionFallback).toBe(false);

    // Neither hint nor steps -> default correct option fallback only
    const neither = resolveQuizDisplaySlots({
      question: { hint: '   ', steps: [] },
      isMinimalExam: true,
      isAnswered: true,
      showAsRevealed: true,
    });
    expect(neither.showMinimalHintToggle).toBe(false);
    expect(neither.revealedSteps).toEqual([]);
    expect(neither.revealedReference).toBeNull();
    expect(neither.showDefaultCorrectOptionFallback).toBe(true);
  });

  it('preserves regular term lecture quiz behavior (3-tier hint, pre-answer faded steps, legacy hint explanation)', () => {
    const regularWithSteps = resolveQuizDisplaySlots({
      question: { hint: 'تلميح تقليدي', steps: ['الخطوة الأولى', 'الخطوة الثانية'] },
      isMinimalExam: false,
      isAnswered: false,
      showAsRevealed: false,
    });
    expect(regularWithSteps.showMinimalHintToggle).toBe(false);
    expect(regularWithSteps.showRegularHintToggle).toBe(true);
    expect(regularWithSteps.showPreAnswerWorkedSteps).toBe(true);

    const regularLegacyNoSteps = resolveQuizDisplaySlots({
      question: { hint: 'شرح تقليدي بدون خطوات', steps: undefined },
      isMinimalExam: false,
      isAnswered: true,
      showAsRevealed: true,
    });
    expect(regularLegacyNoSteps.useLegacyHintAsExplanation).toBe(true);
    expect(regularLegacyNoSteps.revealedSteps).toEqual([]);
    expect(regularLegacyNoSteps.revealedReference).toBeNull();
  });
});
