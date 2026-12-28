export const FINALS_STORAGE_BASE =
  'https://cjmlnpdtfclzcvehebsv.supabase.co/storage/v1/object/public/lectures';

export const EXAM_SCHEDULE_PDF_URL = `${FINALS_STORAGE_BASE}/finals/schedule/exam_schedule_jan_2027.pdf`;

export type FinalsFileCategory = 'zatouna' | 'exam' | 'sheet' | 'guide';

export interface FinalsFile {
  key: string;
  title: string;
  category: FinalsFileCategory;
  url: string;
}

export interface FinalsVideo {
  id: string;
  title: string;
  channel: string;
  duration: string;
  url: string;
  note?: string;
  isOptional?: boolean;
}

export interface FinalsChapter {
  id: string;
  title: string;
  pages?: string;
  summary: string;
  videos: FinalsVideo[];
  lectureIds?: number[];
  trapNote?: string;
  comingSoon?: boolean;
}

export interface FinalsSubject {
  subjectId: number;
  name: string;
  shortName: string;
  doctor: string;
  examDate: string; // YYYY-MM-DD
  category: 'specialty' | 'pedagogy';
  isExternalPlatform?: boolean;
  externalPlatformNote?: string;
  totalVideoHours?: string;
  bookAlerts?: string[];
  chapterUnit?: 'باب' | 'محاضرة';
  files: FinalsFile[];
  chapters: FinalsChapter[];
}

export interface StudyScheduleBlock {
  id: string;
  phase: 1 | 2;
  phaseLabel: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  subjectId: number;
  title: string;
  subtitle: string;
  modeHint: 'full' | 'rescue';
}

export interface FoundationVideo {
  id: string;
  title: string;
  duration: string;
  url: string;
  source: 'anahr' | 'external';
  channel?: string;
}

export interface FoundationSection {
  id: string;
  title: string;
  subtitle: string;
  videos: FoundationVideo[];
}

export interface SubjectFoundationMap {
  subjectId: number;
  subjectName: string;
  anahrCoveragePercent: number;
  anahrSummary: string;
  gapSummary: string;
  warning?: string;
  anahrVideos: FoundationVideo[];
  gapVideos: FoundationVideo[];
}

const f = (key: string, title: string, category: FinalsFileCategory): FinalsFile => ({
  key,
  title,
  category,
  url: `${FINALS_STORAGE_BASE}/${key}`,
});

const streamUrl = (assetId: number): string =>
  `https://api.bsumath.bond/api/stream/${assetId}`;

export const STUDY_SCHEDULE: StudyScheduleBlock[] = [
  // Phase 1: معسكر التخصص (14 يوم قبل الامتحانات)
  {
    id: 'p1-dyn',
    phase: 1,
    phaseLabel: 'المرحلة 1 — معسكر التخصص',
    startDate: '2026-12-06',
    endDate: '2026-12-08',
    subjectId: 6,
    title: 'ديناميكا (٢) — تأسيس وحل كامل',
    subtitle: '5 أبواب + شيت 14 مسألة (عشان قبل امتحانها يوم واحد بس)',
    modeHint: 'full',
  },
  {
    id: 'p1-stat',
    phase: 1,
    phaseLabel: 'المرحلة 1 — معسكر التخصص',
    startDate: '2026-12-09',
    endDate: '2026-12-11',
    subjectId: 2,
    title: 'استاتيكا (٢) — التحليل الاتجاهي ومركز الثقل',
    subtitle: '4 فصول + شيت 167 سؤال هاند ميد + امتحان المنصة',
    modeHint: 'full',
  },
  {
    id: 'p1-elec',
    phase: 1,
    phaseLabel: 'المرحلة 1 — معسكر التخصص',
    startDate: '2026-12-12',
    endDate: '2026-12-14',
    subjectId: 8,
    title: 'كهربية ومغناطيسية وتيار متردد',
    subtitle: 'المذكرتان كاملتان + حل شيت R2033 + امتحان المنصة',
    modeHint: 'full',
  },
  {
    id: 'p1-diffgeo',
    phase: 1,
    phaseLabel: 'المرحلة 1 — معسكر التخصص',
    startDate: '2026-12-15',
    endDate: '2026-12-17',
    subjectId: 11,
    title: 'الهندسة التفاضلية — 3 فصول كاملة',
    subtitle: 'فيديوهات Nora Alaa + حل الشيت + دليل تقفيل د. سيد',
    modeHint: 'full',
  },
  {
    id: 'p1-phil',
    phase: 1,
    phaseLabel: 'المرحلة 1 — معسكر التخصص',
    startDate: '2026-12-18',
    endDate: '2026-12-19',
    subjectId: 7,
    title: 'فلسفة وتاريخ الرياضيات — 10 محاضرات كاملة',
    subtitle: 'الشرح التفاعلي الكامل (١٠ محاضرات) + مسائل الموضع الزائف وضرب الشبكة',
    modeHint: 'full',
  },
  // Phase 2: ماراثون الامتحانات
  {
    id: 'p2-tech',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2026-12-20',
    endDate: '2026-12-21',
    subjectId: 5,
    title: 'تكنولوجيا التعليم والتحول الرقمي',
    subtitle: '6 أبواب + مراجعة ليلة الامتحان + حل 6 امتحانات سابقة + الزتونة + امتحان الميد (الامتحان 12/22)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-micro',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2026-12-22',
    endDate: '2026-12-23',
    subjectId: 3,
    title: 'تدريس مصغر (١)',
    subtitle: 'مراجعة ليلة الامتحان (٣ فيديوهات) + الاسطمبة الذهبية + حل الامتحانين السابقين + الزتونة (الامتحان 12/24)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-ent',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2026-12-24',
    endDate: '2026-12-26',
    subjectId: 4,
    title: 'التعليم وريادة الأعمال',
    subtitle: 'ليالي الامتحان (٣ فيديوهات: امتحان 2025-2026 + أفكار 2024-2025 + الفصل 4 والأفخاخ) + الزتونة (الامتحان 12/27)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-km',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2026-12-27',
    endDate: '2026-12-28',
    subjectId: 1,
    title: 'إدارة المعرفة',
    subtitle: 'ليالي الامتحان (فيديوهين: شرح المقرر المحدد + حل 18 سؤال والأفخاخ) + الزتونة (الامتحان 12/29)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-dyn-rev',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2026-12-29',
    endDate: '2026-12-30',
    subjectId: 6,
    title: 'مراجعة ليلة الامتحان — ديناميكا (٢)',
    subtitle: 'الزتونة + مراجعة شيت الـ 14 مسألة (الامتحان 12/31)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-num',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2026-12-31',
    endDate: '2027-01-02',
    subjectId: 10,
    title: 'مقدمة في نظرية العدد والمنطق',
    subtitle: 'منصة د. محمد حسين + محاضرات المنصة الـ 7 (الامتحان 01/03)',
    modeHint: 'full',
  },
  {
    id: 'p2-stat-rev',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2027-01-03',
    endDate: '2027-01-04',
    subjectId: 2,
    title: 'مراجعة ليلة الامتحان — استاتيكا (٢)',
    subtitle: 'الزتونة + امتحان المنصة 10/10 + أهم مسائل الشيت (الامتحان 01/05)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-ode',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2027-01-05',
    endDate: '2027-01-09',
    subjectId: 9,
    title: 'المعادلات التفاضلية كاملة (4 أيام كاملة)',
    subtitle: 'الـ 5 فصول + شيت د. حسين + تمارين السبورة (الامتحان 01/10)',
    modeHint: 'full',
  },
  {
    id: 'p2-phil-rev',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2027-01-10',
    endDate: '2027-01-11',
    subjectId: 7,
    title: 'مراجعة ليلة الامتحان — فلسفة وتاريخ الرياضيات',
    subtitle: 'زتونة د. طه + امتحان المنصة 10/10 (الامتحان 01/12)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-elec-rev',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2027-01-12',
    endDate: '2027-01-13',
    subjectId: 8,
    title: 'مراجعة ليلة الامتحان — كهربية ومغناطيسية',
    subtitle: 'زتونة د. حسن + امتحان المنصة 10/10 + الشيت (الامتحان 01/14)',
    modeHint: 'rescue',
  },
  {
    id: 'p2-diffgeo-rev',
    phase: 2,
    phaseLabel: 'المرحلة 2 — ماراثون الامتحانات',
    startDate: '2027-01-14',
    endDate: '2027-01-16',
    subjectId: 11,
    title: 'مراجعة ليلة الامتحان — الهندسة التفاضلية',
    subtitle: 'زتونة د. سيد + امتحان المنصة + اختبار 24 أكتوبر (الامتحان 01/17)',
    modeHint: 'rescue',
  },
];

