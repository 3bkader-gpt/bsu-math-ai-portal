/**
 * Shared Lecture Utilities, Models, and Quiz Feedback for BSU Math Portal.
 */

import { AcademicMediaAsset, AcademicLectureBundle } from '@/types/academic';
import { getApiUrl } from '@/lib/api';

export interface QuizQuestion {
  number: number;
  question: string;
  options: string[];
  correctIndex: number;
  hint: string;
  /** Worked solution steps (Phase 3.2 fading) — optional, newer quizzes only. */
  steps?: string[];
}

export interface QuizDisplaySlots {
  /** Compact optional pre-answer hint disclosure (exam-night / minimal exams only). */
  showMinimalHintToggle: boolean;
  /** Pre-answer progressive 3-tier hint ladder (regular term lectures only). */
  showRegularHintToggle: boolean;
  /** Pre-answer worked-example fading block (regular term lectures only; never in minimal exams). */
  showPreAnswerWorkedSteps: boolean;
  /** Post-answer / review worked explanation steps (non-empty trimmed steps when revealed). */
  revealedSteps: string[];
  /** Post-answer / review reference hint text (shown separately as "مرجع المراجعة" when revealed). */
  revealedReference: string | null;
  /** Legacy regular-lecture fallback: when no steps exist on a non-minimal lecture, show hint under explanationTitle. */
  useLegacyHintAsExplanation: boolean;
  /** Fallback text when neither steps nor hint exist upon reveal. */
  showDefaultCorrectOptionFallback: boolean;
}

export const resolveQuizDisplaySlots = (params: {
  question: Pick<QuizQuestion, 'hint' | 'steps'>;
  isMinimalExam: boolean;
  isAnswered: boolean;
  showAsRevealed: boolean;
}): QuizDisplaySlots => {
  const { question, isMinimalExam, isAnswered, showAsRevealed } = params;
  const cleanHint = (question.hint || '').trim();
  const cleanSteps = (question.steps || []).map((s) => s.trim()).filter(Boolean);

  const hasHint = cleanHint.length > 0;
  const hasSteps = cleanSteps.length > 0;

  return {
    showMinimalHintToggle: isMinimalExam && hasHint && !showAsRevealed,
    showRegularHintToggle: !isMinimalExam && hasHint && !isAnswered,
    showPreAnswerWorkedSteps: !isMinimalExam && hasSteps && !isAnswered,
    revealedSteps: showAsRevealed ? cleanSteps : [],
    revealedReference:
      showAsRevealed && hasHint && (hasSteps || isMinimalExam) ? cleanHint : null,
    useLegacyHintAsExplanation: showAsRevealed && !isMinimalExam && !hasSteps && hasHint,
    showDefaultCorrectOptionFallback: showAsRevealed && !hasSteps && !hasHint,
  };
};

export interface Flashcard {
  question: string;
  answer: string;
}

export interface MindMapNode {
  id: string;
  name: string;
  children: MindMapNode[];
}

export interface OriginalPdfInfo {
  id: number;
  isBook: boolean;
  badgeText: string;
  badgeEmoji: string;
  title: string;
  subtitle: string;
  formattedSize: string;
  downloadUrl: string;
  suggestedFilename: string;
}

export const isAssetStorageAvailable = (a: AcademicMediaAsset): boolean => {
  if (typeof a.is_available === 'boolean') {
    return a.is_available;
  }
  return Boolean(
    a.has_telegram ||
    a.telegram_file_id ||
    a.telegram_message_id ||
    a.file_url ||
    a.local_file_path?.startsWith('http')
  );
};

const cleanStoredPdfTitle = (rawTitle: string): string => {
  const withoutExt = rawTitle.replace(/\.pdf$/i, '').trim();
  if (!withoutExt) return '';
  // Normalize filename-style underscores to spaces without touching regular text
  return withoutExt.includes('_')
    ? withoutExt.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim()
    : withoutExt;
};

