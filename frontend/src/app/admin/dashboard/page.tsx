'use client';
import { PollAdmin } from '@/components/StudentPoll';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  House,
  ChartNoAxesColumn,
  Bell,
  ListChecks,
  Settings,
  Menu,
  X,
  PanelRightClose,
  Upload,
  ChevronLeft,
  RefreshCw,
  BookOpen,
  LogOut,
  ExternalLink,
  GraduationCap,
  Flag,
} from 'lucide-react';
import { getApiUrl } from '@/lib/api';
import ThemeToggle from '@/components/ThemeToggle';
import AdminDiagnosticsModal from '@/components/admin/AdminDiagnosticsModal';
import AdminIssueReportsModal from '@/components/admin/AdminIssueReportsModal';
import AdminTrackedLectureCard from '@/components/admin/AdminTrackedLectureCard';
import AdminSmartUploaderForm from '@/components/admin/AdminSmartUploaderForm';
import AdminSubjectLecturesExplorer from '@/components/admin/AdminSubjectLecturesExplorer';
import { useLectureUploadPipeline } from '@/hooks/useLectureUploadPipeline';
import { useAdminDiagnostics } from '@/hooks/useAdminDiagnostics';
import { fetchAdminIssueReports } from '@/lib/issue-report';

export default function AdminDashboardPage() {
  const {
    token,
    subjects,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedSubject,
    selectedDoctor,
    setSelectedDoctor,
    subjectLectures,
    lectureNum,
    setLectureNum,
    lectureTitle,
    setLectureTitle,
    selectedFiles,
    isUploading,
    uploadError,
    setActiveTrackingId,
    trackedLecture,
    fileInputRef,
    handleLogout,
    handleFileChange,
    handleDrop,
    handleRemoveFile,
    handleClearAllFiles,
    handleUploadSubmit,
  } = useLectureUploadPipeline();

  const {
    showDiagnosticsModal,
    setShowDiagnosticsModal,
    diagnosticsData,
    isLoadingDiagnostics,
    diagnosticsTab,
    setDiagnosticsTab,
    logsData,
    logsStats,
    isLoadingLogs,
    logFilterLevel,
    setLogFilterLevel,
    logSearch,
    setLogSearch,
    matrixFilter,
    setMatrixFilter,
    matrixSearch,
    setMatrixSearch,
    copiedReport,
    cohortAnalytics,
    isLoadingCohort,
    fetchDiagnostics,
    fetchLogs,
    fetchCohortAnalytics,
    handleClearLogs,
    handleCopyReport,
  } = useAdminDiagnostics(token);

  const [showReportsModal, setShowReportsModal] = useState(false);
  const [newReportsCount, setNewReportsCount] = useState<number | null>(null);
  const [section, setSection] = useState('home');
  const [compact, setCompact] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [visitedPolls, setVisitedPolls] = useState(false);
  const [polls, setPolls] = useState<
    {
      id: number;
      title: string;
      options: string[];
      counts: number[];
      total: number;
      active: boolean;
      notified: boolean;
      delivery?: number[];
    }[]
  >([]);
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState('');
  const current = polls.find((p) => p.active) ?? polls[0];
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const daily = cohortAnalytics?.dauList?.find((r: { day: string }) => String(r.day).slice(0, 10) === today);
  const people = (cohortAnalytics?.profilesList ?? []) as {
    id: string;
    nickname: string;
    level: number;
    total_xp: number;
    current_streak: number;
  }[];
  const actions = [
    { id: 'home', label: 'الرئيسية', icon: House },
    { id: 'content', label: 'إدارة المحتوى', icon: BookOpen },
    { id: 'students', label: 'الطلبة', icon: GraduationCap },
    { id: 'analytics', label: 'التحليلات', icon: ChartNoAxesColumn },
    { id: 'polls', label: 'قولنا عاوز ايه', icon: ListChecks },
    { id: 'reports', label: 'البلاغات', icon: Flag },
    { id: 'notifications', label: 'الإشعارات', icon: Bell },
    { id: 'system', label: 'النظام', icon: Settings },
  ];
  async function refresh() {
    if (!token) return;
    setProblem('');
    void fetchCohortAnalytics();
    try {
      const res = await fetch(getApiUrl('/api/polls/admin'), {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      });
      if (!res.ok) throw Error();
      setPolls(await res.json());
    } catch {
      setProblem('تعذر تحميل الاستفتاءات. اضغط تحديث للمحاولة مرة تانية.');
    }
    fetchAdminIssueReports(token, 'new')
      .then((r) => setNewReportsCount(r.counts.new))
      .catch(() => setNewReportsCount(null));
  }
  useEffect(() => {
    void refresh();
  }, [token]);
  useEffect(() => {
    if (!mobile) return;
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobile(false);
    }
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [mobile]);
  function go(id: string) {
    setMobile(false);
    if (id === 'reports') {
      setShowReportsModal(true);
      return;
    }
    if (id === 'analytics' || id === 'system') {
      setDiagnosticsTab(id === 'analytics' ? 'cohort' : 'overview');
      setShowDiagnosticsModal(true);
      if (id === 'analytics') void fetchCohortAnalytics();
      else void fetchDiagnostics();
      return;
    }
    if (id === 'polls') setVisitedPolls(true);
    if (id === 'home' || id === 'notifications' || id === 'students') void refresh();
    setSection(id);
    window.scrollTo(0, 0);
  }
  async function notify(id: number) {
    if (!token || sending || !confirm('تبعت إشعار الاستفتاء لكل المشتركين مرة واحدة؟')) return;
    setSending(true);
    try {
      const res = await fetch(getApiUrl('/api/polls/admin/' + id + '/notify'), {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
      });
      if (!res.ok) throw Error();
      await refresh();
    } catch {
      setProblem('تعذر تأكيد الإرسال. حدّث البيانات قبل المحاولة تاني.');
    } finally {
      setSending(false);
    }
  }
  const nav = (mini: boolean) => (
    <nav aria-label="أقسام الإدارة" className="space-y-1">
      {actions.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          title={label}
          aria-label={label}
          aria-current={section === id ? 'page' : undefined}
          onClick={() => go(id)}
          className={
            'relative flex items-center gap-3 rounded-lg w-full min-h-12 px-3 font-bold text-[15px] cursor-pointer transition-colors hover:bg-[var(--bg-inset)] aria-[current=page]:bg-[var(--accent-soft)] aria-[current=page]:text-[var(--accent)] ' +
            (mini ? 'justify-center' : '')
          }
        >
          <Icon size={19} />
          {!mini && label}
          {id === 'reports' && !!newReportsCount && (
            <span
              className={
                'rounded-full text-xs px-2 py-1 bg-[var(--status-urgent-bg)] text-[var(--status-urgent)] ' +
                (mini ? 'absolute top-0 left-0' : 'ms-auto')
              }
            >
              {newReportsCount}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
  const iconBtn =
    'inline-flex items-center justify-center size-11 rounded-lg hover:bg-[var(--bg-inset)] cursor-pointer';
  const button =
    'inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-lg font-bold text-sm bg-[var(--bg-inset)] hover:underline cursor-pointer';
  const surface = 'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6';
  const muted = 'text-sm text-[var(--text-muted)]';
  const activeTitle = actions.find((a) => a.id === section)?.label;
  return (
    <div dir="rtl" className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-[1480px] px-3 sm:px-6 min-h-16 flex items-center gap-2">
          <button
            aria-label="أقسام الإدارة"
            aria-expanded={mobile}
            className={iconBtn + ' lg:hidden'}
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X /> : <Menu />}
          </button>
          <BookOpen className="hidden lg:block text-[var(--accent)]" size={24} />
          <strong className="font-display text-2xl sm:text-[28px]">لوحة الإدارة</strong>
          <div className="ms-auto flex items-center gap-1">
            <ThemeToggle />
            <Link
              href="/"
              target="_blank"
              aria-label="بوابة الطلاب"
              className={iconBtn + ' sm:w-auto sm:px-3 gap-2 text-sm font-bold'}
            >
              <ExternalLink size={17} />
              <span className="hidden sm:inline">بوابة الطلاب</span>
            </Link>
            <button title="تسجيل الخروج" aria-label="تسجيل الخروج" onClick={handleLogout} className={iconBtn}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
        {mobile && <div className="lg:hidden p-3 border-t border-[var(--border-subtle)]">{nav(false)}</div>}
      </header>
      <div className="mx-auto flex max-w-[1480px] items-start">
        <aside
          className={
            'hidden lg:block sticky top-0 shrink-0 border-e border-[var(--border-subtle)] px-3 py-5 min-h-[calc(100vh-4rem)] ' +
            (compact ? 'w-20' : 'w-60')
          }
        >
          {nav(compact)}
          <button
            className={iconBtn + ' mt-5'}
            aria-label={compact ? 'توسيع القائمة' : 'طي القائمة'}
            title={compact ? 'توسيع القائمة' : 'طي القائمة'}
            onClick={() => setCompact(!compact)}
          >
            <PanelRightClose size={18} className={compact ? 'rotate-180' : ''} />
          </button>
        </aside>
        <main className="flex-1 min-w-0 p-4 sm:p-7 lg:p-9 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-[31px] sm:text-[38px] font-bold">
              {section === 'home' ? 'نظرة عامة' : activeTitle}
            </h1>
            {section !== 'polls' && (
              <button className={button} onClick={() => refresh()}>
                <RefreshCw size={15} className={isLoadingCohort ? 'animate-spin' : ''} />
                تحديث
              </button>
            )}
          </div>
          {problem && (section === 'home' || section === 'notifications') && <p role="alert">{problem}</p>}
          {section === 'home' && (
            <>
              <div className={surface + ' grid grid-cols-2 sm:grid-cols-4 gap-y-5'}>
                {[
                  ['نشطين النهارده', daily?.active_students_dau, 'students'],
                  ['بلاغات جديدة', newReportsCount, 'reports'],
                  ['المواد', subjects.length || null, 'content'],
                  [
                    'المحاضرات',
                    subjects.length ? subjects.reduce((n, s) => n + s.lecture_count, 0) : null,
                    'content',
                  ],
                ].map(([label, value, id], i) => (
                  <button
                    key={label}
                    onClick={() => go(id)}
                    className={
                      'text-right px-3 cursor-pointer hover:underline border-[var(--border-subtle)] ' +
                      (i % 2 ? 'border-s' : i ? 'sm:border-s' : '')
                    }
                  >
                    <span className={muted}>{label}</span>
                    <strong
                      className={
                        'block mt-2 font-num text-3xl ' +
                        (i === 1 && value ? 'text-[var(--status-urgent)]' : '')
                      }
                    >
                      {value ?? '—'}
                    </strong>
                  </button>
                ))}
              </div>
              <div className="grid xl:grid-cols-[1.3fr_1fr] gap-5">
                <section className={surface}>
                  <h2 className="font-bold text-xl mb-3">متابعة اليوم</h2>
                  {[
                    {
                      label:
                        newReportsCount === null
                          ? 'متابعة البلاغات'
                          : newReportsCount
                            ? newReportsCount + ' بلاغ جديد محتاج مراجعة'
                            : 'مفيش بلاغات جديدة',
                      id: 'reports',
                      icon: Flag,
                    },
                    {
                      label: isUploading
                        ? 'جاري رفع الملفات'
                        : trackedLecture
                          ? trackedLecture.title +
                            ' · ' +
                            (trackedLecture.status === 'completed'
                              ? 'جاهزة'
                              : trackedLecture.status === 'failed'
                                ? 'فشل التجهيز'
                                : 'جاري التجهيز')
                          : 'رفع محاضرة جديدة',
                      id: 'content',
                      icon: Upload,
                    },
                    { label: 'شوف نشاط الدفعة', id: 'analytics', icon: ChartNoAxesColumn },
                  ].map(({ label, id, icon: Icon }) => (
                    <button
                      key={id}
                      onClick={() => go(id)}
                      className="w-full text-right flex items-center gap-3 border-t border-[var(--border-subtle)] py-4 hover:text-[var(--accent)] cursor-pointer font-semibold"
                    >
                      <Icon size={18} className="shrink-0 text-[var(--accent)]" />
                      {label}
                      <ChevronLeft size={16} className="ms-auto shrink-0" />
                    </button>
                  ))}
                </section>
                <section className={surface}>
                  <h2 className="font-bold text-xl mb-3">قولنا عاوز ايه</h2>
                  {current && (
                    <>
                      <p className="font-semibold">{current.title}</p>
                      <p className={muted + ' my-2'}>
                        {current.active ? 'مفتوح' : 'مقفول'} · {current.total} مشارك
                      </p>
                      {current.options
                        .map((label, i) => ({ label, n: current.counts[i] }))
                        .sort((a, b) => b.n - a.n)
                        .slice(0, 3)
                        .map(({ label, n }) => (
                          <div key={label} className="my-3 text-sm">
                            <div className="flex justify-between gap-2">
                              <span>{label}</span>
                              <b>{n}</b>
                            </div>
                            <div className="h-1.5 rounded-full mt-2 bg-[var(--bg-inset)]">
                              <div
                                className="h-full bg-[var(--accent)] rounded-full"
                                style={{ width: (100 * n) / Math.max(1, current.total) + '%' }}
                              />
                            </div>
                          </div>
                        ))}
                    </>
                  )}
                  <button className={button + ' mt-2'} onClick={() => go('polls')}>
                    إدارة الاستفتاءات
                    <ChevronLeft size={16} />
                  </button>
                </section>
              </div>
            </>
          )}
          {section === 'students' && (
            <section className={surface}>
              <p className="font-bold mb-4">
                {cohortAnalytics?.totalProfilesCount ?? '—'} حساب ·{' '}
                {cohortAnalytics?.todayProfilesCount ?? '—'} حساب جديد النهارده
              </p>
              <input
                type="search"
                aria-label="البحث في أحدث الحسابات"
                placeholder="دوّر بالاسم في أحدث الحسابات"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="p-3 rounded-lg bg-[var(--bg-inset)] w-full mb-3"
              />
              {people
                .filter((v) => (v.nickname || '').includes(search.trim()))
                .map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap gap-3 justify-between py-3 border-b border-[var(--border-subtle)]"
                  >
                    <strong>{v.nickname || 'طالب'}</strong>
                    <span className={muted}>
                      مستوى {v.level} · {v.total_xp} نقطة · {v.current_streak} يوم متواصل
                    </span>
                  </div>
                ))}
              {!isLoadingCohort && !people.some((v) => (v.nickname || '').includes(search.trim())) && (
                <p>مفيش نتائج</p>
              )}
              <button className={button + ' mt-4'} onClick={() => go('analytics')}>
                تفاصيل النشاط والتقدم
              </button>
            </section>
          )}
          {section === 'notifications' && (
            <section className={surface}>
              <h2 className="font-bold text-xl mb-2">إشعارات الاستفتاءات</h2>
              <p className={muted}>
                كل استفتاء مفتوح له إشعار واحد. الأعداد بتوضح قبول خدمة الإرسال، مش عدد اللي فتحوا الإشعار.
              </p>
              {!polls.length && (
                <button className={button + ' mt-3'} onClick={() => go('polls')}>
                  إنشاء استفتاء
                </button>
              )}
              {polls.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center flex-wrap gap-3 justify-between py-4 border-b border-[var(--border-subtle)]"
                >
                  <strong>{p.title}</strong>
                  {p.delivery ? (
                    <span>
                      تم قبول {p.delivery[0]} من {p.delivery[1]}
                    </span>
                  ) : p.notified ? (
                    'تم طلب الإرسال'
                  ) : p.active ? (
                    <button className={button} disabled={sending} onClick={() => notify(p.id)}>
                      إرسال للمشتركين
                    </button>
                  ) : (
                    'الاستفتاء مقفول'
                  )}
                </div>
              ))}
            </section>
          )}
          {visitedPolls && (
            <div hidden={section !== 'polls'}>
              <PollAdmin token={token} />
            </div>
          )}
          <div hidden={section !== 'content'} className="space-y-5">
            {/* Live Active Job Tracking Card */}
            <AdminTrackedLectureCard trackedLecture={trackedLecture} />

            {/* Two-Column Studio */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start w-full max-w-full min-w-0">
              <AdminSmartUploaderForm
                subjects={subjects}
                selectedSubjectId={selectedSubjectId}
                setSelectedSubjectId={setSelectedSubjectId}
                selectedSubject={selectedSubject}
                selectedDoctor={selectedDoctor}
                setSelectedDoctor={setSelectedDoctor}
                subjectLectures={subjectLectures}
                lectureNum={lectureNum}
                setLectureNum={setLectureNum}
                lectureTitle={lectureTitle}
                setLectureTitle={setLectureTitle}
                selectedFiles={selectedFiles}
                isUploading={isUploading}
                uploadError={uploadError}
                fileInputRef={fileInputRef}
                handleFileChange={handleFileChange}
                handleDrop={handleDrop}
                handleRemoveFile={handleRemoveFile}
                handleClearAllFiles={handleClearAllFiles}
                handleUploadSubmit={handleUploadSubmit}
              />

              <AdminSubjectLecturesExplorer
                selectedSubject={selectedSubject}
                subjectLectures={subjectLectures}
                onSelectTrackingLecture={setActiveTrackingId}
              />
            </div>
          </div>
        </main>
      </div>
      <AdminDiagnosticsModal
        showDiagnosticsModal={showDiagnosticsModal}
        setShowDiagnosticsModal={setShowDiagnosticsModal}
        diagnosticsData={diagnosticsData}
        isLoadingDiagnostics={isLoadingDiagnostics}
        diagnosticsTab={diagnosticsTab}
        setDiagnosticsTab={setDiagnosticsTab}
        logsData={logsData}
        logsStats={logsStats}
        isLoadingLogs={isLoadingLogs}
        logFilterLevel={logFilterLevel}
        setLogFilterLevel={setLogFilterLevel}
        logSearch={logSearch}
        setLogSearch={setLogSearch}
        matrixFilter={matrixFilter}
        setMatrixFilter={setMatrixFilter}
        matrixSearch={matrixSearch}
        setMatrixSearch={setMatrixSearch}
        copiedReport={copiedReport}
        cohortAnalytics={cohortAnalytics}
        isLoadingCohort={isLoadingCohort}
        fetchDiagnostics={fetchDiagnostics}
        fetchLogs={fetchLogs}
        fetchCohortAnalytics={fetchCohortAnalytics}
        handleClearLogs={handleClearLogs}
        handleCopyReport={handleCopyReport}
      />
      <AdminIssueReportsModal
        open={showReportsModal}
        onClose={() => setShowReportsModal(false)}
        token={token}
        onNewCountChange={setNewReportsCount}
      />
    </div>
  );
}