export const FINALS_SUBJECTS: FinalsSubject[] = [
  {
    subjectId: 5,
    name: 'تكنولوجيا التعليم والتحول الرقمي',
    shortName: 'تكنولوجيا التعليم',
    doctor: 'د. إيمان',
    examDate: '2026-12-22',
    category: 'pedagogy',
    totalVideoHours: '3.1 ساعات فيديو (٦ أبواب + مراجعة + ٦ امتحانات)',
    files: [
      f('finals/sub_5/zatouna.pdf', 'زتونة تكنولوجيا التعليم والامتحان (المقرر فقط)', 'zatouna'),
      f('finals/sub_5/midterm_exam.pdf', 'امتحان ميد تكنولوجيا التعليم والتحول الرقمي (10/10)', 'exam'),
    ],
    chapters: [
      {
        id: 'sub5-c1',
        title: 'الباب 1: مقدمة تكنولوجيا التعليم وتطورها',
        summary: 'مفهوم تكنولوجيا التعليم وتطورها التاريخي، أهميتها، وممارساتها وتطبيقات التدريب.',
        lectureIds: [58],
        videos: [
          {
            id: 'sub5-c1-p1',
            title: 'الجزء 1: مقدمة تكنولوجيا التعليم وتطورها',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '13د',
            url: streamUrl(399),
          },
          {
            id: 'sub5-c1-p2',
            title: 'الجزء 2: الأهمية والممارسات والتدريب',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '15د',
            url: streamUrl(667),
          },
        ],
      },
      {
        id: 'sub5-c2',
        title: 'الباب 2: التحول الرقمي واستراتيجياته وأدواته',
        summary: 'مفهوم التحول الرقمي في التعليم، أبعاده، استراتيجياته، الخصائص والتقييم والتحديات.',
        lectureIds: [59],
        videos: [
          {
            id: 'sub5-c2-p1',
            title: 'الجزء 1: مفهوم التحول الرقمي واستراتيجياته',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '13د',
            url: streamUrl(403),
          },
          {
            id: 'sub5-c2-p2',
            title: 'الجزء 2: الخصائص والتقييم والأدوات والتحديات',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '13د',
            url: streamUrl(668),
          },
        ],
      },
      {
        id: 'sub5-c3',
        title: 'الباب 3: المواطنة الرقمية ومحاور ISTE والاستخدام الآمن',
        summary: 'المواطنة الرقمية، محاور ISTE التسعة، الأنواع والمعايير وقواعد الاستخدام الآمن.',
        lectureIds: [60],
        videos: [
          {
            id: 'sub5-c3-p1',
            title: 'الجزء 1: المواطنة الرقمية ومحاور ISTE',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '14د',
            url: streamUrl(395),
          },
          {
            id: 'sub5-c3-p2',
            title: 'الجزء 2: الأنواع والمعايير والاستخدام الآمن',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '14د',
            url: streamUrl(669),
          },
        ],
      },
      {
        id: 'sub5-c4',
        title: 'الباب 4: المستحدثات التكنولوجية والفصول الافتراضية والمقلوب',
        summary: 'المستحدثات التكنولوجية، الكتب الإلكترونية، التعلم المتنقل، الفصول الافتراضية، الفصل المقلوب، والخصائص السبعة.',
        lectureIds: [61],
        videos: [
          {
            id: 'sub5-c4-p1',
            title: 'الجزء 1: المستحدثات والكتب والتعلم المتنقل',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '16د',
            url: streamUrl(405),
          },
          {
            id: 'sub5-c4-p2',
            title: 'الجزء 2: الفصول الافتراضية والمقلوب والخصائص السبعة',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '12د',
            url: streamUrl(670),
          },
        ],
      },
      {
        id: 'sub5-c5',
        title: 'الباب 5: الحوسبة السحابية وسحابة جوجل',
        summary: 'مفهوم الحوسبة السحابية، نماذجها، وتطبيقات سحابة جوجل في المنظومة التعليمية.',
        lectureIds: [62],
        videos: [
          {
            id: 'sub5-c5-p1',
            title: 'الحوسبة السحابية وسحابة جوجل',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '16د',
            url: streamUrl(388),
          },
        ],
      },
      {
        id: 'sub5-c6',
        title: 'الباب 6: الذكاء الاصطناعي وتطبيقاته في التعليم',
        summary: 'تطبيقات الذكاء الاصطناعي في التعليم، أدواته، وأخلاقيات استخدامه في العملية التعليمية.',
        lectureIds: [63],
        videos: [
          {
            id: 'sub5-c6-p1',
            title: 'الذكاء الاصطناعي وتطبيقاته في التعليم',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '16د',
            url: streamUrl(401),
          },
        ],
      },
      {
        id: 'sub5-rev',
        title: 'المراجعة النهائية: معسكر الأسئلة والفخاخ (ليلة الامتحان)',
        summary: 'مراجعة شاملة ليلة الامتحان على المنهج بالكامل: أهم أسئلة الامتحانات والفخاخ المتكررة.',
        lectureIds: [99],
        videos: [
          {
            id: 'sub5-rev-p1',
            title: 'مراجعة ليلة الامتحان — معسكر الأسئلة والفخاخ',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '21د',
            url: streamUrl(671),
          },
        ],
      },
      {
        id: 'sub5-exam-1',
        title: 'حل امتحان سابق: امتحان تكنولوجيا التعليم 2025-2026 (المقرر فقط)',
        summary: 'حل مفصل لأسئلة امتحان تكنولوجيا التعليم والتحول الرقمي (2025-2026 — الأسئلة المقررة فقط) بالخطوات والتوضيح.',
        lectureIds: [102],
        videos: [
          {
            id: 'sub5-exam-1-p1',
            title: 'حل امتحان 2025-2026 (المقرر فقط) — تكنولوجيا التعليم والتحول الرقمي',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '6د',
            url: streamUrl(713),
          },
        ],
      },
      {
        id: 'sub5-exam-2',
        title: 'حل امتحان سابق: امتحان تكنولوجيا التعليم 2024-2025 (المقرر فقط)',
        summary: 'حل مفصل لأسئلة امتحان تكنولوجيا التعليم والتحول الرقمي (2024-2025 — الأسئلة المقررة فقط) بالخطوات والتوضيح.',
        lectureIds: [103],
        videos: [
          {
            id: 'sub5-exam-2-p1',
            title: 'حل امتحان 2024-2025 (المقرر فقط) — تكنولوجيا التعليم والتحول الرقمي',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '7د',
            url: streamUrl(714),
          },
        ],
      },
      {
        id: 'sub5-exam-3',
        title: 'مراجعة مجمعة لباقي الـ 4 امتحانات السابقة (64 سؤال مقرر)',
        summary: 'حل ومراجعة مجمعة للأسئلة المقررة من باقي الامتحانات السابقة الأربعة (64 سؤال) في فيديو واحد.',
        lectureIds: [104],
        videos: [
          {
            id: 'sub5-exam-3-p1',
            title: 'مراجعة مجمعة لباقي الامتحانات السابقة (64 سؤال مقرر)',
            channel: 'سلسلة تكنولوجيا التعليم',
            duration: '12د',
            url: streamUrl(715),
          },
        ],
      },
    ],
  },
  {
    subjectId: 3,
    name: 'تدريس مصغر (١)',
    shortName: 'تدريس مصغر',
    doctor: 'د. عبدالرحمن برعي',
    examDate: '2026-12-24',
    category: 'pedagogy',
    totalVideoHours: '23د مراجعة مركزة (٣ فيديوهات) + 29د اختياري',
    files: [
      f('finals/sub_3/zatouna.pdf', 'زتونة تدريس مصغر ١ (المقرر فقط)', 'zatouna'),
      f('finals/sub_3/golden_template.pdf', 'الاسطمبة الذهبية لتحضير الدرس (د. عبدالرحمن)', 'guide'),
      f('finals/sub_3/platform_exam.pdf', 'امتحان المنصة — تدريس مصغر 1 (10/10)', 'exam'),
    ],
    chapters: [
      {
        id: 'sub3-c1',
        title: 'الإطار النظري والتخطيط (lec1–lec3)',
        summary: 'الـ 3 أسس، 8 خطوات، 4–10 طلاب، 5–15د + تحليل المحتوى وأهداف بلوم الـ 6 واستراتيجيات التدريس.',
        lectureIds: [47, 48, 49],
        videos: [
          {
            id: 'sub3-v1',
            title: 'الإطار النظري للتدريس المصغر',
            channel: 'فيديو سريع اختياري',
            duration: '20د',
            url: 'https://www.youtube.com/watch?v=JWxqb9YBlrU',
            isOptional: true,
          },
          {
            id: 'sub3-v2',
            title: 'مهارة التخطيط',
            channel: 'فيديو سريع اختياري',
            duration: '9د',
            url: 'https://www.youtube.com/watch?v=TAG_uyvT2pI',
            isOptional: true,
          },
        ],
      },
      {
        id: 'sub3-c2',
        title: 'المهارات التنفيذية الـ 8 (lec4–lec11)',
        summary: 'التهيئة، الوسائل، الشرح (50 كلمة/د)، التواصل ونموذج فلاندرز، الأسئلة (5–10 ثوانٍ)، التعزيز، إدارة الصف، الغلق.',
        lectureIds: [50, 51, 52, 53, 54, 55, 56, 57],
        videos: [],
      },
      {
        id: 'sub3-rev',
        title: 'المراجعة النهائية وحل الامتحانين السابقين (ليلة الامتحان)',
        summary: 'مراجعة شاملة مركزة على س1 و س2 والبطاقات، س3 الاسطمبة الذهبية لتحضير الدرس، وحل الامتحانين السابقين بالكامل.',
        lectureIds: [105, 106, 107],
        videos: [
          {
            id: 'sub3-rev-p1',
            title: 'الفيديو الأول: س1 و س2 وبطاقات الملاحظة',
            channel: 'سلسلة تدريس مصغر',
            duration: '9د',
            url: streamUrl(716),
          },
          {
            id: 'sub3-rev-p2',
            title: 'الفيديو الثاني: س3 الاسطمبة الذهبية لتحضير الدرس',
            channel: 'سلسلة تدريس مصغر',
            duration: '6د',
            url: streamUrl(717),
          },
          {
            id: 'sub3-rev-p3',
            title: 'الفيديو الثالث: حل الامتحانين السابقين بالكامل',
            channel: 'سلسلة تدريس مصغر',
            duration: '8د',
            url: streamUrl(718),
          },
        ],
      },
    ],
  },
  {
    subjectId: 4,
    name: 'التعليم وريادة الأعمال',
    shortName: 'ريادة الأعمال',
    doctor: 'د. مروة ود. وليد',
    examDate: '2026-12-27',
    category: 'pedagogy',
    totalVideoHours: '34د مراجعة مركزة (٣ فيديوهات)',
    files: [
      f('finals/sub_4/zatouna.pdf', 'زتونة التعليم وريادة الأعمال (أول 4 فصول)', 'zatouna'),
      f('finals/sub_4/platform_exam.pdf', 'امتحان المنصة — د. وليد (15/15 بالشرح)', 'exam'),
      f('finals/sub_4/task_waleed_instapag.pdf', 'تكليف د. وليد (انستاباج)', 'sheet'),
      f('finals/sub_4/activity_marwa_1.jpg', 'نشاط د. مروة — التربية والتعليم', 'sheet'),
      f('finals/sub_4/activity_marwa_2.jpg', 'نشاط د. مروة — أسباب اختلاف مفهوم التربية', 'sheet'),
    ],
    chapters: [
      {
        id: 'sub4-c1',
        title: 'الفصل 1 و 2 (د. مروة): ماهية التربية ومؤسساتها',
        summary: 'الخصائص والوظائف والأنماط + مؤسسات التربية (المدرسة "صاهرة"، الأسرة، الرفاق، العبادة، الإعلام).',
        lectureIds: [3, 92, 93, 94],
        videos: [],
      },
      {
        id: 'sub4-c2',
        title: 'الفصل 3 (د. وليد — مؤكد في الامتحان): ريادة الأعمال والنماذج',
        summary: 'خصائص رائد الأعمال، الـ 6 أبعاد + نموذج بيلتون وكمنج (مرحلة التقييم مهمة جداً) + نموذج هيت (المدخلات والعمليات والمخرجات).',
        lectureIds: [4, 95, 96, 97],
        videos: [],
        trapNote: 'ركز جداً على مرحلة التقييم في نموذج بيلتون وكمنج + المدخلات والعمليات والمخرجات في نموذج هيت.',
      },
      {
        id: 'sub4-c3',
        title: 'الفصل 4 و 5: الاتجاهات المعاصرة وسوق العمل المصري',
        summary: 'حاضنات الأعمال، حدائق التكنولوجيا، التجارب الدولية + سوق العمل المصري وأنواع البطالة الـ 9.',
        videos: [],
      },
      {
        id: 'sub4-rev',
        title: 'ليالي الامتحان: حل الامتحانات السابقة والفصل الرابع والأفخاخ',
        summary: 'حل امتحان 2025-2026، أفكار 2024-2025 وامتحان المنصة، والفصل الرابع وأهم الأفخاخ المتوقعة.',
        lectureIds: [108, 109, 110],
        videos: [
          {
            id: 'sub4-rev-p1',
            title: 'الفيديو الأول: حل امتحان 2025-2026',
            channel: 'سلسلة التعليم وريادة الأعمال',
            duration: '16د',
            url: streamUrl(720),
          },
          {
            id: 'sub4-rev-p2',
            title: 'الفيديو الثاني: أفكار 2024-2025 وامتحان المنصة',
            channel: 'سلسلة التعليم وريادة الأعمال',
            duration: '10د',
            url: streamUrl(722),
          },
          {
            id: 'sub4-rev-p3',
            title: 'الفيديو الثالث: الفصل الرابع والأفخاخ المتوقعة',
            channel: 'سلسلة التعليم وريادة الأعمال',
            duration: '8د',
            url: streamUrl(723),
          },
        ],
      },
    ],
  },
  {
    subjectId: 1,
    name: 'إدارة المعرفة',
    shortName: 'إدارة المعرفة',
    doctor: 'د. عزام',
    examDate: '2026-12-29',
    category: 'pedagogy',
    totalVideoHours: 'ساعة و33د (5 فيديوهات شاملة)',
    bookAlerts: ['تم تحديث الكتاب والزتونة الشاملة لنسخة 2026 (6 فصول كاملة)، وإرفاق ورقة الإنقاذ بفيديو كبسولة الإنقاذ.'],
    files: [
      f('finals/sub_1/zatouna_2026.pdf', 'الزتونة الشاملة — إدارة المعرفة 2026 (6 فصول كاملة — 6 صفحات)', 'zatouna'),
      f('finals/sub_1/rescue_notebook_2026.pdf', 'ورقة إنقاذ: أمثلة الكشكول الحرفية (مرفق فيديو كبسولة الإنقاذ — 3 صفحات)', 'guide'),
      f('finals/sub_1/assignments.pdf', 'تكليفات إدارة المعرفة الأربعة (د. عزام)', 'sheet'),
    ],
    chapters: [
      {
        id: 'sub1-c1',
        title: 'الفصل 1 و 2: النشأة والمفهوم ومداخل إدارة المعرفة وعملياتها',
        pages: 'ص 3–53',
        summary: 'التطور التاريخي، مفهوم المعرفة وتصنيفاتها، مداخل إدارة المعرفة وعملياتها.',
        lectureIds: [19],
        videos: [],
      },
      {
        id: 'sub1-c2',
        title: 'الفصل 3 و 4: النماذج والإستراتيجيات وتطبيقها في المنظومة المدرسية',
        pages: 'ص 54–83',
        summary: 'نماذج إدارة المعرفة وإستراتيجياتها، وتطبيق إدارة المعرفة في المنظومة المدرسية.',
        videos: [],
      },
      {
        id: 'sub1-c3',
        title: 'الفصل 5 و 6: مثلث المعرفة والاتجاهات الحديثة في إدارة المعرفة',
        pages: 'ص 88–119',
        summary: 'الفصلان المضافان في نسخة كتاب 2026: مثلث المعرفة والاتجاهات الحديثة في إدارة المعرفة.',
        videos: [],
      },
      {
        id: 'sub1-rev',
        title: 'ليالي الامتحان: شرح منهج 2026 والمراجعة السريعة وكبسولة الإنقاذ وحل امتحان 2024–2025 والاختبارات التفاعلية',
        summary: 'شرح منهج إدارة المعرفة 2026 (الجزء الأول والثاني) + المراجعة السريعة + كبسولة الإنقاذ (5 دقائق) + حل امتحان 2024–2025 + 4 اختبارات تفاعلية (118 سؤال).',
        lectureIds: [111, 122, 123, 128, 112, 124, 126, 127, 125],
        videos: [
          {
            id: 'sub1-rev-p1',
            title: 'شرح إدارة المعرفة 2026 — الجزء الأول',
            channel: 'سلسلة إدارة المعرفة',
            duration: '25د',
            url: streamUrl(737),
          },
          {
            id: 'sub1-rev-p2',
            title: 'شرح إدارة المعرفة 2026 — الجزء الثاني',
            channel: 'سلسلة إدارة المعرفة',
            duration: '24د',
            url: streamUrl(738),
          },
          {
            id: 'sub1-rev-fast',
            title: 'المراجعة السريعة — إدارة المعرفة 2026',
            channel: 'سلسلة إدارة المعرفة',
            duration: '18د',
            url: streamUrl(739),
          },
          {
            id: 'sub1-rev-rescue',
            title: 'كبسولة الإنقاذ — أمثلة الكشكول الحرفية',
            channel: 'سلسلة إدارة المعرفة',
            duration: '5د',
            url: streamUrl(744),
          },
          {
            id: 'sub1-rev-exam2025',
            title: 'حل امتحان إدارة المعرفة 2024–2025',
            channel: 'سلسلة إدارة المعرفة',
            duration: '21د',
            url: streamUrl(726),
          },
        ],
      },
    ],
  },
  {
    subjectId: 6,
    name: 'ديناميكا (٢)',
    shortName: 'ديناميكا 2',
    doctor: 'د. مروة ذكري',
    examDate: '2026-12-31',
    category: 'specialty',
    totalVideoHours: '~5 ساعات',
    bookAlerts: ['ص 29 في الكتاب مقلوبة 180°.', 'انتبه لتصحيح خطوة مثال 3 ص 135.'],
    files: [
      f('finals/sub_6/zatouna.pdf', 'زتونة د. مروة والامتحان — ديناميكا 2', 'zatouna'),
      f('finals/sub_6/sheet_ch1_ch2.pdf', 'شيت مسائل الديناميكا — 14 مسألة محلولة (الميدتيرم)', 'sheet'),
    ],
    chapters: [
      {
        id: 'sub6-c1',
        title: 'الباب 1: الإحداثيات القطبية (السرعة والعجلة ومعادلة المسار)',
        pages: 'ص 1–20',
        summary: 'مركبات السرعة والعجلة القطبية والمستعرضة ومعادلة المسار.',
        lectureIds: [15, 13],
        videos: [
          {
            id: 'sub6-v1',
            title: 'الإحداثيات القطبية — شرح مركز',
            channel: 'أ.د. محمد الأشهب',
            duration: '20د',
            url: 'https://www.youtube.com/watch?v=RuEYp05VlDY',
          },
          {
            id: 'sub6-v2',
            title: 'الإحداثيات القطبية ومسائلها',
            channel: 'م. عمرو النظامي',
            duration: '46د',
            url: 'https://www.youtube.com/watch?v=WJQpFbh9qys',
          },
        ],
      },
      {
        id: 'sub6-c2',
        title: 'الباب 2: الإحداثيات الذاتية والسيكلويد',
        pages: 'ص 21–45',
        summary: 'السرعة والعجلة المماسية والعمودية + السيكلويد من الكتاب (ص 33–42).',
        lectureIds: [22],
        trapNote: 'تنبيه: ص 29 في الكتاب مقلوبة 180°.',
        videos: [
          {
            id: 'sub6-v3',
            title: 'الإحداثيات الذاتية',
            channel: 'م. عمرو النظامي',
            duration: '46د',
            url: 'https://www.youtube.com/watch?v=-gynP0jrvww',
          },
          {
            id: 'sub6-v4',
            title: 'بديل سريع — الإحداثيات الذاتية',
            channel: 'Elaxlans',
            duration: '33د',
            url: 'https://www.youtube.com/watch?v=9pcqERfKoXw',
            isOptional: true,
          },
        ],
      },
      {
        id: 'sub6-c3',
        title: 'الباب 3: المسارات المركزية والقبا والاستقرار',
        pages: 'ص 46–81',
        summary: 'معادلة بينيه، القوة المركزية، القبا، وشروط الاستقرار.',
        lectureIds: [76],
        videos: [
          {
            id: 'sub6-v5',
            title: 'المسارات المركزية',
            channel: 'م. عمرو النظامي',
            duration: '46د',
            url: 'https://www.youtube.com/watch?v=zM46J1mnQ-0',
          },
          {
            id: 'sub6-v6',
            title: 'المسارات المركزية والقبا والاستقرار',
            channel: 'أ.د. محمد عبداللاه',
            duration: '64د',
            url: 'https://www.youtube.com/watch?v=d8tX7OHZpv4',
          },
        ],
      },
      {
        id: 'sub6-c4',
        title: 'الباب 4: عزم القصور الذاتي ونظريات المحاور',
        pages: 'ص 82–124',
        summary: 'مشترك مع استاتيكا 2 — نظريات المحاور المتوازية والمتعامدة.',
        lectureIds: [84],
        videos: [
          {
            id: 'sub6-v7',
            title: 'عزم القصور الذاتي بالكامل (مشترك مع استاتيكا 2)',
            channel: 'د. م. محمد حشمت',
            duration: '88د',
            url: 'https://www.youtube.com/watch?v=O-b1m0Dt7bI',
          },
        ],
      },
      {
        id: 'sub6-c5',
        title: 'الباب 5: الحركة المستوية للجسم الجاسئ والتدحرج',
        pages: 'ص 125–135',
        summary: 'معادلات حركة الجسم الجاسئ والتدحرج بدون انزلاق.',
        lectureIds: [86],
        trapNote: 'انتبه لتصحيح خطوة مثال 3 ص 135.',
        videos: [
          {
            id: 'sub6-v8',
            title: 'الحركة المستوية لجسم جاسئ',
            channel: 'Mr. Youssef Mahmoud',
            duration: '46د',
            url: 'https://www.youtube.com/watch?v=f8ViaBaeJpA',
          },
        ],
      },
    ],
  },
  {
    subjectId: 10,
    name: 'مقدمة في نظرية العدد والمنطق',
    shortName: 'نظرية العدد والمنطق',
    doctor: 'د. محمد حسين',
    examDate: '2027-01-03',
    category: 'specialty',
    isExternalPlatform: true,
    externalPlatformNote:
      'هذه المادة لها منصة خاصة بدكتور محمد حسين عليها الفيديوهات والشيتات المعتمدة — بالإضافة للمحاضرات الـ 7 الموجودة هنا على المنصة.',
    files: [],
    chapters: [
      {
        id: 'sub10-c1',
        title: 'محاضرات المنصة (7 محاضرات) + منصة د. محمد حسين',
        summary: 'تابع الفيديوهات والشيتات على منصة الدكتور، وراجع المحاضرات والملخصات والكويزات الموجودة على المنصة.',
        lectureIds: [16, 17, 33, 46, 74, 83, 89],
        videos: [],
      },
    ],
  },
  {
    subjectId: 2,
    name: 'استاتيكا (٢) — التحليل الاتجاهي ومركز الثقل',
    shortName: 'استاتيكا 2',
    doctor: 'د. آية',
    examDate: '2027-01-05',
    category: 'specialty',
    totalVideoHours: '4.4 ساعات',
    bookAlerts: ['في مسائل عزم القصور الذاتي انتبه إن طول السلك 2a والمستطيل 2a×2b.'],
    files: [
      f('finals/sub_2/zatouna.pdf', 'زتونة د. آية والامتحان — استاتيكا 2', 'zatouna'),
      f('finals/sub_2/platform_exam.pdf', 'امتحان المنصة — استاتيكا 2 (10/10 بالخطوات)', 'exam'),
      f('finals/sub_2/sheet_solved.pdf', 'شيت استاتيكا 2 بالحل هاند ميد (167 سؤال)', 'sheet'),
    ],
    chapters: [
      {
        id: 'sub2-c1',
        title: 'الفصل 1: التحليل الاتجاهي + الإحداثيات الأسطوانية والكروية',
        pages: 'ص 8–26',
        summary: 'الانحدار والتباعد والالتفاف والتحويل بين الإحداثيات.',
        lectureIds: [18, 34],
        videos: [
          {
            id: 'sub2-v1',
            title: 'التحليل الاتجاهي والإحداثيات الأسطوانية والكروية',
            channel: 'Morsi Hamed',
            duration: '72د',
            url: 'https://www.youtube.com/watch?v=kDtkUid_D74',
          },
        ],
      },
      {
        id: 'sub2-c2',
        title: 'الفصل 2: التكامل الخطي والسطحي والحجمي',
        pages: 'ص 27–56',
        summary: 'حساب التكاملات الخطية والسطحية والحجمية في المجالات المتجهة.',
        lectureIds: [35],
        videos: [
          {
            id: 'sub2-v2',
            title: 'التكامل الخطي',
            channel: 'Daily value',
            duration: '31د',
            url: 'https://www.youtube.com/watch?v=zQN9DDY4CJM',
          },
          {
            id: 'sub2-v3',
            title: 'التكامل السطحي',
            channel: 'متعة الرياضيات والفيزياء',
            duration: '45د',
            url: 'https://www.youtube.com/watch?v=iGCVQHIRQUk',
          },
        ],
      },
      {
        id: 'sub2-c3',
        title: 'الفصل 3: نظريات جرين، جاوس، ستوكس',
        pages: 'ص 57–80',
        summary: 'التطبيق المباشر لنظريات التكامل الثلاث الكبرى.',
        lectureIds: [78, 79],
        videos: [
          {
            id: 'sub2-v4',
            title: "Green's Theorem",
            channel: 'Khaled Abdelgaber',
            duration: '21د',
            url: 'https://www.youtube.com/watch?v=2UqxMM-yHjs',
          },
          {
            id: 'sub2-v5',
            title: 'Gauss Divergence Theorem',
            channel: 'Khaled Abdelgaber',
            duration: '19د',
            url: 'https://www.youtube.com/watch?v=DTUykhGPZKQ',
          },
          {
            id: 'sub2-v6',
            title: "Stokes' Theorem",
            channel: 'Khaled Abdelgaber',
            duration: '19د',
            url: 'https://www.youtube.com/watch?v=jUnWQ4U97A8',
          },
        ],
      },
      {
        id: 'sub2-c4',
        title: 'الفصل 4: عزم القصور الذاتي (الشيت 1–15) + مركز الثقل',
        summary: 'مشترك مع ديناميكا 2 + حساب مركز الثقل للأجسام المختلفة.',
        lectureIds: [80],
        trapNote: 'انتبه في الشيت إن طول السلك 2a والمستطيل 2a×2b.',
        videos: [
          {
            id: 'sub2-v7',
            title: 'عزم القصور الذاتي (مشترك مع ديناميكا 2)',
            channel: 'د. م. محمد حشمت',
            duration: '88د',
            url: 'https://www.youtube.com/watch?v=O-b1m0Dt7bI',
          },
          {
            id: 'sub2-v8',
            title: 'Center of mass & centroid',
            channel: 'شرح مركز الثقل',
            duration: '57د',
            url: 'https://www.youtube.com/watch?v=vZxpRUWU-kE',
          },
        ],
      },
    ],
  },
  {
    subjectId: 9,
    name: 'المعادلات التفاضلية',
    shortName: 'المعادلات التفاضلية',
    doctor: 'د. حسين الصيفي',
    examDate: '2027-01-10',
    category: 'specialty',
    totalVideoHours: '6.7 ساعات',
    bookAlerts: ['فوّت فيديو 8 في قائمة إسماعيل أبو الرب.', 'فوّت الفيديوهات 11 و 14–15 وذاكر المؤثرات العكسية من الكتاب.'],
    files: [
      f('finals/sub_9/zatouna.pdf', 'زتونة د. حسين والامتحان — المعادلات التفاضلية', 'zatouna'),
      f('finals/sub_9/sheet_solved.pdf', 'حل شيت المعادلات التفاضلية (مرتب)', 'sheet'),
      f('finals/sub_9/board_exercises.pdf', 'تمارين محلولة د. حسين من السبورة', 'sheet'),
    ],
    chapters: [
      {
        id: 'sub9-c1',
        title: '§1: المقدمة + الرتبة والدرجة + حذف الثوابت',
        summary: 'تكوين المعادلة التفاضلية وتحديد الرتبة والدرجة.',
        lectureIds: [21],
        videos: [
          {
            id: 'sub9-v1',
            title: 'قائمة §1 كاملة (4 فيديوهات)',
            channel: 'م. أشرف أحمد',
            duration: '114د',
            url: 'https://youtube.com/playlist?list=PLZbRc8hefxN5zYSbvA3nMDypbEhFSb1-c',
          },
        ],
      },
      {
        id: 'sub9-c2',
        title: '§2: الرتبة الأولى والدرجة الأولى',
        summary: 'فصل المتغيرات، المتجانسة، التامة، الخطية، وبرنولي.',
        lectureIds: [24, 25],
        trapNote: '⏭️ فوّت فيديو 8 في القائمة.',
        videos: [
          {
            id: 'sub9-v2',
            title: 'فيديوهات 1 ← 7 (الرتبة الأولى والدرجة الأولى)',
            channel: 'إسماعيل أبو الرب',
            duration: '130د',
            url: 'https://www.youtube.com/playlist?list=PL4LrVAImlNZQGi5r-pVNvRoNPPn6ybV2k',
            note: 'فوّت فيديو 8',
          },
        ],
      },
      {
        id: 'sub9-c3',
        title: '§3: الرتبة الأولى والدرجات العليا',
        summary: 'المعادلات القابلة للحل في p أو في x أو في y ومعادلة كليرو.',
        lectureIds: [44],
        videos: [
          {
            id: 'sub9-v3',
            title: 'المعادلات القابلة للحل في p',
            channel: 'مستر علي صلاح',
            duration: '30د',
            url: 'https://www.youtube.com/watch?v=pvp8i67MB2k',
          },
          {
            id: 'sub9-v4',
            title: 'المعادلات القابلة للحل في x و y',
            channel: 'مستر علي صلاح',
            duration: '14د',
            url: 'https://www.youtube.com/watch?v=mjJ3ULwSLZ4',
          },
        ],
      },
      {
        id: 'sub9-c4',
        title: '§4 و §5: الرتبة الثانية (معاملات ثابتة) + الشروط الابتدائية والحدية',
        pages: '§5: ص 67–70',
        summary: 'فيديوهات 9، 10، 12، 13 + طريقة المؤثرات العكسية من الكتاب + آخر 4 صفحات للشروط.',
        lectureIds: [45, 77],
        trapNote: '⏭️ فوّت فيديوهات 11 و 14–15.',
        videos: [
          {
            id: 'sub9-v5',
            title: 'فيديوهات 9، 10، 12، 13 (الرتبة الثانية)',
            channel: 'إسماعيل أبو الرب',
            duration: '116د',
            url: 'https://www.youtube.com/playlist?list=PL4LrVAImlNZQGi5r-pVNvRoNPPn6ybV2k',
            note: 'شاهد 9، 10، 12، 13 فقط',
          },
        ],
      },
    ],
  },
  {
    subjectId: 7,
    name: 'فلسفة وتاريخ الرياضيات',
    shortName: 'فلسفة وتاريخ الرياضيات',
    doctor: 'د. طه إبراهيم',
    examDate: '2027-01-12',
    category: 'specialty',
    chapterUnit: 'محاضرة',
    totalVideoHours: '7.7 ساعات فيديو (١٠ محاضرات + مراجعة ليلة الامتحان)',
    bookAlerts: [
      '✨ متاح الآن: مراجعة ليلة الامتحان الشاملة (٤ أجزاء · ٦١ دقيقة) + ملخص ليلة الامتحان وبنك ١٧٠ سؤال MCQ في ملفات الإنقاذ!',
      'بصمة د. طه: أسئلة MCQ موقفية وتفاصيل دقيقة + مسائل مباشرة (روماني، موضع زائف، كسور وحدة، ضرب شبكة).',
    ],
    files: [
      f('finals/sub_7/exam_night_summary.pdf', 'ملخص ليلة الامتحان وبنك ١٧٠ سؤال MCQ — فلسفة وتاريخ الرياضيات', 'zatouna'),
      f('finals/sub_7/zatouna.pdf', 'زتونة د. طه والامتحان — فلسفة وتاريخ الرياضيات', 'zatouna'),
      f('finals/sub_7/platform_exam.pdf', 'امتحان المنصة — فلسفة وتاريخ الرياضيات (10/10)', 'exam'),
    ],
    chapters: [
      {
        id: 'sub7-l1',
        title: 'المحاضرة 1: فلسفة الرياضيات وبنيتها',
        pages: 'المذاهب والنسق والقيم التربوية',
        summary: 'المذاهب الأربعة (الحدسية، المنطقية، الشكلية، البنائية)، النسق الرياضي (المعرّفات واللامعرّفات والمسلّمات)، والقيم التربوية الـ ٨.',
        lectureIds: [9],
        videos: [
          {
            id: 'sub7-l1-p1',
            title: 'الجزء 1: فلسفة الرياضيات وبنيتها',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '13د',
            url: streamUrl(152),
          },
          {
            id: 'sub7-l1-p2',
            title: 'الجزء 2: تاريخ الرياضيات والمسائل',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(658),
          },
        ],
      },
      {
        id: 'sub7-l2',
        title: 'المحاضرة 2: أنظمة العد القديمة وحساب الجمل',
        pages: 'المصري · البابلي · الروماني · الإغريقي · الجُمّل',
        summary: 'نشأة العد، النظام المصري الهيروغليفي، البابلي الستيني (القاعدة ٦٠)، الأرقام الرومانية، الإغريقية، وحساب الجُمل عند العرب + مسائل التحويل.',
        lectureIds: [10],
        videos: [
          {
            id: 'sub7-l2-p1',
            title: 'الجزء 1: نشأة العد والنظام المصري',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '12د',
            url: streamUrl(170),
          },
          {
            id: 'sub7-l2-p2',
            title: 'الجزء 2: الرافدين والرومان والإغريق',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '18د',
            url: streamUrl(659),
          },
          {
            id: 'sub7-l2-p3',
            title: 'الجزء 3: العرب وحساب الجمل والمسائل',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '19د',
            url: streamUrl(660),
          },
          {
            id: 'sub7-v1',
            title: 'النظام البابلي الستيني (شرح إضافي)',
            channel: 'قناة أنا حر',
            duration: '18د',
            url: 'https://www.youtube.com/watch?v=82prRQlacQ0',
            isOptional: true,
          },
        ],
      },
      {
        id: 'sub7-l3',
        title: 'المحاضرة 3: الحساب والكسور المصرية (رايند وموسكو وعين حورس)',
        pages: 'بردية رايند · كسور الوحدة · المضاعفة والتنصيف',
        summary: 'بردية رايند وموسكو، كسور الوحدة وكسور عين حورس، القانون الرابع وشيت الكسور، والجمع والضرب والقسمة بالطريقة المصرية.',
        lectureIds: [11],
        videos: [
          {
            id: 'sub7-l3-p1',
            title: 'الجزء 1: بردية رايند وبردية موسكو',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '11د',
            url: streamUrl(141),
          },
          {
            id: 'sub7-l3-p2',
            title: 'الجزء 2: كسور الوحدة وعين حورس',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '12د',
            url: streamUrl(661),
          },
          {
            id: 'sub7-l3-p3',
            title: 'الجزء 3: القانون الرابع وشيت الكسور',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '12د',
            url: streamUrl(662),
          },
          {
            id: 'sub7-l3-p4',
            title: 'الجزء 4: الجمع والضرب والقسمة المصرية',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '11د',
            url: streamUrl(663),
          },
          {
            id: 'sub7-l3-p5',
            title: 'الجزء 5: حل شيت الضرب والقسمة',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '15د',
            url: streamUrl(664),
          },
        ],
      },
      {
        id: 'sub7-l4',
        title: 'المحاضرة 4: الجبر المصري (الكومة والموضع الزائف والسبع منازل)',
        pages: 'طريقة الكومة · الموضع الزائف · مسألة السبع منازل',
        summary: 'حل معادلات الدرجة الأولى بطريقة الموضع الزائف (الكومة)، معادلات الدرجة الثانية، مسألة السبع منازل (مجموع المتتالية الهندسية)، ومسألة المية رغيف.',
        lectureIds: [23],
        videos: [
          {
            id: 'sub7-l4-p1',
            title: 'الجزء 1: مسائل الكومة والموضع الزائف',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(121),
          },
          {
            id: 'sub7-l4-p2',
            title: 'الجزء 2: الدرجة الثانية ومسألة السبع منازل',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(665),
          },
          {
            id: 'sub7-l4-p3',
            title: 'الجزء 3: مسائل الشيت والمية رغيف',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '15د',
            url: streamUrl(666),
          },
        ],
      },
      {
        id: 'sub7-l5',
        title: 'المحاضرة 5: الهندسة المصرية وحجم الهرم الناقص ودائرة أحمس',
        pages: 'هرم سقارة · دائرة أحمس · الهرم الناقص · حبل فيثاغورس',
        summary: 'هرم سقارة والذراع الملكي، تقريب مساحة الدائرة عند أحمس، حجم الهرم الناقص، والمجسمات وحبل فيثاغورس.',
        lectureIds: [71],
        videos: [
          {
            id: 'sub7-l5-p1',
            title: 'الجزء 1: هرم سقارة والذراع الملكي',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '15د',
            url: streamUrl(693),
          },
          {
            id: 'sub7-l5-p2',
            title: 'الجزء 2: دائرة أحمس والهرم الناقص',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '15د',
            url: streamUrl(694),
          },
          {
            id: 'sub7-l5-p3',
            title: 'الجزء 3: المجسمات وحبل فيثاغورس',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '11د',
            url: streamUrl(695),
          },
        ],
      },
      {
        id: 'sub7-l6',
        title: 'المحاضرة 6: تصنيف الأعداد ورموز الجبر في الحضارة الإسلامية',
        pages: 'تصنيف البوزجاني · الجذور · رموز القلصادي',
        summary: 'تصنيف الأعداد عند البوزجاني، الصفر والكسور وقوانين الجذور، الجذر التربيعي والتكعيبي، ورموز القلصادي.',
        lectureIds: [72],
        videos: [
          {
            id: 'sub7-l6-p1',
            title: 'الجزء 1: الأعداد وتصنيف البوزجاني',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '16د',
            url: streamUrl(696),
          },
          {
            id: 'sub7-l6-p2',
            title: 'الجزء 2: الصفر والكسور وقوانين الجذور',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '16د',
            url: streamUrl(697),
          },
          {
            id: 'sub7-l6-p3',
            title: 'الجزء 3: الجذر التربيعي بالخوارزمي والحصار',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '18د',
            url: streamUrl(698),
          },
          {
            id: 'sub7-l6-p4',
            title: 'الجزء 4: الجذر التكعيبي ورموز القلصادي',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(699),
          },
        ],
      },
      {
        id: 'sub7-l7',
        title: 'المحاضرة 7: العمليات الحسابية وضرب الشبكة في الحضارة الإسلامية',
        pages: 'الجمع والطرح من اليسار · ضرب الشبكة · القسمة',
        summary: 'الرموز والعمليات الحسابية عند العرب، الطرح من اليسار، طريقة ضرب الشبكة بالرسم، والقسمة.',
        lectureIds: [75],
        videos: [
          {
            id: 'sub7-l7-p1',
            title: 'الجزء 1: الرموز والجمع والطرح عند العرب',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '17د',
            url: streamUrl(700),
          },
          {
            id: 'sub7-l7-p2',
            title: 'الجزء 2: الطرح من اليسار والضرب والقسمة',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(701),
          },
        ],
      },
      {
        id: 'sub7-l8',
        title: 'المحاضرة 8: الجبر في الحضارة العربية والإسلامية والمربعات السحرية',
        pages: 'المعادلات الست · إكمال المربع · المربعات السحرية',
        summary: 'القسمة ومعادلات الخوارزمي الست، الحل الهندسي بإكمال المربع، الكاشي، والمربعات السحرية ٣×٣ و٤×٤.',
        lectureIds: [90],
        videos: [
          {
            id: 'sub7-l8-p1',
            title: 'الجزء 1: القسمة والجبر والمعادلات الستة',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '16د',
            url: streamUrl(702),
          },
          {
            id: 'sub7-l8-p2',
            title: 'الجزء 2: الحل الهندسي والكاشي والمربعات السحرية',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(703),
          },
        ],
      },
      {
        id: 'sub7-l9',
        title: 'المحاضرة 9: الهندسة في الحضارة العربية والإسلامية',
        pages: 'مقالات إقليدس · هيرون · الكرخي · ابن الهيثم',
        summary: 'الهندسة في الحضارة الإسلامية، مقالات إقليدس، قاعدة هيرون وقانون الكرخي، وإسهامات ابن الهيثم والحيل والعمارة.',
        lectureIds: [91],
        videos: [
          {
            id: 'sub7-l9-p1',
            title: 'الجزء 1: الهندسة وإقليدس وهيرون والكرخي',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '16د',
            url: streamUrl(704),
          },
          {
            id: 'sub7-l9-p2',
            title: 'الجزء 2: التدريبات وابن الهيثم والحيل والعمارة',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(705),
          },
        ],
      },
      {
        id: 'sub7-l10',
        title: 'المحاضرة 10: الرياضيات في العصور الوسطى والحديثة',
        pages: 'رموز العمليات (+,−,×,÷,=,∞,√,∫) · الضرب التصالبي · قسمة جربرت',
        summary: 'تاريخ مخترعي رموز العمليات الرياضية الحديثة، الضرب التصالبي، وقسمة جربرت.',
        lectureIds: [100],
        videos: [
          {
            id: 'sub7-l10-p1',
            title: 'الجزء 1: رموز العمليات الرياضية',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '15د',
            url: streamUrl(706),
          },
          {
            id: 'sub7-l10-p2',
            title: 'الجزء 2: الضرب التصالبي وقسمة جربرت',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '13د',
            url: streamUrl(707),
          },
        ],
      },
      {
        id: 'sub7-rev',
        title: 'المراجعة النهائية: ليلة الامتحان الشاملة (١٦ محور + ١٧٠ سؤال MCQ)',
        pages: 'جميع المحاور الـ ١٦ + ١١ فخ امتحاني',
        summary: 'مراجعة شاملة للمنهج كله: طبيعة الرياضيات، أنظمة العد، الكسور والجبر والهندسة المصرية، الجذور والخوارزمي والرموز الحديثة، وأهم ١١ فخ في أسئلة د. طه.',
        lectureIds: [101],
        trapNote: 'ركز على الفخاخ الـ ١١ في الجزء الرابع وبنك الـ ١٧٠ سؤال MCQ في ملخص ليلة الامتحان.',
        videos: [
          {
            id: 'sub7-rev-p1',
            title: 'الجزء 1: طبيعة الرياضيات وأنظمة العد والجمل (المحاور ١–٥)',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '14د',
            url: streamUrl(708),
          },
          {
            id: 'sub7-rev-p2',
            title: 'الجزء 2: الكسور والجبر والهندسة المصرية (المحاور ٦–٨)',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '16د',
            url: streamUrl(709),
          },
          {
            id: 'sub7-rev-p3',
            title: 'الجزء 3: الهرم الناقص والجذور والعمليات (المحاور ٩–١٢)',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '16د',
            url: streamUrl(710),
          },
          {
            id: 'sub7-rev-p4',
            title: 'الجزء 4: الخوارزمي والهندسة والرموز والفخاخ الـ ١١ (المحاور ١٣–١٦)',
            channel: 'سلسلة فلسفة وتاريخ الرياضيات',
            duration: '16د',
            url: streamUrl(711),
          },
        ],
      },
    ],
  },
  {
    subjectId: 8,
    name: 'كهربية ومغناطيسية وتيار متردد',
    shortName: 'كهربية ومغناطيسية',
    doctor: 'د. حسن سيد',
    examDate: '2027-01-14',
    category: 'specialty',
    totalVideoHours: '6.5 ساعات',
    files: [
      f('finals/sub_8/zatouna.pdf', 'زتونة د. حسن والامتحان — كهربية ومغناطيسية', 'zatouna'),
      f('finals/sub_8/platform_exam.pdf', 'امتحان المنصة — كهربية ومغناطيسية (10/10)', 'exam'),
      f('finals/sub_8/sheet_solved.pdf', 'حل شيت الكهربية والمغناطيسية (R2033)', 'sheet'),
      f('finals/sub_8/sheet_direct.pdf', 'شيت الكهربية للنقل المباشر (R2033)', 'sheet'),
    ],
    chapters: [
      {
        id: 'sub8-c1',
        title: 'المذكرة 1 (فصل 1 و 2): كولوم والمجال الكهربي وقانون جاوس',
        pages: 'ص 1–17',
        summary: 'قانون كولوم، المجال الكهربي، وقانون جاوس وتطبيقاته.',
        lectureIds: [20, 43],
        videos: [
          {
            id: 'sub8-v1',
            title: 'فصل 1: كولوم والمجال الكهربي',
            channel: 'م. خالد جمال',
            duration: '76د',
            url: 'https://www.youtube.com/watch?v=HdJTMhIsZl4',
          },
          {
            id: 'sub8-v2',
            title: 'فصل 2: قانون جاوس وتطبيقاته',
            channel: 'م. خالد جمال',
            duration: '36د',
            url: 'https://www.youtube.com/watch?v=dlUfCkx5ywk',
          },
        ],
      },
      {
        id: 'sub8-c2',
        title: 'المذكرة 1 (فصل 3 و 4): المغناطيسية وأمبير والحث الكهرومغناطيسي',
        pages: 'ص 18–50',
        summary: 'المجال المغناطيسي، أمبير، الملف الحلزوني + فاراداي ولنز والحث الذاتي والمتبادل.',
        lectureIds: [28, 29],
        videos: [
          {
            id: 'sub8-v3',
            title: 'فصل 3: المجال المغناطيسي والملف الحلزوني',
            channel: 'م. عمرو الحسيني',
            duration: '48د',
            url: 'https://www.youtube.com/watch?v=CyjQHs8CMcY',
          },
          {
            id: 'sub8-v4',
            title: 'فصل 4: الحث الكهرومغناطيسي (فاراداي ولنز)',
            channel: 'م. محمود صلاح',
            duration: '61د',
            url: 'https://www.youtube.com/watch?v=WHe37xVYedE',
          },
        ],
      },
      {
        id: 'sub8-c3',
        title: 'المذكرة 2 (فصل 5–8): المقاومات، المكثفات، الملفات، ودوائر AC',
        pages: 'ص 51–82',
        summary: 'كود الألوان وLDR والثيرميستور + المكثفات والمفاعلة السعوية + الملفات والمفاعلة الحثية ودوائر RL/RC/LC.',
        lectureIds: [30, 31, 32, 87, 88],
        videos: [
          {
            id: 'sub8-v5',
            title: 'قائمة العناصر الإلكترونية والتيار المتردد (المقاومة 50د + المكثف 58د + الملف 38د + RL/RC/LC 23د)',
            channel: 'أ. مؤمن جريشة',
            duration: '169د',
            url: 'https://www.youtube.com/playlist?list=PLhiiyte1E1Cr7QE8glOLCq4ztezRNV5lb',
          },
        ],
      },
    ],
  },
  {
    subjectId: 11,
    name: 'الهندسة التفاضلية',
    shortName: 'الهندسة التفاضلية',
    doctor: 'د. سيد',
    examDate: '2027-01-17',
    category: 'specialty',
    bookAlerts: [
      'ص 8–13 ساقطة من المسح الضوئي للكتاب (فيديو 4 عند Nora Alaa يعوضها بالكامل).',
      'متجه داربو الصحيح هو d = τT + kb، ومنحنيات برتراند اسمها Bertrand Curves.',
    ],
    files: [
      f('finals/sub_11/zatouna.pdf', 'زتونة د. سيد والامتحان — الهندسة التفاضلية', 'zatouna'),
      f('finals/sub_11/platform_exam.pdf', 'امتحان المنصة — هندسة تفاضلية (10/10)', 'exam'),
      f('finals/sub_11/sheet_solved.pdf', 'حل شيت الهندسة التفاضلية', 'sheet'),
      f('finals/sub_11/oct24_quiz.pdf', 'اختبار 24 أكتوبر — هندسة تفاضلية', 'exam'),
      f('finals/sub_11/master_guide.pdf', 'دليل تقفيل الهندسة التفاضلية (د. سيد)', 'guide'),
    ],
    chapters: [
      {
        id: 'sub11-c1',
        title: 'الفصل الأول (3.1 → 3.5): المنحنى، طول القوس، إطار فرينيه T,n,b',
        summary: 'المماس، المستوى العمودي، المستوى اللاصق، وإطار فرينيه.',
        lectureIds: [1, 5, 7],
        trapNote: '⏭️ فوّت فيديو 1 بتاع السطوح! وشاهد 3 ← 4 ← 5 ← 6 بالترتيب (فيديو 4 يعوض ص 8–13 الساقطة).',
        videos: [
          {
            id: 'sub11-v1',
            title: 'قائمة Nora Alaa — شاهد 3 (32د) ← 4 (36د) ← 5 (47د) ← 6 (50د)',
            channel: 'Nora Alaa',
            duration: '165د',
            url: 'https://www.youtube.com/playlist?list=PLG8taGly8dz3r_-LsRxqeQrdDc2oRsAp6',
            note: 'فوّت فيديو 1',
          },
        ],
      },
      {
        id: 'sub11-c2',
        title: 'الفصل الثاني (4.1 → 4.4): الانحناء k، اللي τ، فرينيه، والحلزوني',
        summary: 'صيغ سيريه–فرينيه والمنحنى الحلزوني العام والدائري.',
        lectureIds: [8, 70, 73],
        videos: [
          {
            id: 'sub11-v2',
            title: 'فيديو 2 (15د) من قائمة Nora Alaa',
            channel: 'Nora Alaa',
            duration: '15د',
            url: 'https://www.youtube.com/playlist?list=PLG8taGly8dz3r_-LsRxqeQrdDc2oRsAp6',
          },
          {
            id: 'sub11-v3',
            title: 'صيغ فرينيه',
            channel: 'د. محمد السيد',
            duration: '15د',
            url: 'https://www.youtube.com/watch?v=XXO_UV6EPC8',
          },
          {
            id: 'sub11-v4',
            title: 'مراجعة المنحنى الحلزوني',
            channel: 'مراجعة سريعة',
            duration: '18د',
            url: 'https://www.youtube.com/watch?v=LbnxmkGEZDo',
          },
        ],
      },
      {
        id: 'sub11-c3',
        title: 'الفصل الثالث (5.1 → 5.6): المنحنيات المصاحبة والنواشر وبرتراند',
        summary: 'المميز الكروي (lec6 و lec9)، دائرة وكرة الانحناء، المنحنى الكروي، النواشر والمنتشرات وبرتراند.',
        lectureIds: [81, 82, 85, 98],
        videos: [
          {
            id: 'sub11-v5',
            title: 'دائرة الانحناء',
            channel: 'شرح تفصيلي',
            duration: '40د',
            url: 'https://www.youtube.com/watch?v=Cb2pTeGWyvo',
          },
          {
            id: 'sub11-v6',
            title: 'المنحنى على سطح الكرة',
            channel: 'ببساطة SIMPLY',
            duration: '20د',
            url: 'https://www.youtube.com/watch?v=zNr9KDNoEDM',
          },
          {
            id: 'sub11-v7',
            title: 'م27 النواشر والمنتشرات',
            channel: 'T-Math-Physics',
            duration: '13د',
            url: 'https://www.youtube.com/watch?v=TCTRnMixOmU',
          },
        ],
      },
    ],
  },
];

