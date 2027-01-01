'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Clock3 } from 'lucide-react';

const storageKey = 'num_theory_exam_map_v1';
const logic = '02 - المنطق الرياضي - الجبر البولياني (الجزء الثاني)';

type ExamRow = {
  question: string;
  title: string;
  note: string;
  video: string;
  timestamp: string;
  solutionTimestamp?: string;
  tag: 'نفس المسألة' | 'نفس الطريقة';
};

const rows: ExamRow[] = [
  {
    question: 'س١',
    title: 'أحمد وعمر وصلاح',
    note: 'نفس الأقوال والفرض إن البريء بيقول الحقيقة والمذنب بيكذب',
    video: '01 - الجبر البولياني (الجزء الأول)',
    timestamp: '10:06',
    tag: 'نفس المسألة',
  },
  {
    question: 'س٢',
    title: 'دائرة التصويت والفيتو',
    note: 'نفس مسألة الثلاثة أعضاء وحق الفيتو',
    video: '05 - الجزء الخامس',
    timestamp: '08:30',
    tag: 'نفس المسألة',
  },
  {
    question: 'س٣ (١)',
    title: 'إثبات التكافؤ',
    note: 'نفس الصيغة، ومحلولة خطوة بخطوة بالقوانين',
    video: logic,
    timestamp: '14:38',
    tag: 'نفس المسألة',
  },
  {
    question: 'س٣ (٢)',
    title: 'إثبات إن الصيغة صادقة دائمًا',
    note: 'نفس الصيغة وإثباتها كامل مكتوب على الشاشة',
    video: logic,
    timestamp: '17:48',
    tag: 'نفس المسألة',
  },
  {
    question: 'س٤',
    title: 'ثلاثية فيثاغورس الأولية',
    note: 'نفس الإثبات من أول افتراض زوجية وفردية الضلعين',
    video: '06 - ثلاثيات فيثاغورس',
    timestamp: '03:23',
    tag: 'نفس المسألة',
  },
  {
    question: 'س٥',
    title: 'القاسم المشترك الأكبر بإقليدس',
    note: 'نفس طريقة القسمة والبواقي بأرقام مختلفة عن 12345678 و 67890',
    video: '07 - القاسم المشترك الأكبر',
    timestamp: '20:01',
    tag: 'نفس الطريقة',
  },
  {
    question: 'س٦',
    title: 'فك التشفير بـ Affine Cipher',
    note: 'نفس الطريقة؛ الشرح بمفتاح \u2066(5,12)\u2069 والامتحان بمفتاح \u2066(5,8)\u2069',
    video: '09 - التشفير',
    timestamp: '20:01',
    tag: 'نفس الطريقة',
  },
  {
    question: 'س٧',
    title: 'حل المعادلة في الأعداد الصحيحة',
    note: 'نفس المثال بالأرقام 22 و 60 مع التحقق بالتعويض',
    video: '08 - القاسم المشترك الأكبر (الجزء الثاني)',
    timestamp: '01:24',
    tag: 'نفس المسألة',
  },
];

export default function NumberTheoryExamMap() {
  const [done, setDone] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    function load() {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
        setDone(rows.map((r) => r.question).filter((q) => Array.isArray(saved) && saved.includes(q)));
      } catch {
        setFailed(true);
      }
    }
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null) load();
    }
    load();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function toggle(q: string) {
    const next = done.includes(q) ? done.filter((x) => x !== q) : [...done, q];
    setDone(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  return (
    <details open id="exam-map" className="group border-y border-[var(--border-strong)]">
      <summary className="cursor-pointer list-none py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex items-start gap-2">
          <span className="flex-1 font-display text-[23px] sm:text-[27px] font-bold leading-[1.5]">
            خريطة امتحان 2026 — كل سؤال فين في المحاضرات؟
          </span>
          <span dir="ltr" aria-live="polite" className="font-num text-[var(--accent)] font-bold mt-1">
            {done.length} / {rows.length}
          </span>
          <ChevronDown size={17} className="mt-2 group-open:rotate-180" />
        </span>
        <span className="block text-[13px] leading-relaxed text-[var(--text-secondary)]">
          الـ 7 أسئلة متغطيين في المحاضرات (5 بالنص، و2 بنفس الطريقة بأمثلة مختلفة)
        </span>
        <span className="block mt-3 h-1 bg-[var(--bg-inset)] rounded-full">
          <span
            className="block h-full rounded-full bg-[var(--accent)] transition-[width]"
            style={{ width: (100 * done.length) / rows.length + '%' }}
          />
        </span>
      </summary>
      {failed && <p role="status">مش قادرين نحفظ العلامات على الجهاز ده.</p>}
      <ul>
        {rows.map((r) => (
          <li key={r.question} className="border-t border-[var(--border-subtle)]">
            <label className="flex gap-3 py-3 px-1 items-start cursor-pointer hover:bg-[var(--bg-inset)]">
              <input
                type="checkbox"
                checked={done.includes(r.question)}
                onChange={() => toggle(r.question)}
                aria-label={'راجعت ' + r.question + ' — ' + r.title}
                className="mt-1 size-5 shrink-0 accent-[var(--accent)]"
              />
              <span className="flex-1 min-w-0">
                <span className="flex items-baseline gap-x-3 gap-y-1 flex-wrap">
                  <strong className="text-[15px] sm:text-base">
                    <span className="text-[var(--accent)]">{r.question}</span> — {r.title}
                  </strong>
                  <span
                    className={
                      'text-xs font-bold sm:ms-auto ' +
                      (r.tag === 'نفس الطريقة' ? 'text-[var(--status-warn)]' : 'text-[var(--accent)]')
                    }
                  >
                    {r.tag}
                  </span>
                </span>
                <span className="block my-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {r.note}
                </span>
                <span className="mt-2 flex flex-col items-start gap-1.5 rounded-lg border-s-[3px] border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <span className="text-[15px] font-bold leading-relaxed text-[var(--text-primary)]">
                    <span className="text-[var(--accent)]">فيديو </span>{r.video}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-[var(--accent)]">
                    <Clock3 size={17} aria-hidden="true" />
                    ابدأ من
                    <bdi dir="ltr" className="font-num text-lg tabular-nums">
                      {r.timestamp}
                    </bdi>
                  </span>
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}
