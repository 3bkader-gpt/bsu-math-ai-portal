'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileText,
  Ruler,
} from 'lucide-react';
import FinalsHeader from '@/components/finals/FinalsHeader';
import {
  EXCLUDED_SKILLS_NOTICE,
  GOLDEN_LESSON_PLAN,
  LESSON_PLAN_SIX_TRAPS,
  OBSERVATION_CARDS,
  type ObservationCard,
} from '@/data/microteaching-cards';

type TabKey = ObservationCard['id'] | 'golden-plan';

const TABS: { id: TabKey; label: string }[] = [
  ...OBSERVATION_CARDS.map((c) => ({ id: c.id as TabKey, label: c.shortLabel })),
  { id: 'golden-plan', label: 'الاسطمبة الذهبية (تحضير الدرس)' },
];

export default function MicroteachingCardsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('init');
  const [reciteMode, setReciteMode] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  const activeCard = useMemo(
    () => OBSERVATION_CARDS.find((c) => c.id === activeTab) ?? null,
    [activeTab]
  );

  const handleTabChange = (next: TabKey) => {
    setActiveTab(next);
    setRevealedKeys({});
  };

  const toggleReciteMode = () => {
    setReciteMode((prev) => !prev);
    setRevealedKeys({});
  };

  const toggleReveal = (key: string) => {
    if (!reciteMode) return;
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isBlurred = (key: string) => reciteMode && !revealedKeys[key];

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col overflow-x-clip pb-16"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      <FinalsHeader
        backHref="/finals/subject?id=3"
        backLabel="العودة لمادة تدريس مصغر"
        title="بطاقات الملاحظة والاسطمبة"
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7 space-y-5">
        {/* Page Heading + Recite Mode Toggle */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2
              className="font-display text-[26px] sm:text-[32px] font-bold leading-snug"
              style={{ color: 'var(--text-primary)' }}
            >
              بطاقات الملاحظة المقررة والاسطمبة الذهبية
            </h2>
            <p className="text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>
              تدريس مصغر (١) · أ.د/ عبد الرحمن برعي · مطابقة حرفياً لمرجع المصحح الآلي
            </p>
          </div>

          <button
            type="button"
            onClick={toggleReciteMode}
            aria-pressed={reciteMode}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-[8px] border text-[13px] font-bold transition-colors cursor-pointer"
            style={{
              backgroundColor: reciteMode ? 'var(--accent)' : 'var(--bg-surface)',
              borderColor: reciteMode ? 'var(--accent)' : 'var(--border-subtle)',
              color: reciteMode ? 'var(--accent-fg)' : 'var(--text-primary)',
            }}
          >
            {reciteMode ? (
              <>
                <Eye className="w-4 h-4 shrink-0" />
                <span>إظهار الكل (إيقاف التسميع)</span>
              </>
            ) : (
              <>
                <EyeOff className="w-4 h-4 shrink-0" />
                <span>وضع التسميع</span>
              </>
            )}
          </button>
        </section>

        {/* Quiet Excluded Skills & Scale Notice Bar */}
        <div
          className="rounded-[14px] border border-r-2 px-4 py-3 flex items-start gap-2.5 text-[13px] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRightColor: 'var(--status-warn)',
            color: 'var(--text-secondary)',
          }}
        >
          <AlertTriangle
            className="w-4 h-4 shrink-0 mt-1"
            style={{ color: 'var(--status-warn)' }}
          />
          <div className="space-y-0.5 min-w-0">
            <p>
              <strong style={{ color: 'var(--text-primary)' }}>المهارات الملغية من الامتحان:</strong>{' '}
              {EXCLUDED_SKILLS_NOTICE.excluded.join(' – ')}. المعروض هنا هو{' '}
              <strong style={{ color: 'var(--text-primary)' }}>الـ ٥ بطاقات المقررة فقط</strong>.
            </p>
            <p style={{ color: 'var(--text-muted)' }}>
              المقياس المعتمد في المحاضرة:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                ({EXCLUDED_SKILLS_NOTICE.approvedScale})
              </strong>{' '}
              بدلاً من مقياس الكتاب القديم ({EXCLUDED_SKILLS_NOTICE.oldBookScale})، وحد التمكن{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {EXCLUDED_SKILLS_NOTICE.masteryPercent}
              </strong>
              .
            </p>
          </div>
        </div>

        {reciteMode && (
          <p
            className="text-[12px] font-semibold px-3 py-2 rounded-[8px]"
            style={{
              backgroundColor: 'var(--bg-inset)',
              color: 'var(--text-secondary)',
            }}
          >
            وضع التسميع مفعّل: اضغط على أي صف أو رقم مخفي لكشفه منفرداً واختبار حفظك.
          </p>
        )}

        {/* Horizontal Underline Tabs */}
        <nav
          aria-label="اختيار البطاقة أو الاسطمبة"
          className="border-b overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-1 sm:gap-2 min-w-max">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className="shrink-0 px-3 sm:px-4 min-h-[44px] border-b-2 -mb-px text-[13px] sm:text-[14px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    borderBottomColor: isActive ? 'var(--accent)' : 'transparent',
                    color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Active Observation Card View (Exam Paper Sheet) */}
        {activeCard && (
          <div className="space-y-4">
            <article
              className="rounded-[14px] border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              {/* 1. Full Exam Paper Header */}
              <header
                className="px-4 sm:px-6 py-4 sm:py-5 border-b space-y-3"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-inset)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold"
                    style={{ color: 'var(--accent)' }}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>نموذج ورقة الامتحان</span>
                  </span>
                  <span
                    className="text-[12px] font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {activeCard.itemCount} بنود · العظمى {activeCard.maxScore}
                  </span>
                </div>

                <h3
                  className="font-display text-[20px] sm:text-[24px] font-bold leading-snug text-center"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {activeCard.headerTitle}
                </h3>

                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2 border-t text-[13px] font-semibold"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div>اسم القائم بالتدريس: ......................</div>
                  <div>اسم الملاحظ: ......................</div>
                  <div>التاريخ: .. / .. / ٢٠٢٦ م</div>
                  <div>موضوع الدرس: متباينة المثلث</div>
                </div>
              </header>

              {/* 2. Ruled Observation Table */}
              <div className="overflow-x-auto">
                <table
                  className="w-full border-collapse text-right"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <thead>
                    <tr
                      className="text-[12px] sm:text-[13px] font-bold"
                      style={{
                        backgroundColor: 'var(--bg-inset)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <th
                        className="border px-2 py-2.5 text-center w-9 sm:w-11 shrink-0"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        م
                      </th>
                      <th
                        className="border px-3 py-2.5"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        المهارات الفرعية
                      </th>
                      {['٣', '٢', '١', 'صفر'].map((col) => (
                        <th
                          key={col}
                          className="border px-1.5 sm:px-2.5 py-2.5 text-center w-9 sm:w-12 whitespace-nowrap"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeCard.items.map((item) => {
                      const rowKey = `${activeCard.id}-item-${item.num}`;
                      const hidden = isBlurred(rowKey);
                      return (
                        <React.Fragment key={item.num}>
                          {item.section && (
                            <tr
                              style={{
                                backgroundColor: 'var(--bg-inset)',
                                color: 'var(--accent)',
                              }}
                            >
                              <td
                                colSpan={6}
                                className="border px-3 py-2 text-[12px] sm:text-[13px] font-bold"
                                style={{ borderColor: 'var(--border-strong)' }}
                              >
                                {item.section}
                              </td>
                            </tr>
                          )}
                          <tr
                            onClick={() => toggleReveal(rowKey)}
                            className={reciteMode ? 'cursor-pointer' : ''}
                            title={reciteMode ? 'اضغط لإظهار أو إخفاء البند' : undefined}
                          >
                            <td
                              className="border px-2 py-3 text-center text-[13px] font-bold align-top"
                              style={{
                                borderColor: 'var(--border-strong)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {item.num}
                            </td>
                            <td
                              className="border px-3 py-3 text-[14px] sm:text-[15px] leading-[1.7] align-top"
                              style={{
                                borderColor: 'var(--border-strong)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <span
                                className={`block transition-all duration-200 ${
                                  hidden ? 'blur-sm select-none opacity-65' : ''
                                }`}
                              >
                                {item.text}
                              </span>
                            </td>
                            {['٣', '٢', '١', 'صفر'].map((col) => (
                              <td
                                key={col}
                                className="border px-1 py-3 w-9 sm:w-12"
                                style={{ borderColor: 'var(--border-strong)' }}
                                aria-label={`خانة ${col}`}
                              />
                            ))}
                          </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 3. Calculations & Final Result Box */}
              <footer
                className="px-4 sm:px-6 py-4 sm:py-5 border-t space-y-2.5 text-[14px] sm:text-[15px]"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-inset)',
                  color: 'var(--text-primary)',
                }}
              >
                <div
                  onClick={() => toggleReveal(`${activeCard.id}-calc-max`)}
                  className={`flex flex-wrap items-center gap-2 ${
                    reciteMode ? 'cursor-pointer' : ''
                  }`}
                >
                  <span className="font-bold">الدرجة العظمى للبطاقة =</span>
                  <span
                    className={`font-semibold transition-all duration-200 ${
                      isBlurred(`${activeCard.id}-calc-max`)
                        ? 'blur-sm select-none opacity-65'
                        : ''
                    }`}
                  >
                    {activeCard.maxFormula}
                  </span>
                </div>

                <div
                  onClick={() => toggleReveal(`${activeCard.id}-calc-mastery`)}
                  className={`flex flex-wrap items-center gap-2 ${
                    reciteMode ? 'cursor-pointer' : ''
                  }`}
                >
                  <span className="font-bold">درجة التمكن (٨٠٪) =</span>
                  <span
                    className={`font-semibold transition-all duration-200 ${
                      isBlurred(`${activeCard.id}-calc-mastery`)
                        ? 'blur-sm select-none opacity-65'
                        : ''
                    }`}
                  >
                    {activeCard.masteryFormula}
                  </span>
                </div>

                <div
                  className="pt-2.5 border-t flex flex-wrap items-center gap-x-4 gap-y-2 font-bold text-[14px]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span>النتيجة النهائية:</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-[3px] border inline-block"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                    <span>متمكن</span>
                  </span>
                  <span className="opacity-45">—</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-[3px] border inline-block"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                    <span>غير متمكن</span>
                  </span>
                </div>
              </footer>
            </article>

            {/* 4. Calm Trap Warning Strip + Ruler Reminder */}
            <div
              className="rounded-[14px] border border-r-2 px-4 py-3.5 space-y-1.5 text-[13px] sm:text-[14px] leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRightColor: 'var(--status-warn)',
                color: 'var(--text-secondary)',
              }}
            >
              <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--status-warn)' }}>
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>انتبه للفخ</span>
              </div>
              <p>{activeCard.trapWarning}</p>
              <p
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold pt-0.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <Ruler className="w-3.5 h-3.5 shrink-0" />
                <span>تذكير اللجنة: ارسم حدود الجدول الأفقية والرأسية بالمسطرة لتظهر كبطاقة ملاحظة رسمية.</span>
              </p>
            </div>

            {/* 5. Direct Grader CTA */}
            <div className="flex justify-start">
              <Link
                href="/finals/grader"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-[8px] text-[14px] font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>اكتبها في ورقة وصحّحها الآن</span>
              </Link>
            </div>
          </div>
        )}

        {/* 6th Tab: Golden Lesson Plan Template («متباينة المثلث») */}
        {activeTab === 'golden-plan' && (
          <div className="space-y-5">
            <article
              className="rounded-[14px] border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <header
                className="px-4 sm:px-6 py-4 sm:py-5 border-b space-y-1.5"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-inset)',
                }}
              >
                <span
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>السؤال الثالث · ١٥ درجة · نموذج جاهز للحفظ</span>
                </span>
                <h3
                  className="font-display text-[22px] sm:text-[26px] font-bold leading-snug"
                  style={{ color: 'var(--text-primary)' }}
                >
                  الاسطمبة الذهبية لتحضير درس «متباينة المثلث»
                </h3>
              </header>

              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {GOLDEN_LESSON_PLAN.map((sec) => {
                  const key = `plan-${sec.id}`;
                  const hidden = isBlurred(key);
                  return (
                    <section
                      key={sec.id}
                      onClick={() => toggleReveal(key)}
                      className={`px-4 sm:px-6 py-4 space-y-2 ${
                        reciteMode ? 'cursor-pointer' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4
                          className="text-[15px] font-bold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {sec.heading}
                        </h4>
                        {sec.badge && (
                          <span
                            className="px-2 py-0.5 rounded-full text-[12px] font-semibold shrink-0"
                            style={{
                              backgroundColor: 'var(--bg-inset)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {sec.badge}
                          </span>
                        )}
                      </div>

                      <div
                        className={`space-y-1.5 text-[14px] sm:text-[15px] leading-[1.75] transition-all duration-200 ${
                          hidden ? 'blur-sm select-none opacity-65' : ''
                        }`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {sec.lines.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>

                      {sec.note && (
                        <p
                          className="text-[12px] font-medium pt-0.5"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {sec.note}
                        </p>
                      )}
                    </section>
                  );
                })}
              </div>
            </article>

            {/* The 6 Traps Checklist */}
            <section
              className="rounded-[14px] border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <header
                className="px-4 sm:px-6 py-3.5 border-b flex items-center gap-2"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-inset)',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--status-warn)' }} />
                <h4 className="text-[15px] font-bold" style={{ color: 'var(--text-primary)' }}>
                  الفخاخ الـ ٦ التي ينقص عليها د. عبد الرحمن برعي
                </h4>
              </header>

              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {LESSON_PLAN_SIX_TRAPS.map((trap) => (
                  <div key={trap.num} className="px-4 sm:px-6 py-3.5 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span
                        className="text-[12px] font-bold font-num shrink-0"
                        style={{ color: 'var(--status-warn)' }}
                      >
                        {trap.num}.
                      </span>
                      <span
                        className="text-[14px] font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {trap.title}
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {trap.detail}
                    </p>
                    <p className="text-[12px] font-semibold" style={{ color: 'var(--accent)' }}>
                      {trap.fixExample}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Direct Grader CTA */}
            <div className="flex justify-start">
              <Link
                href="/finals/grader"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-[8px] text-[14px] font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>اكتبها في ورقة وصحّحها الآن</span>
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