export const COMMON_FOUNDATION_SECTIONS: FoundationSection[] = [
  {
    id: 'f-basics',
    title: '1. الكسور والأعداد (لو محتاجها من الصفر)',
    subtitle: 'قناة «أنا حر» (@anaHr)',
    videos: [
      { id: 'fb1', title: 'مقدمة الكسور', duration: '14د', url: 'https://www.youtube.com/watch?v=z8Lxdt_pwD0', source: 'anahr' },
      { id: 'fb2', title: 'أنواع الكسور', duration: '15د', url: 'https://www.youtube.com/watch?v=HhIdDjYWYec', source: 'anahr' },
      { id: 'fb3', title: 'الأعداد العشرية', duration: '16د', url: 'https://www.youtube.com/watch?v=6FaY38WqOKo', source: 'anahr' },
      { id: 'fb4', title: 'Calc 01 — مقدمة الأعداد', duration: '32د', url: 'https://www.youtube.com/watch?v=pqZvxYKSMnc', source: 'anahr' },
      { id: 'fb5', title: 'Calc 02–04 — خصائص الأعداد', duration: '68د', url: 'https://www.youtube.com/watch?v=mTLr374CB8U', source: 'anahr' },
      { id: 'fb6', title: 'Calc 05 — أنواع الأعداد', duration: '23د', url: 'https://www.youtube.com/watch?v=olMTqw-JJr8', source: 'anahr' },
    ],
  },
  {
    id: 'f-funcs',
    title: '2. الدوال ورسمها والنهايات',
    subtitle: 'قناة «أنا حر» (@anaHr)',
    videos: [
      { id: 'ff1', title: 'Calc 06–12 — الدوال', duration: '88د', url: 'https://www.youtube.com/watch?v=JBocf5uXgFE', source: 'anahr' },
      { id: 'ff2', title: 'Calc 13–18 — رسم الدوال', duration: '117د', url: 'https://www.youtube.com/watch?v=5C_LoEoG6KY', source: 'anahr' },
      { id: 'ff3', title: 'Calc 19 — النهايات', duration: '28د', url: 'https://www.youtube.com/watch?v=rKOvqrEIXgQ', source: 'anahr' },
      { id: 'ff4', title: 'Calc 20 — النهايات 2', duration: '21د', url: 'https://www.youtube.com/watch?v=1mDXmB1gIqQ', source: 'anahr' },
      { id: 'ff5', title: 'Calc 23 — النهايات 3', duration: '24د', url: 'https://www.youtube.com/watch?v=PEJFF4nDjQM', source: 'anahr' },
      { id: 'ff6', title: 'Calc 33 — الاتصال', duration: '7د', url: 'https://www.youtube.com/watch?v=ICq0l6wvO9M', source: 'anahr' },
    ],
  },
  {
    id: 'f-diff',
    title: '3. التفاضل الكامل',
    subtitle: 'قناة «أنا حر» (@anaHr)',
    videos: [
      { id: 'fd1', title: 'Calc 47 — ميل المماس', duration: '34د', url: 'https://www.youtube.com/watch?v=nTe1j5A2-_4', source: 'anahr' },
      { id: 'fd2', title: 'Calc 48 — المشتقة', duration: '13د', url: 'https://www.youtube.com/watch?v=o3RPxHBOYO4', source: 'anahr' },
      { id: 'fd3', title: 'Calc 49 — أمثلة أساسية', duration: '16د', url: 'https://www.youtube.com/watch?v=C9uIXaWV_aQ', source: 'anahr' },
      { id: 'fd4', title: 'Calc 53 — قواعد الاشتقاق', duration: '13د', url: 'https://www.youtube.com/watch?v=qFIo9H0xea4', source: 'anahr' },
      { id: 'fd5', title: 'Calc 54 — مشتقة الضرب', duration: '14د', url: 'https://www.youtube.com/watch?v=ZxSt2lNYQ28', source: 'anahr' },
      { id: 'fd6', title: 'Calc 55–56 — قاعدة الأس', duration: '38د', url: 'https://www.youtube.com/watch?v=GO99L00K4DE', source: 'anahr' },
      { id: 'fd7', title: 'Calc 57 — مشتقة القسمة', duration: '23د', url: 'https://www.youtube.com/watch?v=CLxf1gbM8U8', source: 'anahr' },
      { id: 'fd8', title: 'Calc 58 — قاعدة السلسلة', duration: '34د', url: 'https://www.youtube.com/watch?v=hlYF77XZQIU', source: 'anahr' },
    ],
  },
  {
    id: 'f-trig',
    title: '4. الدوال المثلثية والأسية واللوغاريتمية',
    subtitle: 'قناة «أنا حر» (@anaHr)',
    videos: [
      { id: 'ft1', title: 'Calc 81 — الدوال المثلثية', duration: '34د', url: 'https://www.youtube.com/watch?v=Xh6LphlL86w', source: 'anahr' },
      { id: 'ft2', title: 'Calc 82 — مشتقة المثلثية', duration: '15د', url: 'https://www.youtube.com/watch?v=K0aOKntxkik', source: 'anahr' },
      { id: 'ft3', title: 'Calc 83 — رسم المثلثية', duration: '27د', url: 'https://www.youtube.com/watch?v=8NwxgL07HcQ', source: 'anahr' },
      { id: 'ft4', title: 'Calc 84 — الأسية واللوغاريتمية 1', duration: '33د', url: 'https://www.youtube.com/watch?v=RIps3FeZv2k', source: 'anahr' },
      { id: 'ft5', title: 'Calc 85 — الأسية واللوغاريتمية 2', duration: '29د', url: 'https://www.youtube.com/watch?v=cQ5ii7tOwWY', source: 'anahr' },
      { id: 'ft6', title: 'Calc 86 — الأسية واللوغاريتمية 3', duration: '13د', url: 'https://www.youtube.com/watch?v=ioIZXCTGNx8', source: 'anahr' },
    ],
  },
  {
    id: 'f-int',
    title: '5. مفهوم التكامل (النظرية الأساسية)',
    subtitle: 'قناة «أنا حر» (@anaHr)',
    videos: [
      { id: 'fi1', title: 'Calc 68 — مقدمة التكامل', duration: '35د', url: 'https://www.youtube.com/watch?v=r-OHCCCwRlI', source: 'anahr' },
      { id: 'fi2', title: 'Calc 73 — رمز التكامل', duration: '20د', url: 'https://www.youtube.com/watch?v=7z9-uqSDYQI', source: 'anahr' },
      { id: 'fi3', title: 'Calc 75 — النظرية الأساسية 1', duration: '23د', url: 'https://www.youtube.com/watch?v=PbAL4PpV2t0', source: 'anahr' },
      { id: 'fi4', title: 'Calc 77 — النظرية الأساسية 2', duration: '33د', url: 'https://www.youtube.com/watch?v=z5y-NadDo88', source: 'anahr' },
    ],
  },
];