export const getOriginalPdfDetails = (pdf: any, lectureNum?: number): OriginalPdfInfo => {
  const rawTitle = (pdf.title || '').trim();
  const cleanTitle = cleanStoredPdfTitle(rawTitle);

  const sizeMb = pdf.file_size_bytes
    ? (pdf.file_size_bytes / (1024 * 1024)).toFixed(1)
    : null;
  const sizeKb = pdf.file_size_bytes && (!sizeMb || parseFloat(sizeMb) < 0.5)
    ? Math.round(pdf.file_size_bytes / 1024)
    : null;
  const formattedSize = sizeMb && parseFloat(sizeMb) >= 0.5 ? `${sizeMb} ميجا` : (sizeKb ? `${sizeKb} ك.ب` : '');

  const directUrl = pdf.file_url || (pdf.local_file_path?.startsWith('http') ? pdf.local_file_path : null);
  const downloadUrl = directUrl || (
    (pdf.stream_url || `/api/stream/${pdf.id}`).includes('?')
      ? `${pdf.stream_url || `/api/stream/${pdf.id}`}&download=true`
      : `${pdf.stream_url || `/api/stream/${pdf.id}`}?download=true`
  );

  // 1. Explicit textbook prefix ("كتاب - ...") takes precedence over chapter-title words like "أسئلة" or "مسائل"
  const isExplicitBookPrefix = /^كتاب(?:\s*[-–—:]|\s*$)/i.test(cleanTitle);
  if (isExplicitBookPrefix) {
    const bookTopic = cleanTitle.replace(/^كتاب\s*[-–—:]\s*/i, '').trim();
    const displayTitle = bookTopic || 'جزء المحاضرة من الكتاب';
    const suggestedFilename = lectureNum
      ? `المحاضرة ${lectureNum} - جزء الكتاب (${bookTopic || 'المقرر'}).pdf`
      : `جزء الكتاب - ${bookTopic || 'المقرر'}.pdf`;

    return {
      id: pdf.id,
      isBook: true,
      badgeText: 'من الكتاب المقرر',
      badgeEmoji: '📚',
      title: displayTitle,
      subtitle: bookTopic || 'المحتوى المعتمد من الكتاب الدراسي',
      formattedSize,
      downloadUrl,
      suggestedFilename,
    };
  }

  // 2. Rescue capsules (e.g. "ورقة إنقاذ: أمثلة الكشكول الحرفية...")
  if (/إنقاذ|انقاذ|كبسولة/i.test(cleanTitle)) {
    return {
      id: pdf.id,
      isBook: true,
      badgeText: 'ورقة إنقاذ',
      badgeEmoji: '⚡',
      title: cleanTitle,
      subtitle: 'ملف إنقاذ مركز للمراجعة السريعة قبل الامتحان',
      formattedSize,
      downloadUrl,
      suggestedFilename: `${cleanTitle}.pdf`,
    };
  }

  // 3. Official lecture files (e.g. "ملف المحاضرة 1: ...", including zatouna lecture files)
  if (/^ملف المحاضرة|محتوى المحاضرة|شرح المحاضرة/i.test(cleanTitle)) {
    return {
      id: pdf.id,
      isBook: true,
      badgeText: 'ملف المحاضرة',
      badgeEmoji: '📘',
      title: cleanTitle,
      subtitle: 'المحتوى الرسمي المعتمد للمحاضرة',
      formattedSize,
      downloadUrl,
      suggestedFilename: `${cleanTitle}.pdf`,
    };
  }

  // 4. Explicit leading exercise/problem sheets (checked before "مراجعة" so
  //    "مسائل وأسئلة المراجعة: ..." stays classified as exercises/questions)
  if (/^(?:مسائل|أسئلة|اسئلة|شيت|تمارين)/i.test(cleanTitle)) {
    const suggestedFilename = lectureNum
      ? `المحاضرة ${lectureNum} - مسائل المحاضرة.pdf`
      : `${cleanTitle}.pdf`;

    return {
      id: pdf.id,
      isBook: false,
      badgeText: 'مسائل وتمارين',
      badgeEmoji: '📝',
      title: cleanTitle,
      subtitle: 'مسائل وتدريبات المحاضرة للحل والمراجعة',
      formattedSize,
      downloadUrl,
      suggestedFilename,
    };
  }

  // 5. Summaries, revision guides, Zatouna & templates (checked BEFORE exam papers so "ملخص ميدتيرم" stays a summary)
  if (/زتونة|ملخص|مراجعة|اسطمبة|إسطمبة/i.test(cleanTitle)) {
    const isZatouna = /زتونة/i.test(cleanTitle);
    const isTemplate = /اسطمبة|إسطمبة/i.test(cleanTitle);
    return {
      id: pdf.id,
      isBook: true,
      badgeText: isZatouna ? 'الزتونة' : isTemplate ? 'دليل التحضير' : 'ملخص ومراجعة',
      badgeEmoji: isZatouna ? '🔥' : isTemplate ? '📋' : '📖',
      title: cleanTitle,
      subtitle: isZatouna
        ? 'ملخص مركز ومراجعة شاملة للمقرر'
        : isTemplate
        ? 'نموذج ودليل إرشادي معتمد للمقرر'
        : 'ملخص ومراجعة مركزة للمقرر',
      formattedSize,
      downloadUrl,
      suggestedFilename: `${cleanTitle}.pdf`,
    };
  }

  // 5. Actual exam / quiz papers
  if (/امتحان|اختبار/i.test(cleanTitle)) {
    return {
      id: pdf.id,
      isBook: true,
      badgeText: 'امتحان',
      badgeEmoji: '📝',
      title: cleanTitle,
      subtitle: 'ورقة امتحان أو اختبار للحل والمراجعة',
      formattedSize,
      downloadUrl,
      suggestedFilename: `${cleanTitle}.pdf`,
    };
  }

  // 6. Professor slides
  if (/سلايد|slides|عرض تقديمي/i.test(cleanTitle)) {
    return {
      id: pdf.id,
      isBook: true,
      badgeText: 'سلايدات',
      badgeEmoji: '🖥️',
      title: cleanTitle,
      subtitle: 'شرائح وعرض المحاضرة',
      formattedSize,
      downloadUrl,
      suggestedFilename: `${cleanTitle}.pdf`,
    };
  }

  // 7. Whiteboard photos
  if (/سبورة|\bboard\b/i.test(cleanTitle)) {
    return {
      id: pdf.id,
      isBook: false,
      badgeText: 'صور السبورة',
      badgeEmoji: '🖼️',
      title: cleanTitle,
      subtitle: 'صور وشرح السبورة أثناء المحاضرة',
      formattedSize,
      downloadUrl,
      suggestedFilename: `${cleanTitle}.pdf`,
    };
  }

  // 8. Explicit handwritten notebook OR verified legacy lecN.pdf convention ONLY
  //    ("كشكول" alone does NOT imply handwritten; checked before general "مسائل/تمارين"
  //     so "تدوين المسائل بخط اليد" stays classified as handwritten)
  const isLegacyHandwrittenFilename = /^lec\d+\.pdf$/i.test(rawTitle);
  const isExplicitHandwritten = /بخط اليد/i.test(cleanTitle);
  if (isLegacyHandwrittenFilename || isExplicitHandwritten) {
    const displayTitle = isLegacyHandwrittenFilename ? 'كشكول المحاضرة (بخط اليد)' : cleanTitle;
    const suggestedFilename = isLegacyHandwrittenFilename
      ? (lectureNum ? `المحاضرة ${lectureNum} - كشكول المحاضرة (بخط اليد).pdf` : 'كشكول المحاضرة (بخط اليد).pdf')
      : `${cleanTitle}.pdf`;

    return {
      id: pdf.id,
      isBook: false,
      badgeText: 'بخط اليد',
      badgeEmoji: '✍️',
      title: displayTitle,
      subtitle: 'الشرح والتدوين الأصلي أثناء المحاضرة',
      formattedSize,
      downloadUrl,
      suggestedFilename,
    };
  }

  // 9. Exercises / problem sheets (non-leading mentions like "بنك أسئلة ...")
  if (/مسائل|أسئلة|اسئلة|شيت|تمارين/i.test(cleanTitle)) {
    const suggestedFilename = lectureNum
      ? `المحاضرة ${lectureNum} - مسائل المحاضرة.pdf`
      : `${cleanTitle}.pdf`;

    return {
      id: pdf.id,
      isBook: false,
      badgeText: 'مسائل وتمارين',
      badgeEmoji: '📝',
      title: cleanTitle,
      subtitle: 'مسائل وتدريبات المحاضرة للحل والمراجعة',
      formattedSize,
      downloadUrl,
      suggestedFilename,
    };
  }

  // 10. Neutral fallback: preserve meaningful stored title without inventing a handwritten label
  const fallbackTitle = cleanTitle || (lectureNum ? `ملف المحاضرة ${lectureNum}` : 'ملف مرفق');
  const isDatedOrNamedLecture = /^محاضرة/i.test(cleanTitle);
  return {
    id: pdf.id,
    isBook: false,
    badgeText: isDatedOrNamedLecture ? 'ملف المحاضرة' : 'ملف مرفق',
    badgeEmoji: '📄',
    title: fallbackTitle,
    subtitle: 'ملف مرفق للمحاضرة',
    formattedSize,
    downloadUrl,
    suggestedFilename: `${fallbackTitle}.pdf`,
  };
};

