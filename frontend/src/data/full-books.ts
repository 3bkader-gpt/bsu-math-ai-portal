import { FINALS_STORAGE_BASE } from './finals-plan';

export interface FullTextbook {
  id: string;
  subjectId: number;
  category: 'specialty' | 'pedagogy';
  title: string;
  doctor: string;
  key: string;
  url: string;
  sizeLabel: string;
  note?: string;
}

const b = (
  id: string,
  subjectId: number,
  category: 'specialty' | 'pedagogy',
  title: string,
  doctor: string,
  key: string,
  sizeLabel: string,
  note?: string
): FullTextbook => ({
  id,
  subjectId,
  category,
  title,
  doctor,
  key,
  url: `${FINALS_STORAGE_BASE}/${key}`,
  sizeLabel,
  note,
});

export const FULL_TEXTBOOKS: FullTextbook[] = [
  b(
    'book-stat2',
    2,
    'specialty',
    'كتاب الاستاتيكا (٢) — التحليل الاتجاهي',
    'د. آية',
    'finals/books/stat2_book.pdf',
    '8.3 ميجا'
  ),
  b(
    'book-dyn2',
    6,
    'specialty',
    'كتاب الديناميكا (٢)',
    'د. حسن سيد',
    'finals/books/dyn2_book.pdf',
    '1.5 ميجا'
  ),
  b(
    'book-elec',
    8,
    'specialty',
    'كتاب الكهربية والمغناطيسية والتيار المتردد',
    'د. حسن سيد',
    'finals/books/elec_book.pdf',
    '41.3 ميجا'
  ),
  b(
    'book-diffgeo',
    11,
    'specialty',
    'كتاب الهندسة التفاضلية',
    'د. سيد',
    'finals/books/diffgeo_book.pdf',
    '3.0 ميجا'
  ),
  b(
    'book-diffeq',
    9,
    'specialty',
    'كتاب المعادلات التفاضلية',
    'د. آية / د. حسين',
    'finals/books/diffeq_book.pdf',
    '1.1 ميجا'
  ),
  b(
    'book-numtheory-orig',
    10,
    'specialty',
    'كتاب مقدمة في نظرية العدد والمنطق (الأصلي)',
    'د. محمد حسين',
    'finals/books/numtheory_orig_book.pdf',
    '20.9 ميجا'
  ),
  b(
    'book-numtheory-trans',
    10,
    'specialty',
    'كتاب نظرية العدد والمنطق (الكامل المترجم)',
    'د. محمد حسين',
    'finals/books/numtheory_trans_book.pdf',
    '3.5 ميجا',
    'نسخة مترجمة كاملة'
  ),
  b(
    'book-phil',
    7,
    'specialty',
    'كتاب فلسفة وتاريخ الرياضيات',
    'د. طه إبراهيم',
    'finals/books/phil_book.pdf',
    '24.0 ميجا'
  ),
  b(
    'book-edtech',
    5,
    'pedagogy',
    'كتاب تكنولوجيا التعليم والتحول الرقمي',
    'د. إيمان',
    'finals/books/edtech_book.pdf',
    '2.6 ميجا'
  ),
  b(
    'book-micro',
    3,
    'pedagogy',
    'دليل التدريس المصغر (١)',
    'د. عبدالرحمن برعي',
    'finals/books/micro_book.pdf',
    '0.9 ميجا'
  ),
  b(
    'book-ent',
    4,
    'pedagogy',
    'كتاب التربية على ريادة الأعمال',
    'د. مروة',
    'finals/books/ent_book.pdf',
    '3.5 ميجا'
  ),
  b(
    'book-km',
    1,
    'pedagogy',
    'كتاب إدارة المعرفة',
    'د. عزام',
    'finals/books/km_book.pdf',
    '0.8 ميجا'
  ),
];

export function getBooksForSubject(subjectId: number): FullTextbook[] {
  return FULL_TEXTBOOKS.filter((book) => book.subjectId === subjectId);
}
