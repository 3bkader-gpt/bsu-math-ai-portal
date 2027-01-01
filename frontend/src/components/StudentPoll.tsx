'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Share2, ListChecks } from 'lucide-react';
import { getApiUrl } from '@/lib/api';

type Poll = {
  id: number;
  subject: number;
  title: string;
  description: string;
  options: string[];
  states: number[];
  question: string;
  obstacles: string[];
  active: boolean;
  total: number;
  counts: number[];
  notes: string[];
  difficulties: number[];
  notified: boolean;
  delivery?: number[];
};
type Ballot = { choices: number[]; note: string; obstacle: number | null };
const blank: Ballot = { choices: [], note: '', obstacle: null };
const states = ['لسه', 'شغالين عليه', 'نزل ع المنصه'];
const panel =
  'my-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 sm:p-5 text-[var(--text-primary)] text-right';
const btn =
  'min-h-11 inline-flex items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold cursor-pointer disabled:opacity-50 bg-[var(--bg-inset)] hover:underline';
const primary = btn + ' !bg-[var(--accent)] text-[var(--accent-fg)]';
const field =
  'block w-full rounded-lg border border-[var(--control-border)] bg-[var(--bg-canvas)] p-2 text-base mt-1';
const link = (id: number) => location.origin + '/?poll=' + id;