export const GIRLS_CORRECT_MESSAGES = [
  "أشطر كتكوتة في الدنيا! إجابة في الجون 💖🐣",
  "إيه الحلاوة دي يا بطة! جبتيها صح من أول مرة 🦆✨",
  "عاش يا أحلى قطة! تركيزك عالي أوي النهارده 🐱💖",
  "برافو يا بطوطة! دماغك دي ألماظ والله 💎🦆",
  "صح الصح يا قطقوطة! أيوه كده فرحيني بشطارتك 🐾🌸",
  "الله ينور يا فرفوشة، إجابة تفتح النفس زيّك 🦋✨",
  "إجابة صح يا سكرة، مفيش حلاوة ولا شطارة بعد كده! 🍬💖",
  "برافو يا عسولة! خطواتك وتفكيرك مظبوطين بالمللي 🍯✨",
  "صح يا فراولة! إيه الدماغ الرايقة والجميلة دي؟ 🍓🌸",
  "شطورة أوي يا بنبوناية! كملي على نفس المستوى ده 🍬🥰",
  "يا جمالوا! إجابة مية فل وعشرة يا عسلية 🍯👏",
  "صح يا قمر! منورة الكويز بإجاباتك الصح 🌙💖",
  "برافو يا نجمة! إجابة تلمع من كتر ما هي صح 🌟🌸",
  "الله أكبر عليكي يا غزالة، سريعة وشاطرة! 🦌💖",
  "إجابة نموذجية يا أحلى وردة! تسلم دماغك 🌷🥰",
  "عبقرية يا أميرة! ولا أجدعها دكتور في الكلية 👑👏",
];

