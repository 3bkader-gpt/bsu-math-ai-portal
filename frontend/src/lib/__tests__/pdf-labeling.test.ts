import { describe, it, expect } from 'vitest';
import { getOriginalPdfDetails } from '@/lib/lecture-utils';

describe('getOriginalPdfDetails — systemic PDF classification & title preservation', () => {
  it('classifies all 12 previously mislabeled non-handwritten assets accurately without discarding titles', () => {
    const cases: Array<{
      id: number;
      title: string;
      expectedBadge: string;
      expectedTitle: string;
    }> = [
      {
        id: 746,
        title: 'ورقة إنقاذ: أمثلة الكشكول الحرفية (مرفق كبسولة الإنقاذ — 3 صفحات)',
        expectedBadge: 'ورقة إنقاذ',
        expectedTitle: 'ورقة إنقاذ: أمثلة الكشكول الحرفية (مرفق كبسولة الإنقاذ — 3 صفحات)',
      },
      {
        id: 730,
        title: 'الاسطمبة الذهبية لتحضير الدرس — د. عبدالرحمن',
        expectedBadge: 'دليل التحضير',
        expectedTitle: 'الاسطمبة الذهبية لتحضير الدرس — د. عبدالرحمن',
      },
      {
        id: 468,
        title: 'سلايدات - كهرومغناطيسية وقانون كولوم وجاوس.pdf',
        expectedBadge: 'سلايدات',
        expectedTitle: 'سلايدات - كهرومغناطيسية وقانون كولوم وجاوس',
      },
      {
        id: 544,
        title: 'سلايدات دكتور حسن - المجالات المغناطيسية وقانون أمبير وتطبيقاته.pdf',
        expectedBadge: 'سلايدات',
        expectedTitle: 'سلايدات دكتور حسن - المجالات المغناطيسية وقانون أمبير وتطبيقاته',
      },
      {
        id: 469,
        title: 'سبورة محاضرة 4 فيزياء - المقاومات وكود الألوان والـ LDR.pdf',
        expectedBadge: 'صور السبورة',
        expectedTitle: 'سبورة محاضرة 4 فيزياء - المقاومات وكود الألوان والـ LDR',
      },
      {
        id: 599,
        title: 'صور_السبورة_lec5.pdf',
        expectedBadge: 'صور السبورة',
        expectedTitle: 'صور السبورة lec5',
      },
      {
        id: 465,
        title: 'تمارين_محلولة_د_حسين.pdf',
        expectedBadge: 'مسائل وتمارين',
        expectedTitle: 'تمارين محلولة د حسين',
      },
      {
        id: 547,
        title: 'ملخص_ميدتيرم_المنطق_والجبر_البوليني.pdf',
        expectedBadge: 'ملخص ومراجعة',
        expectedTitle: 'ملخص ميدتيرم المنطق والجبر البوليني',
      },
      {
        id: 541,
        title: 'اختبار_24_اكتوبر.pdf',
        expectedBadge: 'امتحان',
        expectedTitle: 'اختبار 24 اكتوبر',
      },
      {
        id: 546,
        title: 'ملخص كشكول - المقاومات وأكواد الألوان والـ LDR.pdf',
        expectedBadge: 'ملخص ومراجعة',
        expectedTitle: 'ملخص كشكول - المقاومات وأكواد الألوان والـ LDR',
      },
      {
        id: 542,
        title: 'محاضرة_19_اكتوبر.pdf',
        expectedBadge: 'ملف المحاضرة',
        expectedTitle: 'محاضرة 19 اكتوبر',
      },
      {
        id: 545,
        title: 'محاضرة_4_فيزياء.pdf',
        expectedBadge: 'ملف المحاضرة',
        expectedTitle: 'محاضرة 4 فيزياء',
      },
    ];

    for (const c of cases) {
      const info = getOriginalPdfDetails({ id: c.id, title: c.title, file_size_bytes: 515_000 }, 5);
      expect(info.badgeText).toBe(c.expectedBadge);
      expect(info.badgeText).not.toBe('بخط اليد');
      expect(info.title).toBe(c.expectedTitle);
    }
  });

  it('gives explicit textbook prefixes precedence over chapter words like أسئلة or مسائل (4 confirmed cases)', () => {
    const bookCases = [
      { id: 321, title: 'كتاب - مهارة صياغة وطرح الأسئلة الصفية وبطاقة ملاحظتها.pdf', topic: 'مهارة صياغة وطرح الأسئلة الصفية وبطاقة ملاحظتها' },
      { id: 213, title: 'كتاب - توصيل الملفات توالي وتوازي والحث المتبادل ومسائل فاراداي.pdf', topic: 'توصيل الملفات توالي وتوازي والحث المتبادل ومسائل فاراداي' },
      { id: 218, title: 'كتاب - بنك أسئلة وتطبيقات شاملة على الكهربية والمغناطيسية.pdf', topic: 'بنك أسئلة وتطبيقات شاملة على الكهربية والمغناطيسية' },
      { id: 470, title: 'كتاب - مقدمة المنطق وجداول الصواب والمسائل المنطقية.pdf', topic: 'مقدمة المنطق وجداول الصواب والمسائل المنطقية' },
    ];

    for (const c of bookCases) {
      const info = getOriginalPdfDetails({ id: c.id, title: c.title, file_size_bytes: 1_200_000 }, 1);
      expect(info.isBook).toBe(true);
      expect(info.badgeText).toBe('من الكتاب المقرر');
      expect(info.title).toBe(c.topic);
    }
  });

  it('preserves verified legacy lecN.pdf handwritten notebooks and avoids guessing handwritten from كشكول alone', () => {
    const legacy = getOriginalPdfDetails({ id: 105, title: 'lec1.pdf', file_size_bytes: 2_600_000 }, 1);
    expect(legacy.badgeText).toBe('بخط اليد');
    expect(legacy.title).toBe('كشكول المحاضرة (بخط اليد)');
    expect(legacy.downloadUrl).toBe('/api/stream/105?download=true');

    const kashkoolOnly = getOriginalPdfDetails({ id: 999, title: 'أمثلة الكشكول المطبوعة.pdf' }, 2);
    expect(kashkoolOnly.badgeText).toBe('ملف مرفق');
    expect(kashkoolOnly.badgeText).not.toBe('بخط اليد');
    expect(kashkoolOnly.title).toBe('أمثلة الكشكول المطبوعة');

    const explicitHandwritten = getOriginalPdfDetails({ id: 998, title: 'تدوين المسائل بخط اليد.pdf' }, 2);
    expect(explicitHandwritten.badgeText).toBe('بخط اليد');
    expect(explicitHandwritten.title).toBe('تدوين المسائل بخط اليد');
  });

  it('preserves existing valid categories (Zatouna, official lecture file, exercises) and direct URLs', () => {
    const zatouna = getOriginalPdfDetails({
      id: 745,
      title: 'الزتونة الشاملة — إدارة المعرفة 2026 (6 صفحات)',
      local_file_path: 'https://example.supabase.co/storage/zatouna_2026.pdf',
      file_size_bytes: 1_014_000,
    });
    expect(zatouna.badgeText).toBe('الزتونة');
    expect(zatouna.title).toBe('الزتونة الشاملة — إدارة المعرفة 2026 (6 صفحات)');
    expect(zatouna.downloadUrl).toBe('https://example.supabase.co/storage/zatouna_2026.pdf');

    const lecFile = getOriginalPdfDetails({ id: 672, title: 'ملف المحاضرة 1: فلسفة الرياضيات وبنيتها' });
    expect(lecFile.badgeText).toBe('ملف المحاضرة');
    expect(lecFile.title).toBe('ملف المحاضرة 1: فلسفة الرياضيات وبنيتها');

    const exSheet = getOriginalPdfDetails({ id: 674, title: 'مسائل المحاضرة 2: أنظمة العد القديمة' });
    expect(exSheet.badgeText).toBe('مسائل وتمارين');
    expect(exSheet.title).toBe('مسائل المحاضرة 2: أنظمة العد القديمة');

    const reviewQuestions = getOriginalPdfDetails({
      id: 692,
      title: 'مسائل وأسئلة المراجعة: امتحان ميد تكنولوجيا التعليم',
    });
    expect(reviewQuestions.badgeText).toBe('مسائل وتمارين');
    expect(reviewQuestions.title).toBe('مسائل وأسئلة المراجعة: امتحان ميد تكنولوجيا التعليم');
  });
});
