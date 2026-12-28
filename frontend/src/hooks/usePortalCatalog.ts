'use client';

import { useState, useEffect } from 'react';
import { getApiUrl } from '@/lib/api';
import {
  getDirectSupabaseSubjects,
  getDirectSupabaseLectures,
} from '@/lib/supabase';
import { AcademicSubject } from '@/types/academic';
import { trackSessionStarted } from '@/modules/telemetry';
import { mergeSubjects } from '@/lib/subjectMeta';

export interface PortalLectureItem {
  id: number;
  lecture_num: number;
  title: string;
  doctor?: string | null;
  status: string;
  stage_info?: string | null;
  created_at: string;
  assets_count: number;
  study_resources_count?: number;
  has_audio?: boolean;
  has_video?: boolean;
  has_quiz?: boolean;
  has_guide?: boolean;
  has_flashcards?: boolean;
  is_ready?: boolean;
}

export type CohortMomentumMap = Record<
  string | number,
  {
    weekly_activity_count: number;
    today_activity_count: number;
    badge?: string | null;
    badge_text?: string | null;
  }
>;

export function usePortalCatalog(forcedSubjectId?: number | null) {
  // Hydration-safe defaults; hydrate cached localStorage inside useEffect to prevent React #418
  const [subjects, setSubjects] = useState<AcademicSubject[]>(() => mergeSubjects([]));

  const [selectedSemester, setSelectedSemester] = useState<1 | 2>(1);

  // undefined uses home selection. null waits for the subject route to read its URL.
  const [selection, setActiveSubjectId] = useState<number | null>(11);
  const activeSubjectId = forcedSubjectId === undefined ? selection : forcedSubjectId;

  const [selectedDoctor, setSelectedDoctor] = useState<string>('الكل');

  const [lectures, setLectures] = useState<{
    subjectId: number;
    rows: PortalLectureItem[];
    loading: boolean;
    failed: boolean;
  } | null>(null);
  // Gate during render too: effects run after the new subject has already rendered.
  const current = lectures?.subjectId === activeSubjectId ? lectures : null;
  const subjectLectures = current?.rows ?? [];
  const isLoadingLectures = activeSubjectId !== null && (current?.loading ?? true);

  // Hydrate cached catalog after mount so SSR and initial client HTML match
  useEffect(() => {
    try {
      const cachedSubjects = localStorage.getItem('bsu_cached_subjects');
      if (cachedSubjects) {
        const parsed = JSON.parse(cachedSubjects);
        if (Array.isArray(parsed) && parsed.length > 0) setSubjects(parsed);
      }
      if (forcedSubjectId == null) {
        const saved = localStorage.getItem('bsu_active_subject_id');
        const id = Number(saved);
        if (Number.isSafeInteger(id) && id > 0) setActiveSubjectId(id);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [isLoadingSubjects, setIsLoadingSubjects] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [cohortMomentum, setCohortMomentum] = useState<CohortMomentumMap>({});

  // Passive Cohort Momentum Fetch
  useEffect(() => {
    let isMounted = true;
    fetch(getApiUrl('/api/stats/momentum'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data) {
          const map = data.momentum || data;
          setCohortMomentum(map);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Initialize session KPI telemetry on first visit
  useEffect(() => {
    try {
      let sessId = sessionStorage.getItem('bsu_session_id');
      if (!sessId) {
        sessId = 'sess_' + Math.random().toString(36).substring(2, 11);
        sessionStorage.setItem('bsu_session_id', sessId);
        sessionStorage.setItem('bsu_session_start_ts', String(Date.now()));
        const isMobile = window.innerWidth < 768;
        trackSessionStarted(sessId, isMobile ? 'mobile' : 'desktop');
      }
    } catch {}
  }, []);

  // Switch Semester and auto-select appropriate active subject
  const handleSemesterChange = (semester: 1 | 2) => {
    setSelectedSemester(semester);
    const targetSubjects = subjects.filter((s) => (s.semester ?? 1) === semester);
    if (targetSubjects.length > 0) {
      const stillValid = targetSubjects.some((s) => s.id === activeSubjectId);
      if (!stillValid) {
        setActiveSubjectId(targetSubjects[0].id);
      }
    } else {
      setActiveSubjectId(null);
    }
  };

  // 1. Fetch Subjects on Mount (Supabase Edge Revalidation)
  useEffect(() => {
    setIsLoadingSubjects(true);
    getDirectSupabaseSubjects()
      .then((data) => {
        const unified = mergeSubjects(data);
        setSubjects(unified);
        try {
          localStorage.setItem('bsu_cached_subjects', JSON.stringify(unified));
        } catch {}

        const term1 = unified.filter((s) => (s.semester ?? 1) === 1);
        const diff = term1.find((s) => s.name === 'هندسة تفاضلية');
        setActiveSubjectId((prev) => {
          if (prev && unified.some((s) => s.id === prev)) return prev;
          return diff ? diff.id : (term1[0]?.id ?? unified[0]?.id ?? null);
        });
      })
      .catch((err) => {
        console.warn('Supabase edge subjects fetch failed, trying fast fallback:', err);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);

        return fetch(getApiUrl('/api/subjects'), { signal: controller.signal })
          .then((res) => {
            if (!res.ok) throw new Error('Subjects unavailable');
            return res.json();
          })
          .then((data) => {
            const unified = mergeSubjects(data);
            setSubjects(unified);
            try {
              localStorage.setItem('bsu_cached_subjects', JSON.stringify(unified));
            } catch {}
          })
          .catch(() => {})
          .finally(() => clearTimeout(timeoutId));
      })
      .finally(() => setIsLoadingSubjects(false));
  }, []);

  useEffect(() => {
    const currentSubj = subjects.find((s) => s.id === activeSubjectId);
    if (currentSubj?.doctors && currentSubj.doctors.length > 1) {
      setSelectedDoctor(currentSubj.doctors[0]);
    } else {
      setSelectedDoctor('الكل');
    }
  }, [activeSubjectId, subjects]);

  useEffect(() => {
    if (activeSubjectId === null) {
      setLectures(null);
      return;
    }
    const subjectId = activeSubjectId;
    const key = `bsu_cached_lectures_${subjectId}`;
    const controller = new AbortController();
    let disposed = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const valid = (rows: unknown): rows is PortalLectureItem[] =>
      Array.isArray(rows) && rows.every(row => row && typeof row.id === 'number' &&
        typeof row.title === 'string' && (row.subject_id == null || row.subject_id === subjectId));
    let cached: PortalLectureItem[] = [];
    try {
      const rows = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (valid(rows)) cached = rows;
      localStorage.setItem('bsu_active_subject_id', String(subjectId));
    } catch {}
    setLectures({ subjectId, rows: cached, loading: true, failed: false });

    async function load() {
      let rows: unknown;
      try {
        rows = await getDirectSupabaseLectures(subjectId);
        if (!valid(rows)) throw new Error('Invalid lecture list');
      } catch {
        if (disposed) return;
        timeout = setTimeout(() => controller.abort(), 2500);
        const response = await fetch(getApiUrl(`/api/subjects/${subjectId}/lectures`), {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Lectures unavailable');
        rows = await response.json();
      }
      if (disposed) return;
      if (!valid(rows)) throw new Error('Invalid lecture list');
      setLectures({ subjectId, rows, loading: false, failed: false });
      try {
        localStorage.setItem(key, JSON.stringify(rows));
      } catch {}
    }

    void load().catch(() => {
      if (!disposed) setLectures({ subjectId, rows: cached, loading: false, failed: true });
    }).finally(() => clearTimeout(timeout));
    return () => {
      disposed = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [activeSubjectId]);

  const semesterSubjects = subjects.filter((s) => (s.semester ?? 1) === selectedSemester);
  const filteredSubjects = semesterSubjects.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.canonicalDoctor && s.canonicalDoctor.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.doctors && s.doctors.some((d) => d.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  const activeSubject = subjects.find((s) => s.id === activeSubjectId);

  const displayedLectures = subjectLectures
    .filter((l) => l.status !== 'failed')
    .filter((l) => {
      if (
        activeSubject?.doctors &&
        activeSubject.doctors.length > 1 &&
        selectedDoctor &&
        selectedDoctor !== 'الكل'
      ) {
        return l.doctor === selectedDoctor;
      }
      return true;
    });

  return {
    subjects,
    selectedSemester,
    activeSubjectId,
    setActiveSubjectId,
    selectedDoctor,
    setSelectedDoctor,
    subjectLectures,
    isLoadingLectures,
    lecturesFailed: current?.failed ?? false,
    isLoadingSubjects,
    searchQuery,
    setSearchQuery,
    cohortMomentum,
    handleSemesterChange,
    filteredSubjects,
    activeSubject,
    displayedLectures,
  };
}