export const GIRLS_WRONG_MESSAGES = [
  "للأسف غلط يا كتكوتة.. إيه رأيك نجرب تاني؟ 🥹🐣",
  "تؤ تؤ، فلتت منك المرة دي يا بطة! ها، نحاول كمان مرة؟ 🥺🦆",
  "ممم، قريبة أوي بس مش هي يا قطة! ركزي شوية وهتجيبيها 🐱✨",
  "ولا يهمك يا بطوطة، غلطة صغننة ونتعلم منها! جربي تاني 🥹💖",
  "أوبس! مش دي الإجابة يا قطقوطة، فكري فيها تاني بهدوء 🐾🥺",
  "لا مش دي يا فراشة.. بس متزعليش، اقري الشرح وهتفهميها فوراً 🦋🥹",
  "عادي جداً يا سكرة، الغلط بيعلم الشطار! يلا نجرب تاني 🍬💪",
  "مش صح المرة دي يا عسولة، بس واثق إنك هتعرفيها.. بصي على التلميح كده! 💡🍯",
  "غلطة بسيطة خالص يا فراولة، متخليهاش تعطلك وكملي 🍓🥹",
  "يا خبر! خدعك السؤال ده يا بنبوناية، ركزي في التريكاية اللي فيه 🍬🥺",
  "كانت قريبة أوي يا قمر! معلش، ركزي في اللي جاي وهتعوضيها 🌙💖",
  "تؤ، مش دي يا نجمة! بس ولا يهمك، السؤال الجاي بتاعك 🌟💪",
  "جلّ من لا يسهو يا أميرة! راجعي القانون بسرعة وجربي تاني 👑🌸",
  "وقعتي في الفخ يا شطورة! شوفي التوضيح تحت عشان متقعيش فيه تاني 🥹💡",
  "معلش يا وردة، المسألة دي لئيمة شوية.. اقري الشرح وهتبقي لعبة في إيدك 🌷✨",
];