export const SUBJECT_FOUNDATION_MAPS: SubjectFoundationMap[] = [
  {
    subjectId: 11,
    subjectName: 'الهندسة التفاضلية',
    anahrCoveragePercent: 65,
    anahrSummary: 'التفاضل، المثلثية، المتجهات وعملياتها وتفاضلها (Mech 02–04)',
    gapSummary: 'الهندسة الفراغية 3D (الضرب الثلاثي، معادلة الخط والمستوى)',
    anahrVideos: [
      { id: 'sf11-1', title: '02-Vectors', duration: '23د', url: 'https://www.youtube.com/watch?v=hQ-_-wwhB0o', source: 'anahr' },
      { id: 'sf11-2', title: '03-Operations', duration: '54د', url: 'https://www.youtube.com/watch?v=rSXpTUG0AxE', source: 'anahr' },
      { id: 'sf11-3', title: '04-Differentiation', duration: '17د', url: 'https://www.youtube.com/watch?v=FDL5OoWW4vg', source: 'anahr' },
    ],
    gapVideos: [
      { id: 'sf11-g1', title: 'خلاصة الهندسة الفراغية (الضرب والخط والمستوى)', duration: 'مراجعة', url: 'https://www.youtube.com/watch?v=JkA47hR_3SY', source: 'external', channel: 'Mr-Mahmoud AboZaid' },
      { id: 'sf11-g2', title: 'الضرب الثلاثي القياسي والاتجاهي', duration: '47د', url: 'https://www.youtube.com/watch?v=DG0Ubb0SqFE', source: 'external', channel: 'Eng.kassem mohamed' },
    ],
  },
  {
    subjectId: 9,
    subjectName: 'المعادلات التفاضلية',
    anahrCoveragePercent: 70,
    anahrSummary: 'التفاضل، المثلثية، الأسية واللوغاريتمية، مفهوم التكامل، مقدمة المعادلات (Calc 80, Mech 14–16)',
    gapSummary: 'طرق التكامل (التعويض، الكسور الجزئية) + صيغة أويلر + الاشتقاق الجزئي',
    anahrVideos: [
      { id: 'sf9-1', title: 'Calc 80 — مقدمة المعادلات التفاضلية', duration: '34د', url: 'https://www.youtube.com/watch?v=5ue_WOh5h88', source: 'anahr' },
      { id: 'sf9-2', title: '14-Meaning of Differential Eq.', duration: '27د', url: 'https://www.youtube.com/watch?v=YNybFTmcGWk', source: 'anahr' },
      { id: 'sf9-3', title: '15–16 (اختياري)', duration: '68د', url: 'https://www.youtube.com/watch?v=5d8PT8KEXBs', source: 'anahr' },
    ],
    gapVideos: [
      { id: 'sf9-g1', title: 'التكامل بالتعويض', duration: '13د', url: 'https://www.youtube.com/watch?v=2o4H9KTqoQY', source: 'external' },
      { id: 'sf9-g2', title: 'التكامل بالكسور الجزئية', duration: '24د', url: 'https://www.youtube.com/watch?v=2ItannW7u6M', source: 'external', channel: 'SWC' },
      { id: 'sf9-g3', title: 'صيغة أويلر والعدد المركب', duration: '18د', url: 'https://www.youtube.com/watch?v=BUWQGJkRA34', source: 'external' },
      { id: 'sf9-g4', title: 'الاشتقاق الجزئي', duration: '21د', url: 'https://www.youtube.com/watch?v=McGahtWrziE', source: 'external', channel: 'SWC' },
    ],
  },
  {
    subjectId: 2,
    subjectName: 'استاتيكا (٢) — التحليل الاتجاهي',
    anahrCoveragePercent: 45,
    anahrSummary: 'التفاضل، مفهوم التكامل، المتجهات وتفاضلها (Mech 02–04)',
    gapSummary: 'الاشتقاق الجزئي، التكامل الثنائي والثلاثي، الإحداثيات الأسطوانية والكروية',
    warning: 'فيديو 09-Mechanics-Coordinates_transformation في «أنا حر» عن ميكانيكا لاجرانج وليس الإحداثيات الأسطوانية والكروية — فوّته!',
    anahrVideos: [
      { id: 'sf2-1', title: 'Mech 02–04 — المتجهات وتفاضلها', duration: '94د', url: 'https://www.youtube.com/watch?v=hQ-_-wwhB0o', source: 'anahr' },
    ],
    gapVideos: [
      { id: 'sf2-g1', title: 'الاشتقاق الجزئي', duration: '21د', url: 'https://www.youtube.com/watch?v=McGahtWrziE', source: 'external', channel: 'SWC' },
      { id: 'sf2-g2', title: 'التكامل الثنائي والثلاثي', duration: '31د', url: 'https://www.youtube.com/watch?v=EOLKgn8Qqgg', source: 'external', channel: 'SWC' },
      { id: 'sf2-g3', title: 'الإحداثيات الأسطوانية والكروية', duration: '1س 25د', url: 'https://www.youtube.com/watch?v=wPJG2YDgyuw', source: 'external', channel: 'Morsi Hamed' },
    ],
  },
  {
    subjectId: 6,
    subjectName: 'ديناميكا (٢)',
    anahrCoveragePercent: 75,
    anahrSummary: 'المتجهات وتفاضلها، قوانين نيوتن، الإحداثيات القطبية (Mech 08)',
    gapSummary: 'الحركة الدورانية والعزم وعزم القصور الذاتي',
    anahrVideos: [
      { id: 'sf6-1', title: '05 — قوانين نيوتن 1', duration: '27د', url: 'https://www.youtube.com/watch?v=-bozCC3IdS0', source: 'anahr' },
      { id: 'sf6-2', title: '06 — قوانين نيوتن 2', duration: '48د', url: 'https://www.youtube.com/watch?v=k4iCdf2aKas', source: 'anahr' },
      { id: 'sf6-3', title: '07 — قوانين نيوتن 3', duration: '49د', url: 'https://www.youtube.com/watch?v=uTUfy1bVBNU', source: 'anahr' },
      { id: 'sf6-4', title: '08 — الإحداثيات القطبية', duration: '54د', url: 'https://www.youtube.com/watch?v=tHnndv9K3AQ', source: 'anahr' },
    ],
    gapVideos: [
      { id: 'sf6-g1', title: 'عزم القصور الذاتي والعزم', duration: '18د', url: 'https://www.youtube.com/watch?v=0oPToK3SzNI', source: 'external', channel: 'Madrasa' },
    ],
  },
  {
    subjectId: 8,
    subjectName: 'كهربية ومغناطيسية وتيار متردد',
    anahrCoveragePercent: 20,
    anahrSummary: 'المتجهات والتفاضل والتكامل والمثلثية فقط (رياضيات فقط)',
    gapSummary: 'تأسيس الكهربية (أوم، توالي وتوازي) + دوائر التيار المتردد (R, L, C)',
    anahrVideos: [],
    gapVideos: [
      { id: 'sf8-g1', title: 'قانون أوم وتوصيل المقاومات', duration: '21د', url: 'https://www.youtube.com/watch?v=U9nKyFmesTo', source: 'external', channel: 'شارع العلوم' },
      { id: 'sf8-g2', title: 'التوالي والتوازي بالكامل', duration: '2س 14د', url: 'https://www.youtube.com/watch?v=zQb37szTi_Y', source: 'external', channel: 'م. محمود مجدي' },
      { id: 'sf8-g3', title: 'دوائر التيار المتردد RLC و RC', duration: '1س 02د', url: 'https://www.youtube.com/watch?v=8iOe-GHhMK4', source: 'external', channel: 'م. أشرف حسام' },
      { id: 'sf8-g4', title: 'المقاومة والمفاعلة والمعاوقة', duration: '22د', url: 'https://www.youtube.com/watch?v=Ut9SzWXcTPc', source: 'external' },
    ],
  },
];