async function api(path: string, body?: unknown, token?: string) {
  const res = await fetch(getApiUrl('/api/polls' + path), {
    cache: 'no-store',
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await res.json();
  if (!res.ok) throw new Error(typeof result.detail === 'string' ? result.detail : 'راجع البيانات وجرب تاني');
  return result;
}

export default function StudentPoll({ subject }: { subject?: number }) {
  const [poll, setPoll] = useState<Poll>();
  const [direct, setDirect] = useState(false);
  useEffect(() => {
    let alive = true;
    const id = new URLSearchParams(location.search).get('poll');
    const target = !subject && id && /^\d+$/.test(id) ? id : '';
    setDirect(Boolean(target));
    api(subject ? '?subject=' + subject : target ? '?poll=' + target : '')
      .then((p) => {
        if (!alive || !p) return;
        setPoll(p);
        if (target)
          requestAnimationFrame(() =>
            document.getElementById('student-poll')?.scrollIntoView({ block: 'start' }),
          );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [subject]);
  return poll ? <BallotForm key={poll.id} initial={poll} direct={direct} /> : null;
}

function BallotForm({ initial, direct }: { initial: Poll; direct: boolean }) {
  const storage = 'bsu-poll-' + initial.id;
  const [p, setPoll] = useState(initial);
  const [saved, setSaved] = useState<Ballot | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(storage) || 'null');
    } catch {
      return null;
    }
  });
  const [draft, setDraft] = useState(saved || blank);
  const [other, setOther] = useState(!!saved?.note);
  const [expanded, expand] = useState(direct);
  const [edit, setEdit] = useState(!saved);
  const [busy, setBusy] = useState(false);
  const [msg, message] = useState('');
  const count = draft.choices.length + Number(other);
  useEffect(() => {
    if (!expanded || edit || !p.active) return;
    let active = true;
    const timer = setInterval(() => {
      if (document.hidden) return;
      api('?poll=' + p.id)
        .then((next) => {
          if (active && next) setPoll(next);
        })
        .catch(() => {});
    }, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [expanded, edit, p.id, p.active]);
  async function submit(data: Ballot) {
    setBusy(true);
    message('');
    try {
      const key = localStorage.getItem(storage + '-key') || crypto.randomUUID();
      localStorage.setItem(storage + '-key', key);
      const result = await api('/' + p.id + '/vote', { ...data, key });
      localStorage.setItem(storage, JSON.stringify(data));
      setPoll(result);
      setSaved(data);
      setDraft(data);
      setEdit(false);
      if (edit) document.getElementById('student-poll')?.scrollIntoView({ block: 'start' });
    } catch (err) {
      message(err instanceof Error ? err.message : 'تعذر التسجيل، جرب تاني');
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    const url = link(p.id);
    try {
      if (navigator.share)
        await navigator.share({
          title: p.title,
          text: p.title + '؟ اختار أهم 3 حاجات محتاجها وابعتها لباقي الدفعة',
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        message('اللينك اتنسخ، ابعته لصحابك');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') message(url);
    }
  }
  return (
    <section id="student-poll" className={panel}>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
        className="flex items-center gap-3 w-full text-right cursor-pointer"
      >
        <ListChecks className="shrink-0 text-[var(--accent)]" />
        <span className="flex-1">
          <span className="text-sm font-bold text-[var(--accent)]">قولنا عاوز ايه</span>
          <span className="block font-display text-[23px] sm:text-[27px] font-bold leading-relaxed">
            {p.title}
          </span>
          {!expanded && (
            <span className="text-sm text-[var(--text-secondary)]">
              {saved ? 'شوف اختيارات الدفعه' : 'دوس هنا واختار لحد 3 حاجات'}
            </span>
          )}
        </span>
        <ChevronDown className={expanded ? 'rotate-180' : ''} />
      </button>
      {expanded && (
        <div className="mt-4 space-y-4 max-w-3xl">
          {p.active && edit ? (
            <>
              <p className="whitespace-pre-line leading-loose text-[var(--text-secondary)]">
                {p.description}
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {[...p.options, 'حاجه تانيه اكتبها هنا'].map((label, i) => {
                  const custom = i === p.options.length;
                  const checked = custom ? other : draft.choices.includes(i);
                  return (
                    <label
                      key={i}
                      className={
                        'flex gap-3 items-center rounded-lg border min-h-12 p-3 text-[15px] leading-relaxed cursor-pointer ' +
                        (checked
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                          : 'border-[var(--border-strong)]')
                      }
                    >
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-[var(--accent)]"
                        checked={checked}
                        disabled={busy || (!checked && count >= 3)}
                        onChange={() => {
                          if (custom) {
                            setOther(!other);
                            setDraft({ ...draft, note: '' });
                          } else
                            setDraft({
                              ...draft,
                              choices: checked ? draft.choices.filter((x) => x !== i) : [...draft.choices, i],
                            });
                        }}
                      />
                      {label}
                    </label>
                  );
                })}
              </div>
              {other && (
                <textarea
                  aria-label="اقتراحك"
                  placeholder="اكتب اقتراحك هنا، هيشوفه الأدمن بس"
                  maxLength={500}
                  value={draft.note}
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  className={field}
                />
              )}
              <div className="flex gap-3 items-center">
                <button
                  className={primary}
                  disabled={busy || !count || (other && !draft.note.trim())}
                  onClick={() => submit(draft)}
                >
                  ابعت اختيارك
                </button>
                <span aria-live="polite" className="text-sm">
                  {count} من 3
                </span>
              </div>
            </>
          ) : (
            <>
              <p role="status" className="font-bold text-[var(--accent)]">
                {p.active ? 'تمام اختيارك اتسجل وهنبدأ بالحاجات اللي اغلب الدفعه محتاجاها' : 'التصويت اتقفل'}
              </p>
              {p.active && (
                <div className="flex gap-2 flex-wrap">
                  <button className={primary} onClick={share}>
                    <Share2 size={17} />
                    ابعت لصحابك
                  </button>
                  <button className={btn} disabled={busy} onClick={() => setEdit(true)}>
                    عدّل اختيارك
                  </button>
                </div>
              )}
              {p.active && p.question && saved && (
                <fieldset>
                  <legend className="font-bold mb-2">{p.question} (اختياري)</legend>
                  <div className="flex gap-2 flex-wrap">
                    {p.question && (
                      <h3 className="font-bold pt-4 border-t border-[var(--border-subtle)]">{p.question}</h3>
                    )}{' '}
                    {p.obstacles.map((v, i) => (
                      <button
                        key={i}
                        disabled={busy}
                        aria-pressed={saved.obstacle === i}
                        className={saved.obstacle === i ? primary : btn}
                        onClick={() => submit({ ...saved, obstacle: saved.obstacle === i ? null : i })}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  {saved.obstacle !== null && <small>إجابتك اتسجلت</small>}
                </fieldset>
              )}
              <h3 className="font-bold">اختيارات الدفعه · {p.total} مشارك</h3>
              {p.options
                .map((v, i) => ({ v, i, n: p.counts[i] }))
                .sort((a, b) => b.n - a.n)
                .map(({ v, i, n }) => {
                  const percent = Math.round((100 * n) / Math.max(1, p.total));
                  return (
                    <div key={i} className="text-sm">
                      <div className="flex justify-between gap-2 mb-2">
                        <span>
                          {v}{' '}
                          {p.states[i] ? (
                            <strong className="text-[var(--accent)]">· {states[p.states[i]]}</strong>
                          ) : null}
                        </span>
                        <b>{percent}%</b>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-inset)]">
                        <div
                          style={{ width: percent + '%' }}
                          className="h-full bg-[var(--accent)] rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
            </>
          )}
          {msg && (
            <p role="status" className="break-all">
              {msg}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

const empty: Poll = {
  id: 0,
  title: '',
  description: '',
  options: [],
  question: '',
  subject: 10,
  obstacles: [],
  states: [],
  active: false,
  total: 0,
  counts: [],
  notes: [],
  difficulties: [],
  notified: false,
};

export function PollAdmin({ token }: { token?: string | null }) {
  const [list, setList] = useState<Poll[]>([]);
  const [p, set] = useState(empty);
  const [msg, message] = useState('');
  const [busy, lock] = useState(false);
  async function run(action = '', id = p.id) {
    if (!token || busy) return;
    if (action === 'notify' && !confirm('تبعت إشعار واحد لكل المشتركين؟')) return;
    lock(true);
    message('');
    try {
      if (action === 'save') id = await api('/admin/save?poll=' + id, p, token);
      else if (action) await api('/admin/' + id + '/' + action, {}, token);
      const rows: Poll[] = await api('/admin', undefined, token);
      setList(rows);
      set(rows.find((v) => v.id === id) || rows[0] || empty);
      message(action === 'notify' ? 'بدأ إرسال الإشعار' : action ? 'تم الحفظ' : '');
    } catch (e) {
      message((e as Error).message);
    } finally {
      lock(false);
    }
  }
  const lines = (s: string) => s.split('\n');
  useEffect(() => {
    if (token) void run();
  }, [token]);
  return (
    <section className={panel}>
      {' '}
      <fieldset disabled={busy} className="space-y-3 mt-4">
        <div className="flex gap-2 flex-wrap">
          <select
            className={field}
            value={p.id}
            onChange={(e) => set(list.find((v) => v.id === +e.target.value) || empty)}
          >
            <option value={0}>استفتاء جديد</option>
            {list.map((v) => (
              <option key={v.id} value={v.id}>
                {v.active ? 'مفتوح' : 'مقفول'} · {v.title}
              </option>
            ))}
          </select>
          <button className={btn} onClick={() => run()}>
            تحديث النتائج
          </button>
        </div>
        <details key={p.id} open={!p.id} className="py-3 border-y border-[var(--border-subtle)] space-y-3">
          <summary className="font-bold text-[var(--accent)] cursor-pointer">
            {p.id ? 'تعديل بيانات الاستفتاء' : 'بيانات الاستفتاء الجديد'}
          </summary>{' '}
          <label className="block">
            رقم المادة في رابط المنصة
            <input
              className={field}
              type="number"
              min={1}
              disabled={!!p.total}
              value={p.subject}
              onChange={(e) => set({ ...p, subject: +e.target.value })}
            />
          </label>
          <label className="block">
            العنوان
            <input className={field} value={p.title} onChange={(e) => set({ ...p, title: e.target.value })} />
          </label>
          <label className="block">
            الوصف
            <textarea
              className={field}
              value={p.description}
              onChange={(e) => set({ ...p, description: e.target.value })}
            />
          </label>
          <label className="block">
            الاختيارات · كل اختيار في سطر، وخانة الاقتراح بتتضاف تلقائي
            <textarea
              rows={6}
              className={field}
              disabled={!!p.total}
              value={p.options.join('\n')}
              onChange={(e) => set({ ...p, options: lines(e.target.value) })}
            />
          </label>
          <label className="block">
            السؤال الاختياري
            <input
              className={field}
              disabled={!!p.total}
              value={p.question}
              onChange={(e) => set({ ...p, question: e.target.value })}
            />
          </label>
          <label className="block">
            إجاباته · كل إجابة في سطر
            <textarea
              className={field}
              disabled={!!p.total}
              value={p.obstacles.join('\n')}
              onChange={(e) => set({ ...p, obstacles: e.target.value ? lines(e.target.value) : [] })}
            />
          </label>
        </details>{' '}
        <h3 className="font-bold">{p.total} مشارك · حالة الطلبات</h3>
        {p.options.map((v, i) => (
          <label className="flex flex-wrap items-center justify-between gap-2" key={i}>
            {v} · {p.counts[i] || 0}
            <select
              className="p-2 rounded-lg bg-[var(--bg-inset)]"
              value={p.states[i] || 0}
              onChange={(e) =>
                set({
                  ...p,
                  states: p.options.map((_, j) => (j === i ? +e.target.value : p.states[j] || 0)),
                })
              }
            >
              {states.map((s, j) => (
                <option key={j} value={j}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div className="flex flex-wrap gap-2">
          <button className={primary} onClick={() => run('save')}>
            حفظ التعديلات
          </button>
          {!!p.id && (
            <>
              <button className={btn} onClick={() => run(p.active ? 'close' : 'open')}>
                {p.active ? 'قفل التصويت' : 'نشر الاستفتاء'}
              </button>
              <button className={btn} disabled={!p.active || p.notified} onClick={() => run('notify')}>
                {p.notified ? 'تم طلب الإرسال' : 'إرسال إشعار للمشتركين'}
              </button>
              <a href={'/?poll=' + p.id} target="_blank" rel="noreferrer" className={btn}>
                فتح الاستفتاء
              </a>
            </>
          )}
        </div>
        <p role="status">{msg}</p>
        {p.delivery && (
          <p>
            خدمة الإشعارات قبلت {p.delivery[0]} من {p.delivery[1]}
          </p>
        )}
        {p.question && (
          <h3 className="font-bold pt-4 border-t border-[var(--border-subtle)]">{p.question}</h3>
        )}{' '}
        {p.obstacles.map((v, i) => (
          <p key={i}>
            {v} · {p.difficulties[i] || 0}
          </p>
        ))}
        <h3 className="font-bold">الاقتراحات الخاصة ({p.notes.length})</h3>
        {p.notes.map((note, i) => (
          <p className="break-words" key={i}>
            {note}
          </p>
        ))}
      </fieldset>
    </section>
  );
}