export const GIRLS_HINT_PREFIXES = [
  "غششة صغننة لأشطر بطة 🦆💡: ",
  "سر بيني وبينك يا قطة عشان تحليها 🐱🤫: ",
  "بصي يا سكرة، مفتاح الحل هنا 🍬🔑: ",
  "عشان خاطرك بس يا كتكوتة، ركزي في دي 🐣✨: ",
  "تلميح ع الماشي يا قمر 🌙💡: ",
  "بصي يا فراولة، الفكرة هنا 🍓✨: ",
  "غششة سريعة يا بطوطة 💎💡: ",
  "ركزي في التريكاية دي يا عسولة 🍯✨: ",
];

export const BOYS_CORRECT_MESSAGES = [
  "عاش يا بطل! إجابة في الجون 🎯🔥",
  "وحش يا صاحبي! إجابة صحيحة بالمللي ⚡💪",
  "الله ينور يا هندسة! دماغك ألماظ 🧠✨",
  "عاش يا كابتن! تركيز عالي ومظبوط 🚀👏",
  "إجابة مية مية يا نجم! كمل يا بطل 🌟⚡",
  "سفاح ماث يا غالي! الإجابة نموذجية 🏆🔥",
  "صح الصح يا صديقي! تسلم دماغك 🎯👌",
  "عظمة يا برنس! ولا غلطة 👑💪",
];

export const BOYS_WRONG_MESSAGES = [
  "ركز يا بطل، فلتت منك.. جرب تاني! 💪",
  "معلش يا هندسة، بسيطة.. شوف التلميح وجرب 💡",
  "قريبة يا كابتن، راجع الخطوات وهتجيبها 🎯",
  "ولا يهمك يا وحش، غلطة ونتعلم منها.. فكر تاني ⚡",
  "استعجلت يا غالي.. ركز في التريكاية دي وراجع 🔍",
  "معلش يا نجم، السؤال الجاي بتاعك ومضمون 🚀",
];

export const BOYS_HINT_PREFIXES = [
  "تلميح ع الماشي يا بطل 💡: ",
  "سر الحل يا هندسة 🔑: ",
  "فكرة المسألة يا كابتن ⚡: ",
  "بص يا صاحبي على دي 🎯: ",
  "ركز في الخطوة دي يا غالي 🧠: ",
];

export const getQuizFeedback = (qIdx: number, isCorrect: boolean, isGirls: boolean): string => {
  if (isGirls) {
    const list = isCorrect ? GIRLS_CORRECT_MESSAGES : GIRLS_WRONG_MESSAGES;
    return list[qIdx % list.length];
  } else {
    const list = isCorrect ? BOYS_CORRECT_MESSAGES : BOYS_WRONG_MESSAGES;
    return list[qIdx % list.length];
  }
};