export const HISTORY_OF_NUMBERS_BONUS: FoundationVideo[] = [
  { id: 'hn1', title: 'أنظمة العد', duration: '10د', url: 'https://www.youtube.com/watch?v=iHfjUpgFoU0', source: 'anahr' },
  { id: 'hn2', title: 'العلامات', duration: '13د', url: 'https://www.youtube.com/watch?v=ziVl7C3m1d8', source: 'anahr' },
  { id: 'hn3', title: 'النظام البابلي', duration: '18د', url: 'https://www.youtube.com/watch?v=82prRQlacQ0', source: 'anahr' },
  { id: 'hn4', title: 'النظام المصري', duration: '15د', url: 'https://www.youtube.com/watch?v=jEKXtbcIDe8', source: 'anahr' },
  { id: 'hn5', title: 'النظام الروماني', duration: '23د', url: 'https://www.youtube.com/watch?v=sa-nBOrTAvI', source: 'anahr' },
  { id: 'hn6', title: 'الهندي العربي', duration: '25د', url: 'https://www.youtube.com/watch?v=v17a-ouWg38', source: 'anahr' },
];

export function getCairoDateISO(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  return date.toISOString().slice(0, 10);
}

export function daysUntil(targetISO: string, fromISO: string = getCairoDateISO()): number {
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  const f = Date.UTC(fy, fm - 1, fd);
  return Math.round((t - f) / 86400000);
}

