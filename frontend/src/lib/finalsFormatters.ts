import type { FinalsFile, FinalsSubject } from '@/data/finals-plan';

const ARABIC_DAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function parseIsoDateParts(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * Formats an ISO date ("2026-12-31") into human-readable Egyptian Arabic:
 * e.g., "الخميس 31 ديسمبر"
 */
export function formatArabicDateFull(iso: string): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) return iso;
  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const dayName = ARABIC_DAYS[utcDate.getUTCDay()] ?? '';
  const monthName = ARABIC_MONTHS[parts.month - 1] ?? '';
  return `${dayName} ${parts.day} ${monthName}`;
}

/**
 * Formats an ISO date ("2026-12-31") into short Arabic:
 * e.g., "31 ديسمبر"
 */
export function formatArabicDateShort(iso: string): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) return iso;
  const monthName = ARABIC_MONTHS[parts.month - 1] ?? '';
  return `${parts.day} ${monthName}`;
}

/**
 * Formats an RTL-safe Arabic date range:
 * e.g., "6 ديسمبر ← 19 ديسمبر"
 */
export function formatArabicDateRange(startIso: string, endIso: string): string {
  const start = formatArabicDateShort(startIso);
  const end = formatArabicDateShort(endIso);
  if (start === end) return start;
  return `${start} ← ${end}`;
}

/**
 * Formats a subject's totalVideoHours string cleanly for display.
 * e.g., "~4.5 ساعة" or "4.5" -> "4.5 ساعة فيديو"
 */
export function formatVideoHours(raw?: string): string | null {
  if (!raw || !raw.trim()) return null;
  const cleaned = raw.trim();
  if (/(?:فيديو|ساعة|ساعات|د|اختياري)/.test(cleaned)) {
    return cleaned;
  }
  return `${cleaned} ساعة فيديو`;
}

/**
 * Picks the primary quick-access rescue PDF for a subject:
 * prioritizes `zatouna`, then `exam`, then `guide`, then first file.
 */
export function getPrimaryRescueFile(subject: FinalsSubject): FinalsFile | null {
  if (!subject.files || subject.files.length === 0) return null;
  const zatouna = subject.files.find((f) => f.category === 'zatouna');
  if (zatouna) return zatouna;
  const exam = subject.files.find((f) => f.category === 'exam');
  if (exam) return exam;
  const guide = subject.files.find((f) => f.category === 'guide');
  if (guide) return guide;
  return subject.files[0] ?? null;
}

/**
 * Short label for the 1-tap quick-access button on subject cards.
 */
export function getQuickFileButtonLabel(file: FinalsFile): string {
  switch (file.category) {
    case 'zatouna':
      return 'الزتونة PDF';
    case 'exam':
      return 'امتحان PDF';
    case 'guide':
      return 'دليل التقفيل';
    default:
      return 'ملف الفاينال';
  }
}

export function formatChapterUnit(count: number, unit: 'باب' | 'محاضرة' = 'باب'): string {
  if (unit === 'محاضرة') {
    return count >= 3 && count <= 10 ? 'محاضرات' : 'محاضرة';
  }
  return 'باب';
}

/**
 * Converts any Arabic-Indic numerals (٠-٩) in text to Latin numerals (0-9)
 * so the entire UI uses one consistent numeral system.
 */
export function toLatin(value: string | number): string {
  return String(value).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}