export const getQuizHintPrefix = (qIdx: number, isGirls: boolean): string => {
  if (isGirls) {
    return GIRLS_HINT_PREFIXES[qIdx % GIRLS_HINT_PREFIXES.length];
  } else {
    return BOYS_HINT_PREFIXES[qIdx % BOYS_HINT_PREFIXES.length];
  }
};

export const getMascotEmoji = (feedbackText: string, isCorrect: boolean, isGirls: boolean): string => {
  if (isGirls) {
    if (feedbackText.includes('كتكوتة')) return '🐣';
    if (feedbackText.includes('بطة') || feedbackText.includes('بطوطة')) return '🦆';
    if (feedbackText.includes('قطة') || feedbackText.includes('قطقوطة')) return '🐱';
    if (feedbackText.includes('فراشة') || feedbackText.includes('فرفوشة')) return '🦋';
    if (feedbackText.includes('فراولة')) return '🍓';
    if (feedbackText.includes('سكرة') || feedbackText.includes('بنبوناية')) return '🍬';
    if (feedbackText.includes('عسولة') || feedbackText.includes('عسلية')) return '🍯';
    if (feedbackText.includes('قمر')) return '🌙';
    if (feedbackText.includes('نجمة')) return '🌟';
    if (feedbackText.includes('وردة')) return '🌷';
    if (feedbackText.includes('أميرة')) return '👑';
    if (feedbackText.includes('غزالة')) return '🦌';
    return isCorrect ? '💖' : '🐣';
  } else {
    return isCorrect ? '🏆' : '💡';
  }
};

export const parseQuizMarkdown = (md: string): QuizQuestion[] => {
  const questions: QuizQuestion[] = [];
  const sections = md.split(/(?=^###?\s+(?:Question|السؤال)\s+\d+)/m);

  for (const sec of sections) {
    if (!sec.trim().startsWith('#')) continue;
    const lines = sec.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    const numMatch = lines[0].match(/\d+/);
    const qNum = numMatch ? parseInt(numMatch[0]) : questions.length + 1;

    const questionLines: string[] = [];
    const options: string[] = [];
    let correctIndex = 0;
    let hint = '';
    let steps: string[] | undefined;
    let inStepsBlock = false;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('- [ ]') || line.startsWith('- [x]') || line.startsWith('* [ ]') || line.startsWith('* [x]')) {
        const isCorrect = line.includes('[x]');
        const optText = line.replace(/^[-*]\s*\[[ x]\]\s*/, '').trim();
        if (isCorrect) correctIndex = options.length;
        options.push(optText);
      } else if (/^\*\*(Hint|Steps):\*\*/.test(line) || line.startsWith('> Hint:') || line.startsWith('Hint:')) {
        if (/^\*\*Steps:\*\*/.test(line)) {
          inStepsBlock = true;
          const inline = line.replace(/^\*\*Steps:\*\*\s*/i, '').trim();
          if (inline) steps = [inline];
        } else {
          inStepsBlock = false;
          hint = line.replace(/^\*\*Hint:\*\*|^>\s*Hint:|^Hint:\s*/i, '').trim();
        }
      } else if (inStepsBlock && (line.startsWith('- ') || line.startsWith('* ') || /^\d+[.)]\s/.test(line))) {
        if (!steps) steps = [];
        steps.push(line.replace(/^[-*]\s+|^\d+[.)]\s+/, '').trim());
      } else if (options.length === 0 && !inStepsBlock) {
        questionLines.push(line);
      }
    }

    const questionBody = questionLines.join(' ').trim();

    if (options.length > 0) {
      const items = options.map((opt, idx) => ({ opt, isCorrect: idx === correctIndex }));
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }

      questions.push({
        number: qNum,
        question: questionBody || `السؤال رقم ${qNum}`,
        options: items.map(it => it.opt),
        correctIndex: items.findIndex(it => it.isCorrect),
        hint,
        steps
      });
    }
  }

  return questions;
};