export function getTodayScheduleBlock(todayISO: string = getCairoDateISO()): StudyScheduleBlock {
  const active = STUDY_SCHEDULE.find((b) => todayISO >= b.startDate && todayISO <= b.endDate);
  if (active) return active;
  if (todayISO < STUDY_SCHEDULE[0].startDate) return STUDY_SCHEDULE[0];
  return STUDY_SCHEDULE[STUDY_SCHEDULE.length - 1];
}

export function getFinalsSubjectById(subjectId: number): FinalsSubject | undefined {
  return FINALS_SUBJECTS.find((s) => s.subjectId === subjectId);
}

export function getSubjectFoundationById(subjectId: number): SubjectFoundationMap | undefined {
  return SUBJECT_FOUNDATION_MAPS.find((s) => s.subjectId === subjectId);
}

export function extractYoutubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const v = u.searchParams.get('v');
    const list = u.searchParams.get('list');
    if (v) {
      return `https://www.youtube.com/embed/${encodeURIComponent(v)}?rel=0&autoplay=1`;
    }
    if (list) {
      return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(list)}&rel=0`;
    }
    if (u.hostname.includes('youtu.be') && u.pathname.length > 1) {
      return `https://www.youtube.com/embed/${encodeURIComponent(u.pathname.slice(1))}?rel=0&autoplay=1`;
    }
  } catch {}
  return null;
}