const unescapePythonStringLiteral = (raw: string): string => {
  return raw.replace(
    /\\(\\|'|\"|u[0-9a-fA-F]{4}|n(?![a-zA-Z])|r(?![a-zA-Z])|t(?![a-zA-Z]))/g,
    (match, seq: string) => {
      if (seq === '\\') return '\\';
      if (seq === 'n') return '\n';
      if (seq === 'r') return '\r';
      if (seq === 't') return '\t';
      if (seq === "'") return "'";
      if (seq === '"') return '"';
      if (seq.startsWith('u')) {
        return String.fromCharCode(parseInt(seq.slice(1), 16));
      }
      return match;
    }
  );
};

const unwrapFlashcardContentBlock = (str: string): string => {
  const trimmed = str.trim();
  if (!trimmed.includes('flashcardContentBlock')) return trimmed;

  const blockRegex = /['"]type['"]\s*:\s*['"]text['"]\s*,\s*['"]content['"]\s*:\s*(['"])((?:\\.|(?!\1)[\s\S])*)\1/g;
  const extracted: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = blockRegex.exec(trimmed)) !== null) {
    const piece = unescapePythonStringLiteral(m[2]).trim();
    if (piece) extracted.push(piece);
  }
  if (extracted.length > 0) {
    return extracted.join('\n');
  }
  return trimmed;
};

export const parseFlashcardsMarkdown = (md: string): Flashcard[] => {
  const cards: Flashcard[] = [];
  const cleanContent = (str: string) => {
    if (!str) return '';
    let cleaned = unwrapFlashcardContentBlock(str.trim());
    try {
      const match = cleaned.match(/^['"]?content['"]?:\s*(['"])([\s\S]*)\1$/);
      if (match) return unescapePythonStringLiteral(match[2]).trim();
      if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
        cleaned = cleaned.slice(1, -1).trim();
      }
      return cleaned;
    } catch {
      return cleaned;
    }
  };

  const sections = md.split(/(?=^##+\s+(?:Card|بطاقة)\s+\d+)/m);
  for (const sec of sections) {
    if (!sec.trim().startsWith('##')) continue;
    const lines = sec.split('\n');
    const qLines: string[] = [];
    const aLines: string[] = [];
    let activeField: 'q' | 'a' | null = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('##') || line === '---') continue;
      if (/^\*\*Q:\*\*/i.test(line)) {
        activeField = 'q';
        const rest = line.replace(/^\*\*Q:\*\*\s*/i, '');
        if (rest) qLines.push(rest);
      } else if (/^\*\*A:\*\*/i.test(line)) {
        activeField = 'a';
        const rest = line.replace(/^\*\*A:\*\*\s*/i, '');
        if (rest) aLines.push(rest);
      } else if (activeField === 'q') {
        qLines.push(line);
      } else if (activeField === 'a') {
        aLines.push(line);
      }
    }

    const question = cleanContent(qLines.join('\n'));
    const answer = cleanContent(aLines.join('\n'));

    if (question && answer) {
      cards.push({ question, answer });
    }
  }
  return cards;
};

export const formatTime = (timeInSeconds: number) => {
  if (isNaN(timeInSeconds)) return '00:00';
  const m = Math.floor(timeInSeconds / 60);
  const s = Math.floor(timeInSeconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

export const downloadPdfFile = async (
  url: string,
  fallbackFilename: string,
  assetIdentifier: number | string,
  setDownloading: (id: number | string | null) => void,
  setError: (msg: string | null) => void
) => {
  setDownloading(assetIdentifier);
  setError(null);
  try {
    const fullUrl = getApiUrl(url);
    const res = await fetch(fullUrl);
    if (!res.ok) {
      let errorMsg = 'تعذر تحميل الملف حالياً. يرجى المحاولة لاحقاً.';
      try {
        const errData = await res.json();
        if (errData?.detail) errorMsg = errData.detail;
      } catch (_) {}
      const httpErr = new Error(errorMsg) as Error & { isHttpError?: boolean };
      httpErr.isHttpError = true;
      throw httpErr;
    }

    let filename = fallbackFilename;
    const disposition = res.headers.get('Content-Disposition');
    if (disposition) {
      const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      if (utf8Match && utf8Match[1]) {
        try {
          filename = decodeURIComponent(utf8Match[1]);
        } catch (_) {}
      } else {
        const basicMatch = disposition.match(/filename="([^"]+)"/i);
        if (basicMatch && basicMatch[1]) {
          filename = basicMatch[1];
        }
      }
    }

    if (!filename.toLowerCase().endsWith('.pdf')) {
      filename = `${filename}.pdf`;
    }

    const blob = await res.blob();
    const pdfBlob = new Blob([blob], { type: 'application/pdf' });
    const blobUrl = window.URL.createObjectURL(pdfBlob);

    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      try {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
        window.URL.revokeObjectURL(blobUrl);
      } catch (_) {}
    }, 60000);
  } catch (err: any) {
    console.error('File download error:', err);
    if (err?.isHttpError) {
      setError(err.message || 'حدث خطأ أثناء تحميل الملف');
      return;
    }
    try {
      const directUrl = getApiUrl(url);
      window.open(directUrl, '_blank', 'noopener,noreferrer');
    } catch (_) {
      setError(err.message || 'حدث خطأ أثناء تحميل الملف');
    }
  } finally {
    setDownloading(null);
  }
};

/**
 * Safely parses and normalizes a raw Mind Map JSON payload (`mind_map_json`)
 * into a deterministic tree with bounded depth.
 */
export function parseMindMapJson(
  raw: unknown,
  maxDepth = 8
): MindMapNode | null {
  if (!raw) return null;

  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== 'object') return null;

  const normalizeNode = (
    input: any,
    path: string,
    depth: number
  ): MindMapNode | null => {
    if (!input || typeof input !== 'object' || depth > maxDepth) {
      return null;
    }

    const rawName =
      typeof input.name === 'string'
        ? input.name
        : typeof input.title === 'string'
        ? input.title
        : typeof input.label === 'string'
        ? input.label
        : '';
    const name = rawName.trim();

    const rawChildren = Array.isArray(input.children)
      ? input.children
      : Array.isArray(input.nodes)
      ? input.nodes
      : [];

    const children: MindMapNode[] = [];
    if (depth < maxDepth) {
      rawChildren.forEach((child: unknown, idx: number) => {
        if (typeof child === 'string' && child.trim()) {
          children.push({
            id: `${path}-${idx}`,
            name: child.trim(),
            children: [],
          });
        } else {
          const normalized = normalizeNode(child, `${path}-${idx}`, depth + 1);
          if (normalized) children.push(normalized);
        }
      });
    }

    if (!name && children.length === 0) {
      return null;
    }

    return {
      id: path,
      name: name || 'خريطة المفاهيم',
      children,
    };
  };

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return null;
    if (parsed.length === 1) {
      return normalizeNode(parsed[0], 'root', 0);
    }
    const children = parsed
      .map((item, idx) => normalizeNode(item, `root-${idx}`, 1))
      .filter((n): n is MindMapNode => n !== null);
    if (children.length === 0) return null;
    return {
      id: 'root',
      name: 'خريطة المفاهيم الأساسية',
      children,
    };
  }

  return normalizeNode(parsed, 'root', 0);
}

/**
 * Counts the total number of nodes in a normalized MindMapNode tree.
 */
export function countMindMapNodes(node: MindMapNode | null): number {
  if (!node) return 0;
  return (
    1 +
    node.children.reduce((acc, child) => acc + countMindMapNodes(child), 0)
  );
}

